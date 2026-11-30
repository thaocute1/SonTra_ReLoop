from datetime import timedelta
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIRequestFactory

from apps.accounts.models import Users
from apps.vendors.models import Vendors
from .models import Tours, TourSchedules
from .services.tour_service import TourService
from .views.tour_views import PublicTourDetailView


class TourExpiryTests(TestCase):
    def setUp(self):
        owner = Users.objects.create(name='Owner', role='vendor_admin')
        self.vendor = Vendors.objects.create(user=owner, brand_name='Vendor')
        self.tour = Tours.objects.create(vendor=self.vendor, title='Expired tour',
            slug='expired-tour', price=50000, duration_hours=3, status='published')
        TourSchedules.objects.create(tour=self.tour,
            departure_date=timezone.localdate() - timedelta(days=1))

    def test_expired_tour_hidden_publicly_but_retained_for_vendor(self):
        self.assertEqual(TourService.get_published_tours(), [])
        self.assertEqual(TourService.get_tours_by_health_filter(), [])
        self.assertIsNone(TourService.get_published_tour_by_slug(self.tour.slug))
        request = APIRequestFactory().get('/')
        self.assertEqual(PublicTourDetailView.as_view()(request, pk=self.tour.id).status_code, 404)
        vendor_tour, = TourService.get_vendor_tours(self.vendor.id)
        self.assertTrue(vendor_tour['is_expired'])
        self.assertEqual(vendor_tour['availability_label'], 'Hết hạn')
        self.tour.refresh_from_db()
        self.assertEqual(self.tour.status, 'published')

    def test_new_departure_restores_visibility_but_cancelled_one_does_not(self):
        schedule = TourSchedules.objects.create(tour=self.tour,
            departure_date=timezone.localdate() + timedelta(days=1), status='cancelled')
        self.assertEqual(TourService.get_published_tours(), [])
        schedule.status = 'open'
        schedule.save(update_fields=['status'])
        tour, = TourService.get_published_tours()
        self.assertFalse(tour['is_expired'])
        self.assertIsNotNone(TourService.get_published_tour_by_slug(self.tour.slug))

    def test_full_future_departure_is_not_expired(self):
        TourSchedules.objects.create(tour=self.tour,
            departure_date=timezone.localdate() + timedelta(days=1), status='full')
        tour, = TourService.get_published_tours()
        self.assertFalse(tour['is_expired'])

    def test_exact_departure_time_is_already_expired(self):
        from unittest.mock import patch
        now = timezone.localtime().replace(microsecond=0)
        TourSchedules.objects.create(tour=self.tour,
            departure_date=now.date(), start_time=now.time())
        with patch('apps.tours.services.tour_service.timezone.localtime', return_value=now):
            self.assertEqual(TourService.get_published_tours(), [])

    def test_expired_tour_hidden_from_public_flash_sale_only(self):
        from apps.flash_sales.models import Campaigns, CampaignSessions, CampaignItems
        from apps.flash_sales.services.flash_sale_service import FlashSaleService
        from apps.flash_sales.serializers.flash_sale_serializers import CampaignSessionDetailSerializer
        now = timezone.now()
        campaign = Campaigns.objects.create(title='Sale', registration_deadline=now, status='active')
        session = CampaignSessions.objects.create(campaign=campaign, session_name='Live',
            start_time=now - timedelta(hours=1), end_time=now + timedelta(hours=1), status='active')
        CampaignItems.objects.create(session=session, vendor=self.vendor, tour=self.tour,
            promo_price=40000, status='approved')
        self.assertEqual(FlashSaleService.get_active_session()['session']['items'], [])
        self.assertEqual(FlashSaleService.get_public_sessions()[0]['items'], [])
        self.assertEqual(len(CampaignSessionDetailSerializer(session).data['items']), 1)
