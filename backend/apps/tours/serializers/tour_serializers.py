from rest_framework import serializers
from ..models.tour_models import Tours, Routes, Checkpoints, TourSchedules
from apps.vendors.models.vendor_models import Vendors, Guides


class CheckpointSerializer(serializers.ModelSerializer):
    class Meta:
        model = Checkpoints
        fields = [
            'id', 'name', 'description', 'latitude', 'longitude',
            'radius_tolerance_m', 'order_index', 'is_mandatory', 'status'
        ]


class RouteSerializer(serializers.ModelSerializer):
    checkpoints = CheckpointSerializer(many=True, read_only=True)

    class Meta:
        model = Routes
        fields = [
            'id', 'start_latitude', 'start_longitude',
            'end_latitude', 'end_longitude', 'total_distance_km',
            'elevation_gain_m', 'checkpoints'
        ]


class TourScheduleSerializer(serializers.ModelSerializer):
    remaining_slots = serializers.ReadOnlyField()
    guide_name = serializers.SerializerMethodField()
    guide_phone = serializers.SerializerMethodField()
    formatted_date = serializers.SerializerMethodField()

    class Meta:
        model = TourSchedules
        fields = [
            'id', 'tour_id', 'departure_date', 'formatted_date',
            'start_time', 'end_time', 'max_capacity', 'booked_count',
            'remaining_slots', 'price', 'status', 'special_notes',
            'guide_name', 'guide_phone'
        ]

    def get_guide_name(self, obj):
        if getattr(obj, 'guide', None) and getattr(obj.guide, 'user', None):
            return obj.guide.user.name or obj.guide.user.email
        return 'Hướng Dẫn Viên Sơn Trà'

    def get_guide_phone(self, obj):
        if getattr(obj, 'guide', None) and getattr(obj.guide, 'user', None):
            return obj.guide.user.phone or ''
        return ''

    def get_formatted_date(self, obj):
        if obj.departure_date:
            return obj.departure_date.strftime('%d/%m/%Y')
        return ''


class TourListSerializer(serializers.ModelSerializer):
    price_formatted = serializers.SerializerMethodField()
    vendor_name = serializers.SerializerMethodField()
    tour_type_label = serializers.SerializerMethodField()
    next_departure = serializers.SerializerMethodField()
    available_slots = serializers.SerializerMethodField()

    class Meta:
        model = Tours
        fields = [
            'id', 'title', 'slug', 'price', 'price_formatted',
            'cover_image_url', 'images', 'tour_type', 'tour_type_label',
            'difficulty_level', 'duration_hours', 'avg_rating', 'total_reviews',
            'status', 'vendor_id', 'vendor_name',
            'next_departure', 'available_slots'
        ]

    def get_tour_type_label(self, obj):
        labels = {
            'individual': 'Cá nhân',
            'family': 'Gia đình',
            'corporate': 'Doanh nghiệp',
        }
        return labels.get(getattr(obj, 'tour_type', 'individual'), 'Cá nhân')

    def get_price_formatted(self, obj):
        return f"{int(obj.price):,} đ".replace(',', '.')

    def get_vendor_name(self, obj):
        if getattr(obj, 'vendor', None):
            return obj.vendor.brand_name
        return 'Sơn Trà Trekking'

    def get_next_departure(self, obj):
        return getattr(obj, '_next_departure', None)

    def get_available_slots(self, obj):
        return getattr(obj, '_available_slots', None)


class TourDetailSerializer(serializers.ModelSerializer):
    price_formatted = serializers.SerializerMethodField()
    vendor_name = serializers.SerializerMethodField()
    vendor_logo = serializers.SerializerMethodField()
    tour_type_label = serializers.SerializerMethodField()
    route = serializers.SerializerMethodField()
    checkpoints = serializers.SerializerMethodField()
    schedules = TourScheduleSerializer(many=True, read_only=True)
    esg_fund_percent = serializers.SerializerMethodField()

    class Meta:
        model = Tours
        fields = [
            'id', 'title', 'slug', 'description', 'price', 'price_formatted',
            'cover_image_url', 'images', 'max_capacity', 'tour_type', 'tour_type_label',
            'difficulty_level', 'duration_hours', 'cancellation_policy', 'avg_rating',
            'total_reviews', 'status', 'vendor_id', 'vendor_name', 'vendor_logo',
            'route', 'checkpoints', 'schedules', 'esg_fund_percent'
        ]

    def get_tour_type_label(self, obj):
        labels = {
            'individual': 'Cá nhân',
            'family': 'Gia đình',
            'corporate': 'Doanh nghiệp',
        }
        return labels.get(getattr(obj, 'tour_type', 'individual'), 'Cá nhân')

    def get_price_formatted(self, obj):
        return f"{int(obj.price):,} đ".replace(',', '.')

    def get_vendor_name(self, obj):
        if getattr(obj, 'vendor', None):
            return obj.vendor.brand_name
        return 'Sơn Trà Trekking'

    def get_vendor_logo(self, obj):
        if getattr(obj, 'vendor', None):
            return obj.vendor.logo_url
        return ''

    def get_route(self, obj):
        if hasattr(obj, 'routes'):
            r = obj.routes
            return {
                'start_latitude': str(r.start_latitude),
                'start_longitude': str(r.start_longitude),
                'end_latitude': str(r.end_latitude),
                'end_longitude': str(r.end_longitude),
                'total_distance_km': float(r.total_distance_km),
                'elevation_gain_m': r.elevation_gain_m
            }
        return None

    def get_checkpoints(self, obj):
        if hasattr(obj, 'routes'):
            cps = Checkpoints.objects.filter(route=obj.routes).order_by('order_index')
            return CheckpointSerializer(cps, many=True).data
        return []

    def get_esg_fund_percent(self, obj):
        return 10  # 10% tự động trích nộp Quỹ Bảo Tồn Bán Đảo Sơn Trà


class TourCreateSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=255)
    description = serializers.CharField(required=False, allow_blank=True)
    cover_image_url = serializers.CharField(required=False, allow_blank=True)
    images = serializers.ListField(child=serializers.CharField(), required=False, default=list)
    price = serializers.DecimalField(max_digits=12, decimal_places=2, required=False)
    base_price = serializers.DecimalField(max_digits=12, decimal_places=2, required=False)
    trip_price = serializers.DecimalField(max_digits=12, decimal_places=2, required=False, allow_null=True)
    floor_price = serializers.DecimalField(max_digits=12, decimal_places=2, required=False, default=170000)
    max_capacity = serializers.IntegerField(default=15)
    min_pax = serializers.IntegerField(required=False)
    max_pax = serializers.IntegerField(required=False)
    min_age = serializers.IntegerField(required=False, default=6)
    guide_ratio = serializers.IntegerField(required=False, default=15)
    cutoff_hours = serializers.IntegerField(required=False)
    allowed_route_id = serializers.IntegerField(required=False, allow_null=True)
    route_code = serializers.CharField(max_length=20, required=False, allow_blank=True)
    session_code = serializers.CharField(max_length=10, required=False, default='S')
    has_guide = serializers.BooleanField(required=False, default=True)
    tour_type = serializers.ChoiceField(
        choices=['shared', 'private', 'family', 'group', 'organized', 'individual', 'corporate'],
        default='shared',
        required=False,
    )
    difficulty_level = serializers.ChoiceField(choices=['easy', 'moderate', 'challenging', 'expert'], default='moderate')
    duration_hours = serializers.DecimalField(max_digits=4, decimal_places=2, default=4.0)

    # Lộ trình & Checkpoints
    total_distance_km = serializers.DecimalField(max_digits=5, decimal_places=2, default=4.0)
    elevation_gain_m = serializers.IntegerField(required=False, default=200)
    start_point = serializers.CharField(required=False, allow_blank=True)
    end_point = serializers.CharField(required=False, allow_blank=True)
    checkpoints = serializers.ListField(child=serializers.DictField(), required=False, default=list)
    coordinates = serializers.ListField(required=False, default=list)
    vendor_id = serializers.IntegerField(required=False, allow_null=True)

    # Lịch khởi hành ban đầu
    initial_schedule = serializers.DictField(required=False, default=dict)


class TourScheduleCreateSerializer(serializers.Serializer):
    departure_date = serializers.DateField(input_formats=['%Y-%m-%d', '%d/%m/%Y', '%d-%m-%Y', 'iso-8601'])
    time_slot = serializers.CharField(required=False, allow_blank=True)
    start_time = serializers.TimeField(required=False, default='06:00:00')
    end_time = serializers.TimeField(required=False, default='10:30:00')
    max_capacity = serializers.IntegerField(default=15)
    price = serializers.DecimalField(max_digits=12, decimal_places=2, required=False)
    guide_id = serializers.IntegerField(required=False, allow_null=True)
    special_notes = serializers.CharField(required=False, allow_blank=True)
    campaign_item_id = serializers.IntegerField(required=False, allow_null=True)


class TourBookingScheduleItemSerializer(serializers.Serializer):
    schedule_id = serializers.IntegerField(min_value=1)
    adults_count = serializers.IntegerField(min_value=1, default=1)
    children_count = serializers.IntegerField(min_value=0, default=0)


