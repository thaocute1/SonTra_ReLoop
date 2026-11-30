import datetime
import math
from decimal import Decimal
from django.utils import timezone

from apps.tours.models import AllowedRoutes
from .pricing_engine import (
    PricingValidationError,
    get_active_pricing_config,
    is_multiple_of_1000,
)


TOUR_TYPE_RULES = {
    'shared': {'abbr': 'SH', 'min_pax': 6, 'max_pax': 15, 'cutoff_hours': 12},
    'private': {'abbr': 'PR', 'min_pax': 1, 'max_pax': 3, 'cutoff_hours': 48},
    'family': {'abbr': 'FM', 'min_pax': 2, 'max_pax': 6, 'cutoff_hours': 24},
    'group': {'abbr': 'GR', 'min_pax': 10, 'max_pax': 15, 'cutoff_hours': 48},
    'organized': {'abbr': 'OR', 'min_pax': 16, 'max_pax': None, 'cutoff_hours': 168},
}

RESTRICTED_KEYWORDS = (
    'săn thú',
    'cho thú ăn',
    'xem thú ban đêm',
)


class TourValidationError(PricingValidationError):
    """Structured error for vendor tour creation and customer booking validation."""


def _haversine_m(lat1, lng1, lat2, lng2):
    r = 6371000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lng2 - lng1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def _check_geofence_violations(allowed_route, checkpoints):
    if not allowed_route or not checkpoints:
        return None
    fences = allowed_route.restricted_geofences or []
    for fence in fences:
        f_lat = fence.get('lat')
        f_lng = fence.get('lng')
        f_rad = fence.get('radius_m')
        if f_lat is None or f_lng is None or f_rad is None:
            continue
        for cp in checkpoints:
            cp_lat = float(cp.get('lat', cp.get('latitude', 0)))
            cp_lng = float(cp.get('lng', cp.get('longitude', 0)))
            if _haversine_m(cp_lat, cp_lng, float(f_lat), float(f_lng)) <= float(f_rad):
                return fence.get('name', 'Vùng cấm bảo tồn')
    return None


def generate_tour_code(tour_type, route_code, session_code='S', seq=1):
    """Generate code ST-{loại}-{tuyến}-{buổi}-{STT 3 số} (Section 9)."""
    abbr = TOUR_TYPE_RULES.get(tour_type, {}).get('abbr', 'SH')
    r_code = str(route_code or 'TS').upper()
    s_code = str(session_code or 'S').upper()
    return f"ST-{abbr}-{r_code}-{s_code}-{int(seq):03d}"


def generate_schedule_code(tour_code, departure_date, start_time):
    """Generate code {mã tour}-{YYYYMMDD}-{HHmm} (Section 9)."""
    date_part = departure_date.strftime('%Y%m%d') if hasattr(departure_date, 'strftime') else str(departure_date).replace('-', '')
    if hasattr(start_time, 'strftime'):
        time_part = start_time.strftime('%H%M')
    else:
        time_part = str(start_time).replace(':', '')[:4]
    return f"{tour_code}-{date_part}-{time_part}"


