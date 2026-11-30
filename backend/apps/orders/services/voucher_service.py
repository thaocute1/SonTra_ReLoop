import datetime
from decimal import Decimal
from django.db.models import Q
from django.utils import timezone

from apps.orders.models import OrderVendors, UserVouchers, VoucherClaims, Vouchers
from apps.tours.services.pricing_engine import PricingValidationError


def _lock_unused_user_voucher(customer, code_or_id):
    if not code_or_id:
        return None
    raw = str(code_or_id).strip()
    if not raw:
        return None
    q = Q(voucher__code=raw)
    if raw.isdigit():
        q = q | Q(id=int(raw))
    uv = (
        UserVouchers.objects.select_for_update()
        .select_related('voucher')
        .filter(user=customer, status='unused')
        .filter(q)
        .first()
    )
    if not uv:
        raise PricingValidationError('VOUCHER_INVALID', f'Mã voucher "{raw}" không hợp lệ hoặc đã được sử dụng.', field='voucher')
    return uv


def _validate_single_voucher(uv, *, customer, tour_obj, subtotal, is_flash_sale, device_id, now):
    v = uv.voucher
    if not getattr(v, 'is_active', True) or getattr(v, 'deleted_at', None) is not None:
        raise PricingValidationError('VOUCHER_INACTIVE', f'Voucher {v.code} hiện không còn hiệu lực.', field='voucher')
    if getattr(v, 'effective_from', None) and now < v.effective_from:
        raise PricingValidationError('VOUCHER_NOT_STARTED', f'Voucher {v.code} chưa đến thời gian áp dụng.', field='voucher')
    if getattr(v, 'effective_to', None) and now > v.effective_to:
        raise PricingValidationError('VOUCHER_EXPIRED', f'Voucher {v.code} đã hết hạn sử dụng.', field='voucher')

    tour_type = getattr(tour_obj, 'tour_type', 'shared')
    applicable_types = getattr(v, 'applicable_tour_types', None) or []
    if applicable_types and tour_type not in applicable_types:
        raise PricingValidationError(
            'VOUCHER_TOUR_TYPE_NOT_ALLOWED',
            f'Voucher {v.code} không áp dụng cho loại tour {tour_type}.',
            field='voucher',
        )
    if getattr(v, 'applicable_tour_id', None) and v.applicable_tour_id != tour_obj.id:
        raise PricingValidationError('VOUCHER_TOUR_NOT_ALLOWED', f'Voucher {v.code} không áp dụng cho tour này.', field='voucher')
    if getattr(v, 'vendor_id', None) and getattr(tour_obj, 'vendor_id', None) != v.vendor_id:
        raise PricingValidationError('VOUCHER_VENDOR_MISMATCH', f'Voucher {v.code} chỉ áp dụng cho nhà cung cấp phát hành.', field='voucher')

    min_order = getattr(v, 'min_order_value', None)
    if min_order is not None and Decimal(str(min_order)) > 0 and Decimal(str(subtotal)) < Decimal(str(min_order)):
        raise PricingValidationError(
            'VOUCHER_MIN_ORDER_NOT_MET',
            f'Đơn đặt chưa đạt giá trị tối thiểu {int(Decimal(str(min_order))):,} đ để dùng {v.code}.',
            field='voucher',
        )

    funding_source = getattr(v, 'funding_source', 'platform')
    if funding_source == 'platform' and is_flash_sale and not getattr(v, 'stackable_with_flash', False):
        raise PricingValidationError(
            'VOUCHER_NOT_STACKABLE_WITH_FLASH',
            'Voucher sàn không được dùng chung với giá Flash Sale.',
            field='platform_voucher_code',
        )

    # Quy tắc đặc biệt cho SR-NEW-10K và SR-REF-10K (Mục 8)
    if v.code in ('SR-NEW-10K', 'SR-REF-10K'):
        if not getattr(customer, 'phone_verified_at', None):
            raise PricingValidationError(
                'PHONE_NOT_VERIFIED',
                f'Voucher {v.code} yêu cầu xác minh số điện thoại trước khi sử dụng.',
                field='voucher',
            )
        phone = getattr(customer, 'phone', None)
        if phone and VoucherClaims.objects.filter(voucher_code=v.code, phone=phone).exists():
            raise PricingValidationError(
                'VOUCHER_PHONE_ALREADY_CLAIMED',
                f'Số điện thoại này đã sử dụng ưu đãi {v.code} trước đó.',
                field='voucher',
            )
        if device_id and VoucherClaims.objects.filter(voucher_code=v.code, device_id=device_id).exists():
            raise PricingValidationError(
                'VOUCHER_DEVICE_ALREADY_CLAIMED',
                f'Thiết bị này đã sử dụng ưu đãi {v.code} trước đó.',
                field='device_id',
            )

    if v.code == 'SR-NEW-10K':
        has_completed = OrderVendors.objects.filter(
            order__customer=customer,
            status='completed',
        ).exists()
        if has_completed:
            raise PricingValidationError(
                'VOUCHER_FIRST_ORDER_ONLY',
                'Voucher SR-NEW-10K chỉ áp dụng cho khách hàng chưa có đơn hoàn tất.',
                field='voucher',
            )

    if v.code == 'SR-REF-10K':
        month_ago = now - datetime.timedelta(days=30)
        recent_claims = VoucherClaims.objects.filter(
            voucher_code='SR-REF-10K',
            user=customer,
            claimed_at__gte=month_ago,
        ).count()
        if recent_claims >= 5:
            raise PricingValidationError(
                'REFERRAL_MONTHLY_LIMIT_EXCEEDED',
                'Bạn đã đạt giới hạn tối đa 5 lượt ưu đãi giới thiệu mỗi tháng.',
                field='voucher',
            )


