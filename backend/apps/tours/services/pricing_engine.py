from decimal import Decimal, ROUND_CEILING, ROUND_HALF_UP
from django.utils import timezone

from apps.tours.models import PricingConfig


DEFAULT_PRICING_CONFIG = {
    'platform_rate': 0.05,
    'conservation_rate': 0.10,
    'child_bands': [
        {'min_age': 6, 'max_age': 9, 'rate': 0.70, 'code': 'TE'},
        {'min_age': 10, 'max_age': None, 'rate': 1.00, 'code': 'NL'},
    ],
    'group_tiers': [
        {'min_pax': 10, 'max_pax': 15, 'discount_pct': 0.10, 'code': 'G1'},
        {'min_pax': 16, 'max_pax': None, 'discount_pct': 0.15, 'code': 'G2'},
    ],
    'family_package_pct': 0.05,
    'min_age_default': 6,
    'guide_ratio_max': 15,
    'hold_minutes': 15,
    'payout_hold_hours': 72,
    'default_floor_price': 170000,
}


class PricingValidationError(ValueError):
    """Structured pricing/validation error matching {code, message, field}."""

    def __init__(self, code, message, field=None, status_code=400, payload=None):
        super().__init__(message)
        self.code = code
        self.message = message
        self.field = field
        self.status_code = status_code
        self.payload = payload or {}

    def to_dict(self):
        return {
            'code': self.code,
            'message': self.message,
            'field': self.field,
        }


def get_active_pricing_config(at_time=None):
    """Return active pricing_config values effective at `at_time` merged with defaults."""
    target_time = at_time or timezone.now()
    config = dict(DEFAULT_PRICING_CONFIG)
    rows = (
        PricingConfig.objects.filter(is_active=True, effective_from__lte=target_time)
        .order_by('config_key', '-effective_from')
    )
    seen_keys = set()
    for row in rows:
        if row.config_key in seen_keys:
            continue
        seen_keys.add(row.config_key)
        config[row.config_key] = row.config_value
    return config


def round_vnd(amount):
    """Round VND amount to nearest integer using standard half-up."""
    return Decimal(str(amount)).quantize(Decimal('1'), rounding=ROUND_HALF_UP)


def round_up_1000(amount):
    """Round VND amount UP to nearest 1,000 VND multiple."""
    dec = Decimal(str(amount))
    if dec <= 0:
        return Decimal('0')
    units = (dec / Decimal('1000')).to_integral_value(rounding=ROUND_CEILING)
    return units * Decimal('1000')


def is_multiple_of_1000(amount):
    """Return True when amount is a non-negative multiple of 1,000 VND."""
    dec = Decimal(str(amount))
    return dec >= 0 and (dec % Decimal('1000')) == 0


def _resolve_child_rate(age, child_bands):
    for band in child_bands:
        min_a = band.get('min_age', 0)
        max_a = band.get('max_age')
        if age >= min_a and (max_a is None or age <= max_a):
            return Decimal(str(band.get('rate', 1.0))), band.get('code', 'NL')
    return Decimal('1.0'), 'NL'


def _compute_voucher_discount(voucher, base_amount):
    if not voucher or base_amount <= 0:
        return Decimal('0')

    if isinstance(voucher, dict):
        discount_type = voucher.get('discount_type', 'fixed')
        discount_amount = voucher.get('discount_amount')
        discount_percent = voucher.get('discount_percent')
        max_discount = voucher.get('max_discount')
        min_order = voucher.get('min_order_value')
    else:
        discount_type = getattr(voucher, 'discount_type', 'fixed')
        discount_amount = getattr(voucher, 'discount_amount', None)
        discount_percent = getattr(voucher, 'discount_percent', None)
        max_discount = getattr(voucher, 'max_discount', None)
        min_order = getattr(voucher, 'min_order_value', None)

    if min_order is not None and base_amount < Decimal(str(min_order)):
        raise PricingValidationError(
            'VOUCHER_MIN_ORDER_NOT_MET',
            f'Đơn hàng phải đạt tối thiểu {int(min_order):,} đ để áp dụng voucher.',
            field='voucher',
        )

    if discount_type == 'percent' or (discount_percent and not discount_amount):
        pct = Decimal(str(discount_percent or 0)) / Decimal('100')
        discount = round_vnd(base_amount * pct)
    else:
        discount = Decimal(str(discount_amount or 0))

    if max_discount is not None:
        discount = min(discount, Decimal(str(max_discount)))

    return min(discount, base_amount)


