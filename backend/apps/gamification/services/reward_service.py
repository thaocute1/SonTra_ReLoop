from datetime import timedelta
import uuid
from django.db import transaction
from django.db.models import F, Max
from django.utils import timezone
from rest_framework.exceptions import ValidationError, NotFound

from apps.accounts.models.user_models import Users
from apps.orders.models.order_models import OrderVendors, Vouchers, UserVouchers
from apps.gamification.models.gamification_models import PointsLedger

SYSTEM_AUTO_TYPES = ('welcome', 'first_trip', 'winback')
CATALOG_REWARD_TYPES = ('discount', 'gift', 'experience', 'welcome', 'first_trip', 'winback')
WINBACK_INACTIVE_DAYS = 60


class RewardService:

    @staticmethod
    def get_active_rewards():
        """Returns all currently active system vouchers, point-redemption vouchers, and eco-gifts."""
        now = timezone.now()
        return Vouchers.objects.filter(
            is_active=True,
            deleted_at__isnull=True,
            effective_from__lte=now,
            effective_to__gte=now,
            approval_status='approved',
            reward_type__in=CATALOG_REWARD_TYPES,
        ).select_related('vendor', 'applicable_tour').order_by('points_required', '-id')

    @staticmethod
    def build_user_voucher_context(user):
        """Precomputes per-user eligibility context in bulk to avoid N+1 queries."""
        now = timezone.now()
        if not user or not getattr(user, 'is_authenticated', False):
            return {
                'is_authenticated': False,
                'points': 0,
                'owned_map': {},
                'completed_trips_count': 0,
                'last_order_at': None,
                'now': now,
            }

        owned_map = {}
        rows = UserVouchers.objects.filter(user=user).values('voucher_id', 'status')
        for row in rows:
            vid = row['voucher_id']
            entry = owned_map.setdefault(vid, {'total': 0, 'unused': 0, 'used': 0})
            entry['total'] += 1
            if row['status'] == 'unused':
                entry['unused'] += 1
            elif row['status'] == 'used':
                entry['used'] += 1

        completed_trips_count = OrderVendors.objects.filter(
            order__customer=user,
            status='completed',
        ).count()
        last_order_at = OrderVendors.objects.filter(
            order__customer=user,
        ).aggregate(last=Max('created_at')).get('last')

        return {
            'is_authenticated': True,
            'points': int(getattr(user, 'total_eco_points', 0) or 0),
            'owned_map': owned_map,
            'completed_trips_count': completed_trips_count,
            'last_order_at': last_order_at,
            'now': now,
        }

    @staticmethod
    def evaluate_voucher_for_user(voucher, ctx):
        """Evaluates Shopee-style eligibility for a system voucher against the user's state."""
        reward_type = getattr(voucher, 'reward_type', 'discount') or 'discount'
        points_required = int(getattr(voucher, 'points_required', 0) or 0)
        qty_total = getattr(voucher, 'quantity_total', None)
        qty_redeemed = int(getattr(voucher, 'quantity_redeemed', 0) or 0)
        per_user_limit = getattr(voucher, 'per_user_limit', None)
        is_sold_out = qty_total is not None and qty_redeemed >= qty_total

        if reward_type == 'welcome':
            condition_summary = 'Dành cho thành viên Sơn Trà ReLoop (nhận miễn phí)'
        elif reward_type == 'first_trip':
            condition_summary = 'Hoàn thành ít nhất 1 chuyến đi trên Sơn Trà ReLoop'
        elif reward_type == 'winback':
            condition_summary = f'Khách hàng quay lại sau hơn {WINBACK_INACTIVE_DAYS} ngày chưa đặt tour'
        elif points_required > 0:
            condition_summary = f'Đổi bằng {points_required:,} RE-Points'.replace(',', '.')
        else:
            condition_summary = 'Ưu đãi miễn phí từ hệ thống'

        if not ctx or not ctx.get('is_authenticated'):
            return {
                'eligibility_status': 'sold_out' if is_sold_out else 'ineligible',
                'is_eligible': False,
                'can_claim': False,
                'can_use': False,
                'eligibility_reason': 'Voucher đã hết lượt phát' if is_sold_out else 'Đăng nhập để kiểm tra điều kiện sử dụng',
                'condition_summary': condition_summary,
                'user_owned_count': 0,
                'user_unused_count': 0,
                'user_used_count': 0,
            }

        owned = ctx.get('owned_map', {}).get(voucher.id, {'total': 0, 'unused': 0, 'used': 0})
        owned_total = owned['total']
        owned_unused = owned['unused']
        owned_used = owned['used']

        # 1. Already saved in user's wallet and ready to use
        if owned_unused > 0:
            return {
                'eligibility_status': 'ready_to_use',
                'is_eligible': True,
                'can_claim': False,
                'can_use': True,
                'eligibility_reason': 'Đã có trong ví · Sẵn sàng áp dụng khi đặt tour',
                'condition_summary': condition_summary,
                'user_owned_count': owned_total,
                'user_unused_count': owned_unused,
                'user_used_count': owned_used,
            }

        # 2. Already reached per-user limit (and none unused -> used)
        if per_user_limit is not None and owned_total >= per_user_limit:
            return {
                'eligibility_status': 'used',
                'is_eligible': False,
                'can_claim': False,
                'can_use': False,
                'eligibility_reason': 'Bạn đã sử dụng hết lượt ưu đãi của voucher này',
                'condition_summary': condition_summary,
                'user_owned_count': owned_total,
                'user_unused_count': owned_unused,
                'user_used_count': owned_used,
            }

        # 3. Sold out
        if is_sold_out:
            return {
                'eligibility_status': 'sold_out',
                'is_eligible': False,
                'can_claim': False,
                'can_use': False,
                'eligibility_reason': 'Voucher đã hết lượt phát trên hệ thống',
                'condition_summary': condition_summary,
                'user_owned_count': owned_total,
                'user_unused_count': owned_unused,
                'user_used_count': owned_used,
            }

        # 4. System program conditions
        if reward_type == 'first_trip':
            if ctx.get('completed_trips_count', 0) < 1:
                return {
                    'eligibility_status': 'ineligible',
                    'is_eligible': False,
                    'can_claim': False,
                    'can_use': False,
                    'eligibility_reason': 'Chưa đủ điều kiện · Cần hoàn thành ít nhất 1 chuyến đi',
                    'condition_summary': condition_summary,
                    'user_owned_count': owned_total,
                    'user_unused_count': owned_unused,
                    'user_used_count': owned_used,
                }
        elif reward_type == 'winback':
            last_order_at = ctx.get('last_order_at')
            cutoff = ctx['now'] - timedelta(days=WINBACK_INACTIVE_DAYS)
            if not last_order_at or last_order_at >= cutoff:
                return {
                    'eligibility_status': 'ineligible',
                    'is_eligible': False,
                    'can_claim': False,
                    'can_use': False,
                    'eligibility_reason': f'Chưa đủ điều kiện · Dành cho khách quay lại sau {WINBACK_INACTIVE_DAYS} ngày',
                    'condition_summary': condition_summary,
                    'user_owned_count': owned_total,
                    'user_unused_count': owned_unused,
                    'user_used_count': owned_used,
                }

        # 5. RE-Points requirement
        user_points = int(ctx.get('points', 0) or 0)
        if points_required > 0 and user_points < points_required:
            diff = points_required - user_points
            return {
                'eligibility_status': 'ineligible',
                'is_eligible': False,
                'can_claim': False,
                'can_use': False,
                'eligibility_reason': f'Chưa đủ điểm · Còn thiếu {diff:,} RE-Points'.replace(',', '.'),
                'condition_summary': condition_summary,
                'user_owned_count': owned_total,
                'user_unused_count': owned_unused,
                'user_used_count': owned_used,
            }

        # 6. Eligible to claim / redeem!
        reason = (
            'Đủ điều kiện · Lưu miễn phí vào ví để sử dụng ngay'
            if points_required == 0
            else f'Đủ điều kiện · Đổi {points_required:,} RE-Points để dùng ngay'.replace(',', '.')
        )
        return {
            'eligibility_status': 'eligible_to_claim',
            'is_eligible': True,
            'can_claim': True,
            'can_use': False,
            'eligibility_reason': reason,
            'condition_summary': condition_summary,
            'user_owned_count': owned_total,
            'user_unused_count': owned_unused,
            'user_used_count': owned_used,
        }

    @staticmethod
    def redeem_reward(user_obj, voucher_id):
        """
        Executes real-time points deduction (or free system voucher claim) and reward acquisition
        within an atomic database transaction.
        Uses select_for_update to lock voucher and user rows and prevent race conditions.
        """
        if not voucher_id:
            raise ValidationError({'voucher_id': 'Vui lòng cung cấp mã phần thưởng cần đổi.'})

        now = timezone.now()
        with transaction.atomic():
            try:
                voucher = Vouchers.objects.select_for_update().get(
                    id=voucher_id,
                    is_active=True,
                    deleted_at__isnull=True,
                    approval_status='approved'
                )
            except Vouchers.DoesNotExist:
                raise NotFound({'error': 'Phần thưởng không tồn tại hoặc đã hết hạn áp dụng.'})

            if voucher.effective_from and voucher.effective_from > now:
                raise ValidationError({'error': 'Phần thưởng chưa bắt đầu áp dụng.'})
            if voucher.effective_to and voucher.effective_to < now:
                raise ValidationError({'error': 'Phần thưởng này đã hết hạn chương trình.'})

            # Lock the user record for update to guarantee concurrency safety
            user = Users.objects.select_for_update().get(id=user_obj.id)

            if voucher.quantity_total is not None and (voucher.quantity_redeemed or 0) >= voucher.quantity_total:
                raise ValidationError({'error': 'Phần thưởng này đã hết lượt đổi.'})
            used_count = UserVouchers.objects.filter(user=user, voucher=voucher).count()
            if voucher.per_user_limit is not None and used_count >= voucher.per_user_limit:
                raise ValidationError({'error': 'Bạn đã đạt giới hạn đổi phần thưởng này.'})

            reward_type = getattr(voucher, 'reward_type', 'discount') or 'discount'
            if reward_type == 'first_trip':
                completed_count = OrderVendors.objects.filter(
                    order__customer=user,
                    status='completed',
                ).count()
                if completed_count < 1:
                    raise ValidationError({
                        'error': 'Bạn chưa đủ điều kiện! Cần hoàn thành ít nhất 1 chuyến đi để nhận voucher này.'
                    })
            elif reward_type == 'winback':
                cutoff = now - timedelta(days=WINBACK_INACTIVE_DAYS)
                last_order_at = OrderVendors.objects.filter(
                    order__customer=user,
                ).aggregate(last=Max('created_at')).get('last')
                if not last_order_at or last_order_at >= cutoff:
                    raise ValidationError({
                        'error': f'Voucher này chỉ dành cho khách hàng quay lại sau {WINBACK_INACTIVE_DAYS} ngày chưa đặt tour.'
                    })

            points_required = int(voucher.points_required or 0)
            if points_required > 0 and user.total_eco_points < points_required:
                diff = points_required - user.total_eco_points
                raise ValidationError({
                    'error': f'Số dư điểm không đủ! Bạn còn thiếu {diff} RE-Points nữa để đổi phần thưởng này.'
                })

            # 1. Issue a unique user voucher
            user_voucher = UserVouchers.objects.create(
                user=user,
                voucher=voucher,
                status='unused'
            )
            Vouchers.objects.filter(pk=voucher.pk).update(
                quantity_redeemed=F('quantity_redeemed') + 1
            )
            voucher.refresh_from_db()

            # 2. Write immutable record into Points Ledger when points are spent
            ledger_id = None
            if points_required > 0:
                points_ledger = PointsLedger.objects.create(
                    user=user,
                    vendor=None,
                    points_change=-points_required,
                    reason=f"Đổi phần thưởng: {voucher.title}",
                    reference_type="voucher_redemption",
                    user_voucher=user_voucher
                )
                ledger_id = points_ledger.id

            # 3. Refresh user record from database to read updated balance from trigger
            user.refresh_from_db()

            action_msg = (
                f'Đã lưu voucher "{voucher.title}" vào ví của bạn!'
                if points_required == 0
                else f'Đổi thành công "{voucher.title}"!'
            )
            return {
                'success': True,
                'message': action_msg,
                'user_voucher': user_voucher,
                'new_total_points': user.total_eco_points,
                'ledger_id': ledger_id
            }

    @staticmethod
    def get_my_vouchers(user_obj):
        """Retrieves all vouchers and gift redemption cards owned by the user."""
        return UserVouchers.objects.filter(
            user=user_obj
        ).select_related('voucher', 'voucher__vendor', 'voucher__applicable_tour').order_by('-acquired_at')

    @staticmethod
    def get_user_ledger(user_obj):
        """Retrieves points activity timeline for the user."""
        return PointsLedger.objects.filter(
            user=user_obj
        ).order_by('-created_at')