def resolve_and_validate_booking_vouchers(
    *,
    customer,
    tour_obj,
    subtotal,
    platform_voucher_code=None,
    vendor_voucher_code=None,
    legacy_voucher_code=None,
    is_flash_sale=False,
    device_id=None,
    now=None,
):
    """
    Validate up to 1 platform/eco voucher + 1 vendor voucher per sub-order (Section 8).
    Marks validated UserVouchers as used and records VoucherClaims for anti-abuse.
    """
    current_dt = now or timezone.now()
    p_uv = _lock_unused_user_voucher(customer, platform_voucher_code)
    v_uv = _lock_unused_user_voucher(customer, vendor_voucher_code)

    if legacy_voucher_code and not (p_uv or v_uv):
        legacy_uv = _lock_unused_user_voucher(customer, legacy_voucher_code)
        src = getattr(legacy_uv.voucher, 'funding_source', 'platform')
        if src == 'vendor':
            v_uv = legacy_uv
        else:
            p_uv = legacy_uv

    if p_uv and getattr(p_uv.voucher, 'funding_source', 'platform') == 'vendor':
        raise PricingValidationError(
            'INVALID_PLATFORM_VOUCHER',
            'Mã truyền vào platform_voucher_code không phải voucher sàn.',
            field='platform_voucher_code',
        )
    if v_uv and getattr(v_uv.voucher, 'funding_source', 'platform') != 'vendor':
        raise PricingValidationError(
            'INVALID_VENDOR_VOUCHER',
            'Mã truyền vào vendor_voucher_code không phải voucher của nhà cung cấp.',
            field='vendor_voucher_code',
        )

    for uv in (v_uv, p_uv):
        if uv is None:
            continue
        _validate_single_voucher(
            uv,
            customer=customer,
            tour_obj=tour_obj,
            subtotal=subtotal,
            is_flash_sale=is_flash_sale,
            device_id=device_id,
            now=current_dt,
        )
        uv.status = 'used'
        uv.used_at = current_dt
        uv.save(update_fields=['status', 'used_at'])
        if uv.voucher.code in ('SR-NEW-10K', 'SR-REF-10K'):
            VoucherClaims.objects.create(
                voucher_code=uv.voucher.code,
                user=customer,
                phone=getattr(customer, 'phone', None),
                device_id=device_id,
            )

    return {
        'platform_user_voucher': p_uv,
        'vendor_user_voucher': v_uv,
        'platform_voucher': p_uv.voucher if p_uv else None,
        'vendor_voucher': v_uv.voucher if v_uv else None,
    }


def issue_event_voucher(*, trigger, user, vendor=None, now=None):
    """
    Auto-issue event vouchers (SR-BACK-5P, SR-REV-10K, SR-REF-10K, SR-WX-105)
    when the corresponding lifecycle event occurs (Section 8).
    """
    current_dt = now or timezone.now()
    q = Vouchers.objects.filter(
        trigger=trigger,
        is_active=True,
        approval_status='approved',
        deleted_at__isnull=True,
    )
    if vendor is not None:
        q = q.filter(Q(vendor=vendor) | Q(vendor__isnull=True))
    voucher = q.order_by('-vendor_id', 'id').first()
    if not voucher:
        return None
    return UserVouchers.objects.create(
        user=user,
        voucher=voucher,
        status='unused',
        acquired_at=current_dt,
    )