def calculate_tour_pricing(
    *,
    tour,
    adults_count,
    children_count=0,
    participants=None,
    flash_sale_unit_price=None,
    vendor_voucher=None,
    platform_voucher=None,
    eco_points_discount=Decimal('0'),
    eco_voucher_discount=Decimal('0'),
    at_time=None,
):
    """
    Execute the 5-step pricing pipeline from Section 4 of the specification.
    Returns computed totals and full `pricing_snapshot` JSON payload.
    """
    config = get_active_pricing_config(at_time=at_time)
    child_bands = config['child_bands']
    group_tiers = config['group_tiers']
    family_pct = Decimal(str(config['family_package_pct']))
    default_floor = Decimal(str(config.get('default_floor_price', 170000)))

    tour_type = getattr(tour, 'tour_type', 'shared')
    total_pax = int(adults_count) + int(children_count)
    if total_pax <= 0:
        raise PricingValidationError('PAX_OUT_OF_RANGE', 'Số khách phải lớn hơn 0.', field='pax')

    floor_price = Decimal(str(getattr(tour, 'floor_price', None) or default_floor))
    vendor = getattr(tour, 'vendor', None)
    vendor_override_rate = getattr(vendor, 'commission_rate', None) if vendor else None
    platform_rate = Decimal(
        str(vendor_override_rate if vendor_override_rate is not None else config['platform_rate'])
    )

    # Step 1: Age-band pricing / private trip pricing
    base_unit_price = Decimal(
        str(
            getattr(tour, 'base_price', None)
            if getattr(tour, 'base_price', None) is not None
            else getattr(tour, 'price', 0)
        )
    )
    age_breakdown = []
    if tour_type == 'private':
        trip_price = Decimal(str(getattr(tour, 'trip_price', None) or base_unit_price))
        effective_unit = round_up_1000(trip_price / Decimal(total_pax))
        step1_total = effective_unit * Decimal(total_pax)
        age_breakdown.append({'code': 'PRIVATE', 'count': total_pax, 'unit_price': int(effective_unit)})
    else:
        effective_unit = base_unit_price
        if participants:
            step1_total = Decimal('0')
            counts = {}
            for p in participants:
                age = p.get('age')
                if age is None:
                    rate, code = Decimal('1.00'), 'NL'
                else:
                    rate, code = _resolve_child_rate(int(age), child_bands)
                pax_price = round_vnd(base_unit_price * rate)
                step1_total += pax_price
                counts[code] = counts.get(code, 0) + 1
            for code, cnt in counts.items():
                age_breakdown.append({'code': code, 'count': cnt})
        else:
            child_rate = Decimal('0.70')
            for b in child_bands:
                if Decimal(str(b.get('rate', 1))) < Decimal('1'):
                    child_rate = Decimal(str(b['rate']))
                    break
            adult_total = round_vnd(base_unit_price * Decimal(adults_count))
            child_total = round_vnd(base_unit_price * child_rate) * Decimal(children_count)
            step1_total = adult_total + child_total
            if adults_count:
                age_breakdown.append({'code': 'NL', 'count': int(adults_count), 'rate': 1.0})
            if children_count:
                age_breakdown.append({'code': 'TE', 'count': int(children_count), 'rate': float(child_rate)})

    # Step 2: Tour-type discount (non-stackable)
    discount_tier_code = None
    tour_discount_pct = Decimal('0')
    if tour_type in ('group', 'organized'):
        best_pct = Decimal('0')
        for tier in group_tiers:
            min_p = int(tier.get('min_pax', 0))
            max_p = tier.get('max_pax')
            if total_pax >= min_p and (max_p is None or total_pax <= int(max_p)):
                pct = Decimal(str(tier.get('discount_pct', 0)))
                if pct >= best_pct:
                    best_pct = pct
                    discount_tier_code = tier.get('code')
        tour_discount_pct = best_pct
    elif tour_type == 'family':
        tour_discount_pct = family_pct
        discount_tier_code = 'FM'

    step2_total = round_vnd(step1_total * (Decimal('1') - tour_discount_pct))

    # Step 3: Flash Sale (shared only, replaces base price, no group discount)
    flash_applied = False
    step3_total = step2_total
    if flash_sale_unit_price is not None:
        if tour_type != 'shared':
            raise PricingValidationError(
                'FLASH_SALE_NOT_ALLOWED',
                'Chỉ tour ghép đoàn (shared) mới được áp dụng Flash Sale.',
                field='flash_sale',
            )
        flash_unit = Decimal(str(flash_sale_unit_price))
        if flash_unit < floor_price:
            raise PricingValidationError(
                'PRICE_BELOW_FLOOR',
                f'Giá Flash Sale ({int(flash_unit):,} đ) không được thấp hơn giá sàn ({int(floor_price):,} đ).',
                field='flash_sale',
            )
        flash_applied = True
        if participants:
            step3_total = Decimal('0')
            for p in participants:
                age = p.get('age')
                rate, _ = _resolve_child_rate(int(age), child_bands) if age is not None else (Decimal('1.00'), 'NL')
                step3_total += round_vnd(flash_unit * rate)
        else:
            child_rate = Decimal('0.70')
            for b in child_bands:
                if Decimal(str(b.get('rate', 1))) < Decimal('1'):
                    child_rate = Decimal(str(b['rate']))
                    break
            step3_total = (
                round_vnd(flash_unit * Decimal(adults_count))
                + round_vnd(flash_unit * child_rate) * Decimal(children_count)
            )
        discount_tier_code = 'FLASH'
        tour_discount_pct = Decimal('0')

    # Step 4: Vendor-funded voucher -> price_vendor_net
    vendor_discount = _compute_voucher_discount(vendor_voucher, step3_total)
    price_vendor_net = max(Decimal('0'), step3_total - vendor_discount)

    # Check per-pax floor price
    avg_pax_price = price_vendor_net / Decimal(total_pax)
    if avg_pax_price < floor_price and not flash_applied:
        # Allow vendor voucher to reduce below floor only if floor rule applies to sale price:
        # Spec Section 4: "Giá bán mỗi khách >= tours.floor_price"
        raise PricingValidationError(
            'PRICE_BELOW_FLOOR',
            f'Giá bán mỗi khách ({int(avg_pax_price):,} đ) thấp hơn giá sàn ({int(floor_price):,} đ).',
            field='price',
        )
    if flash_applied and avg_pax_price < floor_price:
        raise PricingValidationError(
            'PRICE_BELOW_FLOOR',
            f'Giá bán Flash Sale mỗi khách ({int(avg_pax_price):,} đ) thấp hơn giá sàn ({int(floor_price):,} đ).',
            field='flash_sale',
        )

    # Step 5: Platform voucher + Eco-Points -> amount_due
    if platform_voucher and flash_applied:
        stackable = (
            platform_voucher.get('stackable_with_flash', False)
            if isinstance(platform_voucher, dict)
            else getattr(platform_voucher, 'stackable_with_flash', False)
        )
        if not stackable:
            raise PricingValidationError(
                'VOUCHER_NOT_STACKABLE_WITH_FLASH',
                'Voucher sàn không được dùng chung với giá Flash Sale.',
                field='platform_voucher',
            )

    platform_voucher_discount = _compute_voucher_discount(platform_voucher, price_vendor_net)
    max_platform_discount = round_vnd(price_vendor_net * platform_rate)
    if platform_voucher_discount > max_platform_discount:
        raise PricingValidationError(
            'DISCOUNT_EXCEEDS_LIMIT',
            f'Giảm giá sàn ({int(platform_voucher_discount):,} đ) vượt quá giới hạn phí sàn ({int(max_platform_discount):,} đ).',
            field='platform_voucher',
        )

    eco_points_dec = Decimal(str(eco_points_discount or 0))
    eco_voucher_dec = Decimal(str(eco_voucher_discount or 0))
    total_platform_discount = min(
        price_vendor_net,
        platform_voucher_discount + eco_points_dec + eco_voucher_dec,
    )
    amount_due = max(Decimal('0'), price_vendor_net - total_platform_discount)

    vendor_voucher_code = (
        vendor_voucher.get('code') if isinstance(vendor_voucher, dict) else getattr(vendor_voucher, 'code', None)
    ) if vendor_voucher else None
    platform_voucher_code = (
        platform_voucher.get('code') if isinstance(platform_voucher, dict) else getattr(platform_voucher, 'code', None)
    ) if platform_voucher else None

    pricing_snapshot = {
        'tour_type': tour_type,
        'total_pax': total_pax,
        'age_bands': age_breakdown,
        'discount_tier': discount_tier_code,
        'tour_discount_pct': float(tour_discount_pct),
        'flash_applied': flash_applied,
        'steps': {
            'step1_age_or_trip_total': int(step1_total),
            'step2_after_tour_discount': int(step2_total),
            'step3_after_flash_sale': int(step3_total),
            'step4_vendor_discount': int(vendor_discount),
            'price_vendor_net': int(price_vendor_net),
            'platform_voucher_discount': int(platform_voucher_discount),
            'eco_discount': int(eco_points_dec + eco_voucher_dec),
            'platform_discount': int(total_platform_discount),
            'amount_due': int(amount_due),
        },
        'vouchers': {
            'vendor_voucher_code': vendor_voucher_code,
            'platform_voucher_code': platform_voucher_code,
        },
        'params_used': {
            'base_unit_price': int(effective_unit),
            'floor_price': int(floor_price),
            'platform_rate': float(platform_rate),
            'conservation_rate': float(config['conservation_rate']),
            'child_bands': child_bands,
            'group_tiers': group_tiers,
            'family_package_pct': float(family_pct),
        },
    }

    return {
        'unit_price': effective_unit,
        'price_vendor_net': price_vendor_net,
        'vendor_discount': vendor_discount,
        'platform_voucher_discount': platform_voucher_discount,
        'eco_discount': eco_points_dec + eco_voucher_dec,
        'platform_discount': total_platform_discount,
        'amount_due': amount_due,
        'pricing_snapshot': pricing_snapshot,
    }


def calculate_ledger_split(
    *,
    price_vendor_net,
    platform_rate,
    conservation_rate,
    gateway_fee=Decimal('0'),
    platform_discount=Decimal('0'),
):
    """
    Compute ledger split on payment settlement (Section 4):
    - platform_fee = round(price_vendor_net * platform_rate)
    - conservation = round(price_vendor_net * conservation_rate)
    - vendor_payable = price_vendor_net - platform_fee - conservation
    Guarantees platform_fee + conservation + vendor_payable == price_vendor_net.
    """
    net = Decimal(str(price_vendor_net))
    p_rate = Decimal(str(platform_rate))
    c_rate = Decimal(str(conservation_rate))

    platform_fee = round_vnd(net * p_rate)
    conservation = round_vnd(net * c_rate)
    vendor_payable = net - platform_fee - conservation

    return {
        'gross_amount': net,
        'platform_fee': platform_fee,
        'conservation_fund': conservation,
        'vendor_net_amount': vendor_payable,
        'gateway_fee': Decimal(str(gateway_fee or 0)),
        'platform_discount': Decimal(str(platform_discount or 0)),
        'rates_snapshot': {
            'platform_rate': float(p_rate),
            'conservation_rate': float(c_rate),
        },
    }
