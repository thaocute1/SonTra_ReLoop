from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIRequestFactory, force_authenticate

from apps.accounts.models import Users
from apps.orders.models import Orders, OrderVendors, OrderItems
from apps.vendors.models import Vendors, Guides
from apps.gamification.models.gamification_models import Reviews
from .models import Tours, TourSchedules
from .views.tour_views import TourReviewsView
from .services.review_helpers import parse_review_payload


class MobileGuideReviewTests(TestCase):
    def setUp(self):
        owner = Users.objects.create(name='Vendor', role='vendor_admin')
        vendor = Vendors.objects.create(user=owner, brand_name='Green Tours')
        self.customer = Users.objects.create(name='Customer', role='customer')
        guide_user = Users.objects.create(name='Guide', role='guide')
        self.guide = Guides.objects.create(user=guide_user, vendor=vendor)
        self.tour = Tours.objects.create(vendor=vendor, title='Trekking', slug='mobile-guide-review', price=50000, duration_hours=3)
        date = timezone.localdate()
        schedule = TourSchedules.objects.create(tour=self.tour, departure_date=date, guide=self.guide)
        order = Orders.objects.create(customer=self.customer, order_code='MOBILE-REVIEW', grand_total=50000, payment_status='paid')
        self.booking = OrderVendors.objects.create(order=order, vendor=vendor, guide=self.guide,
            subtotal=50000, status='completed', scheduled_date=date)
        OrderItems.objects.create(order_vendor=self.booking, item_type='tour', tour=self.tour,
            tour_schedule=schedule, unit_price=50000, price_at_sale_time=50000)

    def submit(self, customer, **extra):
        request = APIRequestFactory().post('/', {
            'order_vendor_id': self.booking.id, 'tour_rating': 4, 'guide_rating': 5,
            'comment': 'Helpful guide and a pleasant trip.', **extra,
        }, format='json')
        force_authenticate(request, user=customer)
        return TourReviewsView.as_view()(request, pk=self.tour.id)

    def test_guide_is_resolved_from_booking_and_rating_is_stored(self):
        response = self.submit(self.customer, guide_id=999999)
        self.assertEqual(response.status_code, 201, response.data)
        review = Reviews.objects.get(order_vendor=self.booking)
        self.assertEqual(review.guide_id, self.guide.id)
        self.assertEqual(parse_review_payload(review.images)[3]['guide_rating'], 5)
        self.guide.refresh_from_db()
        self.assertEqual(float(self.guide.avg_rating), 5.0)
        self.assertEqual(self.submit(self.customer).status_code, 400)

    def test_another_customer_cannot_review_the_booking(self):
        outsider = Users.objects.create(name='Other', role='customer')
        self.assertEqual(self.submit(outsider).status_code, 400)
        self.assertFalse(Reviews.objects.exists())

    def test_chat_groups_only_include_assigned_paid_departures(self):
        from .views.schedule_chat_views import ScheduleChatListView
        from .models.schedule_chat import ScheduleChatMessage
        schedule = TourSchedules.objects.get(tour=self.tour)
        from datetime import timedelta
        schedule.departure_date = timezone.localdate() + timedelta(days=1)
        schedule.save(update_fields=['departure_date'])
        ScheduleChatMessage.objects.create(schedule_id=schedule.id, sender_id=self.customer.id, content='Hello guide')
        def groups(user):
            request = APIRequestFactory().get('/')
            force_authenticate(request, user=user)
            return ScheduleChatListView.as_view()(request).data['data']
        room, = groups(self.guide.user)
        self.assertEqual(room['schedule_id'], schedule.id)
        self.assertEqual(room['last_message'], 'Hello guide')
        from .services.guide_trip_service import GuideTripService
        schedule.departure_date = timezone.localdate() - timedelta(days=1)
        schedule.save(update_fields=['departure_date'])
        self.assertEqual(groups(self.guide.user), [])
        self.assertFalse(GuideTripService.assigned_schedules(self.guide.user_id).exists())
        schedule.status = 'in_progress'
        schedule.save(update_fields=['status'])
        self.assertEqual(len(groups(self.guide.user)), 1)
        self.assertTrue(GuideTripService.assigned_schedules(self.guide.user_id).exists())
        schedule.status = 'completed'
        schedule.save(update_fields=['status'])
        self.assertEqual(groups(self.guide.user), [])
        schedule.status = 'open'
        schedule.departure_date = timezone.localdate() + timedelta(days=1)
        schedule.save(update_fields=['status', 'departure_date'])
        outsider = Users.objects.create(name='Unassigned guide', role='guide')
        self.assertEqual(groups(outsider), [])
        self.booking.refund_status = 'refunded'
        self.booking.save(update_fields=['refund_status'])
        self.assertEqual(groups(self.guide.user), [])