class TourBookingRequestSerializer(serializers.Serializer):
    tour_id = serializers.IntegerField(required=True)
    schedule_id = serializers.IntegerField(required=False, allow_null=True)
    schedule_ids = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        required=False,
        allow_empty=False,
    )
    schedule_items = serializers.ListField(
        child=TourBookingScheduleItemSerializer(),
        required=False,
        allow_empty=False,
    )
    adults_count = serializers.IntegerField(min_value=1, default=1)
    children_count = serializers.IntegerField(min_value=0, default=0)
    customer_name = serializers.CharField(max_length=255)
    customer_phone = serializers.CharField(max_length=50)
    customer_email = serializers.EmailField(required=False, allow_blank=True)
    pickup_location = serializers.CharField(max_length=255, default='Trung tâm Đà Nẵng')
    payment_method = serializers.ChoiceField(
        choices=['payos', 'paypal', 'vnpay'],
        default='payos'
    )
    special_notes = serializers.CharField(required=False, allow_blank=True)
    campaign_item_id = serializers.IntegerField(required=False, allow_null=True)
    expected_total_price = serializers.DecimalField(max_digits=12, decimal_places=2, required=False, allow_null=True)
    expected_unit_price = serializers.DecimalField(max_digits=12, decimal_places=2, required=False, allow_null=True)
    voucher_code = serializers.CharField(max_length=100, required=False, allow_blank=True, allow_null=True)
    platform_voucher_code = serializers.CharField(max_length=100, required=False, allow_blank=True, allow_null=True)
    vendor_voucher_code = serializers.CharField(max_length=100, required=False, allow_blank=True, allow_null=True)
    device_id = serializers.CharField(max_length=255, required=False, allow_blank=True, allow_null=True)
    health_declared = serializers.BooleanField(required=False, default=False)
    pay_deposit = serializers.BooleanField(required=False, default=False)
    deposit_percent = serializers.DecimalField(max_digits=5, decimal_places=2, required=False, allow_null=True)
    use_points_discount = serializers.BooleanField(required=False, default=False)
    participants = serializers.ListField(
        child=serializers.DictField(), required=False, allow_empty=False,
    )

    def validate_customer_phone(self, value):
        normalized = ''.join(character for character in value if character.isdigit() or character == '+')
        digit_count = sum(character.isdigit() for character in normalized)
        if digit_count < 9 or digit_count > 15:
            raise serializers.ValidationError('Số điện thoại phải có từ 9 đến 15 chữ số.')
        return value.strip()

    def validate(self, attrs):
        raw_schedule_items = attrs.get('schedule_items')
        raw_schedule_ids = attrs.get('schedule_ids')
        single_schedule_id = attrs.get('schedule_id')

        if raw_schedule_items:
            seen_ids = set()
            schedule_ids = []
            for item in raw_schedule_items:
                sid = int(item['schedule_id'])
                if sid in seen_ids:
                    raise serializers.ValidationError({
                        'schedule_items': 'Không thể chọn trùng lặp cùng một chuyến khởi hành.'
                    })
                seen_ids.add(sid)
                schedule_ids.append(sid)
            attrs['schedule_ids'] = schedule_ids
            attrs['schedule_id'] = schedule_ids[0]
            total_guests_all = sum(
                int(item['adults_count']) + int(item.get('children_count', 0))
                for item in raw_schedule_items
            )
            expected_per_schedule = total_guests_all
        else:
            if raw_schedule_ids:
                schedule_ids = list(dict.fromkeys(int(sid) for sid in raw_schedule_ids))
            elif single_schedule_id is not None:
                schedule_ids = [int(single_schedule_id)]
            else:
                raise serializers.ValidationError({
                    'schedule_id': 'Vui lòng chọn ít nhất một chuyến khởi hành.'
                })
            attrs['schedule_ids'] = schedule_ids
            attrs['schedule_id'] = schedule_ids[0]
            expected_per_schedule = attrs.get('adults_count', 1) + attrs.get('children_count', 0)
            total_guests_all = expected_per_schedule * len(schedule_ids)

        participants = attrs.get('participants')
        if participants is not None:
            if len(participants) not in (expected_per_schedule, total_guests_all):
                raise serializers.ValidationError({
                    'participants': f'Cần cung cấp đúng {total_guests_all} người tham gia hoặc bỏ trường này.'
                })
            allowed = {
                'full_name', 'phone', 'emergency_contact_name',
                'emergency_contact_phone', 'special_notes',
            }
            for index, participant in enumerate(participants):
                unknown = set(participant) - allowed
                if unknown:
                    raise serializers.ValidationError({
                        'participants': f'Thông tin người tham gia thứ {index + 1} có trường không hợp lệ.'
                    })
        return attrs

