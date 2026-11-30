from django.db import transaction
from django.utils import timezone

from apps.accounts.models.notification_models import Notifications
from apps.orders.models import OrderItems, OrderVendors
from apps.tours.models import TourParticipants, TourSchedules
from apps.tours.services.tour_validation import TourValidationError


def mark_schedule_ready(schedule_id, *, vendor_id=None):
    """
    Transition a schedule to `ready` only when:
    1. bqn_notified_at is set (vendor reported schedule, route, pax to BQL)
    2. For group/organized tours, participant list is complete (>= booked_count)
    """
    with transaction.atomic():
        qs = TourSchedules.objects.select_for_update().select_related('tour')
        if vendor_id is not None:
            qs = qs.filter(tour__vendor_id=int(vendor_id))
        sch = qs.filter(id=int(schedule_id)).first()
        if not sch:
            raise TourValidationError('SCHEDULE_NOT_FOUND', 'Không tìm thấy lịch khởi hành.', field='schedule_id')

        if not getattr(sch, 'bqn_notified_at', None):
            raise TourValidationError(
                'BQL_NOT_NOTIFIED',
                'Lịch khởi hành chỉ được chuyển sang ready sau khi đối tác đã báo Ban Quản Lý (bqn_notified_at).',
                field='bqn_notified_at',
            )

        tour_type = getattr(sch.tour, 'tour_type', 'shared')
        if tour_type in ('group', 'organized') and (sch.booked_count or 0) > 0:
            filled_count = (
                TourParticipants.objects.filter(tour_schedule=sch)
                .exclude(full_name__isnull=True)
                .exclude(full_name='')
                .count()
            )
            if filled_count < sch.booked_count:
                raise TourValidationError(
                    'PARTICIPANTS_LIST_INCOMPLETE',
                    f'Loại tour {tour_type} cần đủ danh sách {sch.booked_count} người tham gia trước khi khởi hành.',
                    field='participants',
                )

        sch.status = 'ready'
        sch.save(update_fields=['status', 'updated_at'])
        return sch


def notify_suspended_tour_bookings(tour_obj, reason=''):
    """
    BRL-10: When a tour becomes suspended (weather/BQL closure),
    send batch notifications to all active bookings with 100% refund,
    reschedule, or SR-WX-105 voucher options.
    """
    future_schedule_ids = list(
        TourSchedules.objects.filter(
            tour=tour_obj,
            departure_date__gte=timezone.localdate(),
        ).exclude(status__in=('completed', 'cancelled')).values_list('id', flat=True)
    )
    if not future_schedule_ids:
        return 0

    ov_ids = (
        OrderItems.objects.filter(tour_schedule_id__in=future_schedule_ids)
        .values_list('order_vendor_id', flat=True)
        .distinct()
    )
    active_ovs = (
        OrderVendors.objects.select_related('order', 'order__customer')
        .filter(id__in=ov_ids)
        .exclude(status__in=('cancelled', 'completed'))
    )

    reason_text = (reason or 'Thời tiết xấu hoặc Ban Quản Lý đóng tuyến').strip()
    notified_count = 0
    for ov in active_ovs:
        customer = getattr(ov.order, 'customer', None)
        if not customer:
            continue
        Notifications.objects.create(
            user=customer,
            notification_type='system',
            title=f'Thông báo tạm ngưng tour: {tour_obj.title}',
            body=(
                f'Đơn #{ov.order.order_code} bị ảnh hưởng do "{reason_text}". '
                'Bạn có thể chọn hoàn tiền 100%, đổi lịch khởi hành, hoặc nhận voucher bù thời tiết SR-WX-105 (105% giá trị đơn).'
            ),
        )
        notified_count += 1
    return notified_count
