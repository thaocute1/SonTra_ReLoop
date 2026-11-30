import datetime
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.accounts.models.notification_models import Notifications
from apps.orders.models import Orders, OrderVendors, OrderItems
from apps.payments.services.payment_settlement import restore_unpaid_booking_benefits
from apps.payments.services.refund_service import _release_booking_slots
from apps.tours.models import TourSchedules


class Command(BaseCommand):
    help = 'Nhả chỗ đơn pending quá hạn, tự hủy lịch shared thiếu khách tới giờ chốt, và nhắc vendor báo BQL.'

    def handle(self, *args, **options):
        now = timezone.now()
        local_now = timezone.localtime(now)

        # 1. Nhả chỗ các đơn pending đã hết hold_minutes (expires_at <= now)
        expired_orders = Orders.objects.filter(
            payment_status='pending',
            expires_at__isnull=False,
            expires_at__lte=now,
        )
        expired_count = 0
        for order in expired_orders:
            with transaction.atomic():
                locked_order = Orders.objects.select_for_update().filter(id=order.id).first()
                if not locked_order or locked_order.payment_status != 'pending':
                    continue
                locked_order.payment_status = 'failed'
                locked_order.save(update_fields=['payment_status', 'updated_at'])
                ov_list = list(OrderVendors.objects.select_for_update().filter(order=locked_order))
                c_ids = []
                for ov in ov_list:
                    if ov.status != 'cancelled':
                        ov.status = 'cancelled'
                        ov.cancellation_reason = 'Hết thời gian giữ chỗ (hold_minutes).'
                        ov.save(update_fields=['status', 'cancellation_reason', 'updated_at'])
                        c_ids.extend(_release_booking_slots(ov))
                restore_unpaid_booking_benefits(locked_order, ov_list, campaign_item_ids=c_ids)
                expired_count += 1

        # 2. Tới giờ chốt, tour shared có booked_count < min_pax -> tự hủy & tạo thông báo
        cancelled_schedules = 0
        open_shared = TourSchedules.objects.select_related('tour', 'tour__vendor').filter(
            status__in=('open', 'full'),
            tour__tour_type='shared',
        )
        for sch in open_shared:
            cutoff_hours = int(getattr(sch.tour, 'cutoff_hours', 12) or 12)
            dep_dt = datetime.datetime.combine(sch.departure_date, sch.start_time)
            dep_dt = timezone.make_aware(dep_dt, timezone.get_current_timezone())
            if local_now >= (dep_dt - datetime.timedelta(hours=cutoff_hours)) and sch.booked_count < sch.min_pax:
                with transaction.atomic():
                    locked_sch = TourSchedules.objects.select_for_update().filter(id=sch.id).first()
                    if not locked_sch or locked_sch.status == 'cancelled':
                        continue
                    locked_sch.status = 'cancelled'
                    locked_sch.save(update_fields=['status', 'updated_at'])
                    ov_ids = OrderItems.objects.filter(tour_schedule=locked_sch).values_list('order_vendor_id', flat=True).distinct()
                    for ov in OrderVendors.objects.select_for_update().select_related('order').filter(id__in=ov_ids):
                        if ov.status != 'cancelled':
                            ov.status = 'cancelled'
                            ov.refund_status = 'requested'
                            ov.refund_reason = 'Chuyến ghép đoàn không đủ số khách tối thiểu tới giờ chốt.'
                            ov.refund_requested_at = now
                            ov.save(update_fields=['status', 'refund_status', 'refund_reason', 'refund_requested_at', 'updated_at'])
                            Notifications.objects.create(
                                user=ov.order.customer,
                                notification_type='system',
                                title='Chuyến đi đã bị hủy do chưa đủ khách',
                                body=f'Chuyến {locked_sch.schedule_code or locked_sch.id} không đủ khách tối thiểu và sẽ được hoàn tiền 100% hoặc hỗ trợ đổi lịch.',
                            )
                    cancelled_schedules += 1

        # 3. Nhắc vendor báo BQL khi lịch có đơn nhưng chưa có bqn_notified_at
        reminded = 0
        need_bqn = TourSchedules.objects.select_related('tour__vendor__user').filter(
            status__in=('open', 'full'),
            booked_count__gt=0,
            bqn_notified_at__isnull=True,
        )
        for sch in need_bqn:
            vendor_user = getattr(getattr(getattr(sch.tour, 'vendor', None), 'user', None), 'id', None)
            if vendor_user:
                Notifications.objects.create(
                    user_id=vendor_user,
                    notification_type='system',
                    title='Nhắc báo cáo Ban Quản Lý',
                    body=f'Lịch {sch.schedule_code or sch.id} đã có {sch.booked_count} khách đặt. Vui lòng báo BQL giờ, lộ trình và số khách.',
                )
                reminded += 1

        self.stdout.write(
            self.style.SUCCESS(
                f'Done: expired_orders={expired_count}, cancelled_shared={cancelled_schedules}, bqn_reminded={reminded}'
            )
        )