def validate_vendor_tour_creation(vendor, data, checkpoints=None):
    """
    Validate vendor tour submission against all 8 rules in Section 5.
    Raises TourValidationError with {code, message, field}.
    """
    config = get_active_pricing_config()
    min_age_default = int(config.get('min_age_default', 6))
    default_floor_price = Decimal(str(config.get('default_floor_price', 170000)))

    # 1. VENDOR_NOT_APPROVED
    if not vendor or getattr(vendor, 'status', None) != 'approved':
        raise TourValidationError(
            'VENDOR_NOT_APPROVED',
            'Hồ sơ đối tác chưa được duyệt nên không thể đăng tour.',
            field='vendor_id',
        )

    # 2. VENDOR_NOT_LICENSED
    has_guide = bool(data.get('has_guide', True))
    vendor_type = getattr(vendor, 'vendor_type', 'tour_operator')
    has_license = bool(getattr(vendor, 'business_license_code', None))
    if has_guide and vendor_type != 'tour_operator' and not has_license:
        raise TourValidationError(
            'VENDOR_NOT_LICENSED',
            'Chỉ doanh nghiệp lữ hành có giấy phép mới được đăng tour có hướng dẫn viên.',
            field='vendor_type',
        )

    # 3. ROUTE_NOT_ALLOWED
    route_id = data.get('allowed_route_id')
    route_code = data.get('route_code')
    allowed_route = None
    if route_id:
        allowed_route = AllowedRoutes.objects.filter(id=route_id, is_active=True).first()
    elif route_code:
        allowed_route = AllowedRoutes.objects.filter(code=str(route_code).upper(), is_active=True).first()

    if not allowed_route:
        raise TourValidationError(
            'ROUTE_NOT_ALLOWED',
            'Tuyến đường không thuộc danh mục tuyến được phép khai thác tại Sơn Trà.',
            field='allowed_route_id',
        )

    violated_fence = _check_geofence_violations(allowed_route, checkpoints)
    if violated_fence:
        raise TourValidationError(
            'ROUTE_NOT_ALLOWED',
            f'Lộ trình đi vào khu vực cấm ({violated_fence}).',
            field='checkpoints',
        )

    # 4. TYPE_PARAMS_INVALID
    tour_type = data.get('tour_type', 'shared')
    if tour_type not in TOUR_TYPE_RULES:
        raise TourValidationError(
            'TYPE_PARAMS_INVALID',
            'Loại tour phải là shared, private, family, group hoặc organized.',
            field='tour_type',
        )

    rule = TOUR_TYPE_RULES[tour_type]
    min_pax = int(data.get('min_pax', rule['min_pax']))
    max_pax = int(data.get('max_pax', rule['max_pax'] or 50))
    if min_pax > max_pax or min_pax < rule['min_pax'] or (rule['max_pax'] is not None and max_pax > rule['max_pax']):
        raise TourValidationError(
            'TYPE_PARAMS_INVALID',
            f"Số khách min_pax/max_pax không hợp lệ cho loại tour {tour_type}.",
            field='min_pax',
        )

    # 5. AGE_BELOW_MIN
    min_age = int(data.get('min_age', min_age_default))
    if min_age < min_age_default:
        raise TourValidationError(
            'AGE_BELOW_MIN',
            f'Tuổi tối thiểu ({min_age}) không được thấp hơn quy định ({min_age_default} tuổi).',
            field='min_age',
        )

    # 6. DIFFICULTY_NOT_ALLOWED
    difficulty = data.get('difficulty_level', 'moderate')
    if tour_type == 'family' and difficulty != 'easy':
        raise TourValidationError(
            'DIFFICULTY_NOT_ALLOWED',
            'Tour gia đình (family) chỉ được phép bán cho tuyến có độ khó dễ (easy).',
            field='difficulty_level',
        )

    # 7. PRICE_BELOW_FLOOR (+ bội số 1.000đ)
    floor_price = Decimal(str(data.get('floor_price', default_floor_price)))
    base_price = Decimal(str(data.get('base_price', data.get('price', 0))))
    if not is_multiple_of_1000(base_price):
        raise TourValidationError(
            'PRICE_NOT_MULTIPLE_OF_1000',
            'Giá niêm yết phải là bội số của 1.000 đ.',
            field='base_price',
        )
    if base_price < floor_price:
        raise TourValidationError(
            'PRICE_BELOW_FLOOR',
            f'Giá cơ sở ({int(base_price):,} đ) không được thấp hơn giá sàn ({int(floor_price):,} đ).',
            field='base_price',
        )

    # 8. CONTENT_RESTRICTED
    text_to_scan = f"{data.get('title', '')} {data.get('description', '')}".lower()
    for kw in RESTRICTED_KEYWORDS:
        if kw in text_to_scan:
            raise TourValidationError(
                'CONTENT_RESTRICTED',
                f'Nội dung chứa từ khóa bị cấm bảo tồn ("{kw}").',
                field='description',
            )

    return {
        'allowed_route': allowed_route,
        'min_pax': min_pax,
        'max_pax': max_pax,
        'min_age': min_age,
        'floor_price': floor_price,
        'base_price': base_price,
        'cutoff_hours': int(data.get('cutoff_hours', rule['cutoff_hours'])),
        'guide_ratio': int(data.get('guide_ratio', config.get('guide_ratio_max', 15))),
    }


def _is_within_season_window(allowed_route, departure_date, start_time, end_time):
    month = departure_date.month
    windows = (allowed_route.season_windows if allowed_route else None) or [
        {'months': [3, 4, 5, 6, 7, 8, 9], 'open': '07:30', 'close': '18:30'},
        {'months': [10, 11, 12, 1, 2], 'open': '07:30', 'close': '17:30'},
    ]
    matched = None
    for w in windows:
        if month in w.get('months', []):
            matched = w
            break
    if not matched:
        return True
    open_t = datetime.time.fromisoformat(matched['open'])
    close_t = datetime.time.fromisoformat(matched['close'])
    return start_time >= open_t and end_time <= close_t


