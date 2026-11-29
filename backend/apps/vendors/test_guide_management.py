from unittest.mock import Mock, patch
from types import SimpleNamespace

from django.test import SimpleTestCase
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.test import APIRequestFactory, force_authenticate

from .services.guide_service import VendorGuideService
from .views.vendor_views import VendorGuideDetailView


class GuideManagementTests(SimpleTestCase):
    def test_detail_is_scoped_to_vendor(self):
        with patch.object(VendorGuideService, 'list_guides') as guides:
            guides.return_value.filter.return_value.first.return_value = None
            with self.assertRaises(NotFound):
                VendorGuideService.get_guide(10, 20)
            guides.assert_called_once_with(10)
            guides.return_value.filter.assert_called_once_with(id=20)

    def test_deleted_guides_are_excluded(self):
        with patch('apps.vendors.services.guide_service.Guides') as guides:
            VendorGuideService.list_guides(10)
            self.assertTrue(guides.objects.filter.call_args.kwargs['user__deleted_at__isnull'])

    def test_customer_cannot_delete_guide(self):
        request = APIRequestFactory().delete('/guides/1/')
        force_authenticate(request, user=SimpleNamespace(id=10, role='customer', is_authenticated=True))
        with patch.object(VendorGuideService, 'delete_guide') as delete:
            response = VendorGuideDetailView.as_view()(request, guide_id=1)
            self.assertEqual(response.status_code, 403)
            delete.assert_not_called()

    def test_assigned_guide_cannot_be_deleted(self):
        guide = Mock()
        module = 'apps.vendors.services.guide_service.'
        with patch(module + 'transaction.atomic'), patch.object(VendorGuideService, 'list_guides') as guides, patch(module + 'TourSchedules') as schedules:
            guides.return_value.select_for_update.return_value.filter.return_value.first.return_value = guide
            schedules.objects.filter.return_value.filter.return_value.exists.return_value = True
            with self.assertRaises(ValidationError):
                VendorGuideService.delete_guide(10, 20)
            guide.user.save.assert_not_called()

    def test_delete_keeps_historical_guide_and_marks_user_deleted(self):
        guide = Mock()
        module = 'apps.vendors.services.guide_service.'
        with patch(module + 'transaction.atomic'), patch.object(VendorGuideService, 'list_guides') as guides, patch(module + 'TourSchedules') as schedules:
            guides.return_value.select_for_update.return_value.filter.return_value.first.return_value = guide
            schedules.objects.filter.return_value.filter.return_value.exists.return_value = False
            VendorGuideService.delete_guide(10, 20)
            self.assertIsNotNone(guide.user.deleted_at)
            guide.user.save.assert_called_once()
            guide.delete.assert_not_called()
