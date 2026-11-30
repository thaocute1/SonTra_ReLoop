import datetime
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import patch

from django.test import SimpleTestCase
from django.utils import timezone

from apps.tours.services.pricing_engine import (
    DEFAULT_PRICING_CONFIG,
    PricingValidationError,
    calculate_ledger_split,
    calculate_tour_pricing,
    round_up_1000,
)
from apps.tours.services.tour_validation import (
    TourValidationError,
    generate_schedule_code,
    generate_tour_code,
    validate_booking_steps,
    validate_vendor_tour_creation,
)


def _mock_config(**overrides):
    cfg = dict(DEFAULT_PRICING_CONFIG)
    cfg.update(overrides)
    return cfg


class PricingAndValidationTests(SimpleTestCase):
    """Tests covering Section 1-11 constraints without requiring live DB writes."""

    @patch('apps.tours.services.pricing_engine.get_active_pricing_config', return_value=_mock_config())
    def test_seed_prices_and_private_rounding(self, _mock_cfg):
        # Group D: 10 khách -> 230k * 0.90 = 207k/khách
        tour_d = SimpleNamespace(tour_type='group', base_price=230000, floor_price=170000, vendor=None)
        res_d = calculate_tour_pricing(tour=tour_d, adults_count=10, children_count=0)
        self.assertEqual(int(res_d['price_vendor_net']), 2070000)

        # Group E: 16 khách -> 230k * 0.85 = 195.5k -> làm tròn 196k/khách
        tour_e = SimpleNamespace(tour_type='organized', base_price=230000, floor_price=170000, vendor=None)
        res_e = calculate_tour_pricing(tour=tour_e, adults_count=16, children_count=0)
        self.assertEqual(int(res_e['price_vendor_net']), 3128000)

        # Private B: làm tròn lên 1.000đ mỗi khách (ví dụ 930.000 / 2 = 465.000, hoặc 1.000.000 / 3 = 334.000)
        self.assertEqual(round_up_1000(Decimal('1000000') / Decimal('3')), Decimal('334000'))

        # Family C: 2 người lớn + 1 trẻ (6-9 tuổi 70%), giảm gói -5%
        tour_c = SimpleNamespace(tour_type='family', base_price=230000, floor_price=170000, vendor=None)
        res_c = calculate_tour_pricing(tour=tour_c, adults_count=2, children_count=1)
        # (230k*2 + 161k) * 0.95 = 621k * 0.95 = 589950 -> round = 589950
        self.assertEqual(res_c['pricing_snapshot']['discount_tier'], 'FM')

    def test_ledger_split_invariant(self):
        for net in (Decimal('207000'), Decimal('590000'), Decimal('333333'), Decimal('1960000')):
            split = calculate_ledger_split(
                price_vendor_net=net,
                platform_rate=Decimal('0.05'),
                conservation_rate=Decimal('0.10'),
            )
            total = split['platform_fee'] + split['conservation_fund'] + split['vendor_net_amount']
            self.assertEqual(total, net)

    @patch('apps.tours.services.pricing_engine.get_active_pricing_config', return_value=_mock_config())
    def test_platform_discount_exceeds_limit_rejected(self, _mock_cfg):
        tour = SimpleNamespace(tour_type='shared', base_price=200000, floor_price=170000, vendor=None)
        # 5% của 200.000 là 10.000 -> voucher 15.000 phải bị từ chối DISCOUNT_EXCEEDS_LIMIT
        bad_voucher = {'code': 'BIG-15K', 'discount_type': 'fixed', 'discount_amount': 15000}
        with self.assertRaises(PricingValidationError) as ctx:
            calculate_tour_pricing(tour=tour, adults_count=1, platform_voucher=bad_voucher)
        self.assertEqual(ctx.exception.code, 'DISCOUNT_EXCEEDS_LIMIT')

    @patch('apps.tours.services.pricing_engine.get_active_pricing_config', return_value=_mock_config())
    def test_flash_sale_floor_and_non_stackable_rules(self, _mock_cfg):
        tour_shared = SimpleNamespace(tour_type='shared', base_price=230000, floor_price=170000, vendor=None)
        # Dưới floor_price -> từ chối
        with self.assertRaises(PricingValidationError) as ctx:
            calculate_tour_pricing(tour=tour_shared, adults_count=1, flash_sale_unit_price=150000)
        self.assertEqual(ctx.exception.code, 'PRICE_BELOW_FLOOR')

        # Voucher sàn không stack với Flash Sale
        p_voucher = {'code': 'SR-NEW-10K', 'discount_type': 'fixed', 'discount_amount': 10000, 'stackable_with_flash': False}
        with self.assertRaises(PricingValidationError) as ctx2:
            calculate_tour_pricing(tour=tour_shared, adults_count=2, flash_sale_unit_price=180000, platform_voucher=p_voucher)
        self.assertEqual(ctx2.exception.code, 'VOUCHER_NOT_STACKABLE_WITH_FLASH')

    @patch('apps.tours.services.tour_validation.get_active_pricing_config', return_value=_mock_config())
    @patch('apps.tours.services.tour_validation.AllowedRoutes.objects')
    def test_vendor_tour_creation_rules_pass_and_reject(self, mock_routes, _mock_cfg):
        mock_route = SimpleNamespace(id=1, code='TS', restricted_geofences=[])
        mock_routes.filter.return_value.first.return_value = mock_route

        good_vendor = SimpleNamespace(status='approved', vendor_type='tour_operator', business_license_code='GP-01')
        valid_data = {
            'title': 'Dã ngoại Sơn Trà',
            'description': 'Khám phá thiên nhiên',
            'allowed_route_id': 1,
            'tour_type': 'shared',
            'min_pax': 6,
            'max_pax': 15,
            'min_age': 6,
            'difficulty_level': 'moderate',
            'base_price': 230000,
            'floor_price': 170000,
        }
        res = validate_vendor_tour_creation(good_vendor, valid_data)
        self.assertEqual(res['min_pax'], 6)

        # VENDOR_NOT_APPROVED
        bad_vendor = SimpleNamespace(status='pending_approval', vendor_type='tour_operator', business_license_code='GP-01')
        with self.assertRaises(TourValidationError) as ctx:
            validate_vendor_tour_creation(bad_vendor, valid_data)
        self.assertEqual(ctx.exception.code, 'VENDOR_NOT_APPROVED')

        # CONTENT_RESTRICTED
        bad_content = {**valid_data, 'description': 'Hoạt động cho thú ăn ban đêm'}
        with self.assertRaises(TourValidationError) as ctx2:
            validate_vendor_tour_creation(good_vendor, bad_content)
        self.assertEqual(ctx2.exception.code, 'CONTENT_RESTRICTED')

        # DIFFICULTY_NOT_ALLOWED cho family
        bad_family = {**valid_data, 'tour_type': 'family', 'min_pax': 2, 'max_pax': 6, 'difficulty_level': 'moderate'}
        with self.assertRaises(TourValidationError) as ctx3:
            validate_vendor_tour_creation(good_vendor, bad_family)
        self.assertEqual(ctx3.exception.code, 'DIFFICULTY_NOT_ALLOWED')

    @patch('apps.tours.services.tour_validation.get_active_pricing_config', return_value=_mock_config())
    def test_booking_9_steps_pass_and_reject(self, _mock_cfg):
        now = timezone.make_aware(datetime.datetime(2026, 6, 1, 8, 0))
        tour = SimpleNamespace(
            status='published',
            tour_type='family',
            cutoff_hours=24,
            min_age=6,
            min_pax=2,
            max_pax=6,
            allowed_route=None,
        )
        schedule = SimpleNamespace(
            status='open',
            departure_date=datetime.date(2026, 6, 5),
            start_time=datetime.time(8, 0),
            end_time=datetime.time(12, 0),
            booked_count=0,
            max_capacity=6,
        )
        # Pass case
        validate_booking_steps(
            schedule=schedule,
            tour=tour,
            adults_count=2,
            children_count=1,
            participants=[{'age': 30, 'health_confirmed': True}, {'age': 28, 'health_confirmed': True}, {'age': 7, 'health_confirmed': True}],
            health_declared=True,
            expected_price=590000,
            current_price=590000,
            now=now,
        )

        # FAMILY_RULE_VIOLATION (> 2 trẻ mỗi người lớn)
        with self.assertRaises(TourValidationError) as ctx:
            validate_booking_steps(
                schedule=schedule,
                tour=tour,
                adults_count=1,
                children_count=3,
                health_declared=True,
                now=now,
            )
        self.assertEqual(ctx.exception.code, 'FAMILY_RULE_VIOLATION')

        # PRICE_CHANGED -> 409
        with self.assertRaises(TourValidationError) as ctx409:
            validate_booking_steps(
                schedule=schedule,
                tour=tour,
                adults_count=2,
                children_count=1,
                health_declared=True,
                expected_price=590000,
                current_price=600000,
                now=now,
            )
        self.assertEqual(ctx409.exception.code, 'PRICE_CHANGED')
        self.assertEqual(ctx409.exception.status_code, 409)

    def test_code_conventions(self):
        t_code = generate_tour_code('shared', 'TS', 'S', 1)
        self.assertEqual(t_code, 'ST-SH-TS-S-001')
        s_code = generate_schedule_code(t_code, datetime.date(2026, 12, 15), datetime.time(7, 30))
        self.assertEqual(s_code, 'ST-SH-TS-S-001-20261215-0730')

    @patch('apps.tours.services.pricing_engine.get_active_pricing_config', return_value=_mock_config())
    def test_two_vouchers_combined_vendor_then_platform(self, _mock_cfg):
        # Tour 230.000 đ x 2 = 460.000 đ; vendor voucher -20.000 -> price_vendor_net = 440.000 đ
        # Platform voucher -10.000 (<= 5% * 440.000 = 22.000 đ) -> amount_due = 430.000 đ
        tour = SimpleNamespace(tour_type='shared', base_price=230000, floor_price=170000, vendor=None)
        v_voucher = {'code': 'VENDOR-20K', 'discount_type': 'fixed', 'discount_amount': 20000}
        p_voucher = {'code': 'SR-NEW-10K', 'discount_type': 'fixed', 'discount_amount': 10000}
        res = calculate_tour_pricing(
            tour=tour,
            adults_count=2,
            vendor_voucher=v_voucher,
            platform_voucher=p_voucher,
        )
        self.assertEqual(int(res['price_vendor_net']), 440000)
        self.assertEqual(int(res['platform_discount']), 10000)
        self.assertEqual(int(res['amount_due']), 430000)
        self.assertEqual(res['pricing_snapshot']['vouchers']['vendor_voucher_code'], 'VENDOR-20K')
        self.assertEqual(res['pricing_snapshot']['vouchers']['platform_voucher_code'], 'SR-NEW-10K')

    @patch('apps.orders.services.voucher_service.VoucherClaims.objects')
    @patch('apps.orders.services.voucher_service.OrderVendors.objects')
    def test_sr_new_10k_requires_phone_and_first_order(self, mock_ov, mock_claims):
        from apps.orders.services.voucher_service import _validate_single_voucher

        mock_claims.filter.return_value.exists.return_value = False
        mock_ov.filter.return_value.exists.return_value = False
        v = SimpleNamespace(
            code='SR-NEW-10K',
            is_active=True,
            deleted_at=None,
            effective_from=None,
            effective_to=None,
            applicable_tour_types=['shared', 'private', 'family', 'group'],
            applicable_tour_id=None,
            vendor_id=None,
            min_order_value=200000,
            funding_source='platform',
            stackable_with_flash=False,
        )
        uv = SimpleNamespace(voucher=v)
        tour = SimpleNamespace(id=1, tour_type='shared', vendor_id=1)

        # Chưa xác minh SĐT -> bị từ chối
        unverified_user = SimpleNamespace(phone='0901234567', phone_verified_at=None)
        with self.assertRaises(PricingValidationError) as ctx:
            _validate_single_voucher(
                uv,
                customer=unverified_user,
                tour_obj=tour,
                subtotal=230000,
                is_flash_sale=False,
                device_id='dev-1',
                now=timezone.now(),
            )
        self.assertEqual(ctx.exception.code, 'PHONE_NOT_VERIFIED')

        # Đã có đơn completed -> bị từ chối
        verified_user = SimpleNamespace(phone='0901234567', phone_verified_at=timezone.now())
        mock_ov.filter.return_value.exists.return_value = True
        with self.assertRaises(PricingValidationError) as ctx2:
            _validate_single_voucher(
                uv,
                customer=verified_user,
                tour_obj=tour,
                subtotal=230000,
                is_flash_sale=False,
                device_id='dev-1',
                now=timezone.now(),
            )
        self.assertEqual(ctx2.exception.code, 'VOUCHER_FIRST_ORDER_ONLY')