def validate_booking_steps(
    *,
    schedule,
    tour,
    adults_count,
    children_count=0,
    participants=None,
    health_declared=False,
    expected_price=None,
    current_price=None,
    now=None,
):
    """
    Validate customer booking sequentially through all 9 steps in Section 6.
    Stops at the first failing rule and raises TourValidationError.
    """
    current_dt = now or timezone.localtime()
    total_pax = int(adults_count) + int(children_count)
    tour_type = getattr(tour, 'tour_type', 'shared')

    # Step 1: SCHEDULE_CLOSED
    if getattr(tour, 'status', None) != 'published' or getattr(schedule, 'status', None) != 'open':
        raise TourValidationError(
            'SCHEDULE_CLOSED',
            'Lịch khởi hành không mở bán hoặc tour đang tạm ngưng.',
            field='schedule_id',
        )

    # Step 2: CUTOFF_PASSED
    dep_dt = datetime.datetime.combine(schedule.departure_date, schedule.start_time)
    if timezone.is_aware(current_dt):
        dep_dt = timezone.make_aware(dep_dt, timezone.get_current_timezone())
    cutoff_hours = int(getattr(tour, 'cutoff_hours', None) or TOUR_TYPE_RULES.get(tour_type, {}).get('cutoff_hours', 12))
    if current_dt > (dep_dt - datetime.timedelta(hours=cutoff_hours)):
        raise TourValidationError(
            'CUTOFF_PASSED',
            f'Đã quá thời hạn chốt đặt ({cutoff_hours} giờ trước khi khởi hành).',
            field='schedule_id',
        )

    # Step 3: OUT_OF_TIME_WINDOW
    allowed_route = getattr(tour, 'allowed_route', None)
    if not _is_within_season_window(allowed_route, schedule.departure_date, schedule.start_time, schedule.end_time):
        raise TourValidationError(
            'OUT_OF_TIME_WINDOW',
            'Giờ khởi hành hoặc kết thúc nằm ngoài khung giờ mở tuyến Sơn Trà.',
            field='start_time',
        )

    # Step 4: AGE_BELOW_MIN
    config = get_active_pricing_config(at_time=current_dt)
    min_age = max(
        int(getattr(tour, 'min_age', 6) or 6),
        int(config.get('min_age_default', 6)),
    )
    if participants:
        for idx, p in enumerate(participants):
            p_age = p.get('age')
            if p_age is not None and int(p_age) < min_age:
                raise TourValidationError(
                    'AGE_BELOW_MIN',
                    f'Khách thứ {idx + 1} dưới độ tuổi tối thiểu ({min_age} tuổi).',
                    field='participants',
                )

    # Step 5: FAMILY_RULE_VIOLATION
    if tour_type == 'family':
        if int(adults_count) < 1 or int(children_count) > int(adults_count) * 2:
            raise TourValidationError(
                'FAMILY_RULE_VIOLATION',
                'Tour gia đình cần ít nhất 1 người lớn và mỗi người lớn kèm tối đa 2 trẻ em.',
                field='participants',
            )

    # Step 6: PAX_OUT_OF_RANGE
    if tour_type in ('private', 'group', 'organized'):
        min_pax = int(getattr(tour, 'min_pax', TOUR_TYPE_RULES[tour_type]['min_pax']))
        max_pax = getattr(tour, 'max_pax', TOUR_TYPE_RULES[tour_type]['max_pax'])
        if total_pax < min_pax or (max_pax is not None and total_pax > int(max_pax)):
            raise TourValidationError(
                'PAX_OUT_OF_RANGE',
                f'Số khách ({total_pax}) nằm ngoài khoảng cho phép của loại tour {tour_type}.',
                field='pax',
            )

    # Step 7: CAPACITY_EXCEEDED
    if int(schedule.booked_count) + total_pax > int(schedule.max_capacity):
        raise TourValidationError(
            'CAPACITY_EXCEEDED',
            'Số lượng khách vượt quá số chỗ còn lại của chuyến.',
            field='pax',
        )

    # Step 8: HEALTH_DECLARATION_MISSING
    if not health_declared:
        if not participants or not all(p.get('health_confirmed') for p in participants):
            raise TourValidationError(
                'HEALTH_DECLARATION_MISSING',
                'Vui lòng hoàn tất xác nhận sức khỏe cho tất cả người tham gia (người lớn ký thay trẻ em).',
                field='health_declaration',
            )

    # Step 9: PRICE_CHANGED (HTTP 409)
    if expected_price is not None and current_price is not None:
        if Decimal(str(expected_price)) != Decimal(str(current_price)):
            raise TourValidationError(
                'PRICE_CHANGED',
                'Giá hiện hành đã thay đổi so với lúc bạn xem. Vui lòng kiểm tra lại giá mới.',
                field='expected_price',
                status_code=409,
            )
