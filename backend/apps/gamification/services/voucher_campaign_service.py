from datetime import timedelta
import logging

from django.db import transaction
from django.db.models import F, Max
from django.utils import timezone

from apps.accounts.models.notification_models import Notifications
from apps.accounts.models.user_models import Users
from apps.orders.models.order_models import OrderVendors, UserVouchers, Vouchers

logger = logging.getLogger(__name__)

AUTO_TRIGGER_TYPES = ('welcome', 'first_trip', 'winback')
ALL_REWARD_TYPES = ('discount', 'gift', 'experience', 'welcome', 'first_trip', 'winback')


class VoucherCampaignService:
    """Service for automatic welcome/retention vouchers and winback campaigns."""

    @staticmethod
    def _create_notification(user, voucher, trigger_type):
        labels = {
            'welcome': 'Quà chào mừng thành viên mới',
            'first_trip': 'Quà tri ân sau chuyến đi đầu tiên',
            'winback': 'Ưu đãi dành riêng cho bạn quay lại Sơn Trà',
        }
        prefix = labels.get(trigger_type, 'Bạn nhận được voucher mới')
        try:
            Notifications.objects.create(
                user=user,
                notification_type='reward_redeemed',
                title=f"{prefix}: {voucher.title}",
                body=f"Mã ưu đãi {voucher.code} đã được thêm vào ví Voucher của bạn.",
            )
        except Exception as exc:
            logger.warning("Could not create voucher notification for user %s: %s", user.id, exc)

    @classmethod
    def issue_trigger_vouchers(cls, user, trigger_type):
        """
        Issues all active, approved vouchers matching `trigger_type` to `user`,
        enforcing per_user_limit and quantity_total inside atomic transactions.
        """
        if not user or trigger_type not in AUTO_TRIGGER_TYPES:
            return []

        now = timezone.now()
        campaigns = Vouchers.objects.filter(
            reward_type=trigger_type,
            is_active=True,
            deleted_at__isnull=True,
            approval_status='approved',
            effective_from__lte=now,
            effective_to__gte=now,
        ).order_by('id')

        issued = []
        for campaign in campaigns:
            try:
                with transaction.atomic():
                    voucher = Vouchers.objects.select_for_update().get(
                        id=campaign.id,
                        is_active=True,
                        deleted_at__isnull=True,
                        approval_status='approved',
                    )
                    if voucher.quantity_total is not None and (voucher.quantity_redeemed or 0) >= voucher.quantity_total:
                        continue

                    owned_count = UserVouchers.objects.filter(user=user, voucher=voucher).count()
                    limit = voucher.per_user_limit if voucher.per_user_limit is not None else 1
                    if owned_count >= limit:
                        continue

                    uv = UserVouchers.objects.create(
                        user=user,
                        voucher=voucher,
                        status='unused',
                    )
                    Vouchers.objects.filter(pk=voucher.pk).update(
                        quantity_redeemed=F('quantity_redeemed') + 1
                    )
                    cls._create_notification(user, voucher, trigger_type)
                    issued.append(uv)
            except Exception as exc:
                logger.warning(
                    "Failed issuing %s voucher %s to user %s: %s",
                    trigger_type,
                    campaign.id,
                    getattr(user, 'id', None),
                    exc,
                )
        return issued

    @classmethod
    def issue_welcome_vouchers(cls, user):
        return cls.issue_trigger_vouchers(user, 'welcome')

    @classmethod
    def issue_first_trip_vouchers_if_eligible(cls, customer):
        if not customer:
            return []
        completed_count = OrderVendors.objects.filter(
            order__customer=customer,
            status='completed',
        ).count()
        if completed_count != 1:
            return []
        return cls.issue_trigger_vouchers(customer, 'first_trip')

    @classmethod
    def run_winback_campaign(cls, inactive_days=60):
        """
        Finds active customers whose most recent order was > `inactive_days` days ago
        and issues active 'winback' vouchers to them.
        """
        cutoff = timezone.now() - timedelta(days=int(inactive_days or 60))
        eligible_customer_ids = (
            OrderVendors.objects.filter(
                order__customer__role='customer',
                order__customer__status='active',
                order__customer__deleted_at__isnull=True,
            )
            .values('order__customer_id')
            .annotate(last_order_at=Max('created_at'))
            .filter(last_order_at__lt=cutoff)
            .values_list('order__customer_id', flat=True)
        )

        customers = Users.objects.filter(id__in=list(eligible_customer_ids))
        issued_count = 0
        targeted_users = 0
        for customer in customers:
            issued = cls.issue_trigger_vouchers(customer, 'winback')
            if issued:
                targeted_users += 1
                issued_count += len(issued)

        return {
            'inactive_days': int(inactive_days or 60),
            'targeted_users': targeted_users,
            'issued_count': issued_count,
        }
