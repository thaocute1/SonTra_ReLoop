from contextlib import ExitStack, contextmanager
from datetime import timedelta
from types import SimpleNamespace
from unittest.mock import Mock, patch

from django.db.models.expressions import CombinedExpression
from django.test import SimpleTestCase
from django.utils import timezone

from .services.certificate_service import CertificateService
from .services.voucher_campaign_service import VoucherCampaignService


class CertificateServiceTests(SimpleTestCase):
    def test_issue_for_attempt_creates_certificate_idempotently(self):
        user = SimpleNamespace(id=5, name='Minh', email='minh@example.com')
        attempt = SimpleNamespace(id=42, status='completed', customer=user)
        module = 'apps.gamification.services.certificate_service.'

        with patch(module + 'Certificates') as certs_mock:
            certs_mock.objects.filter.return_value.first.return_value = None
            certs_mock.objects.filter.return_value.exists.return_value = False
            created_obj = SimpleNamespace(certificate_code='SRL-2026-000042')
            certs_mock.objects.create.return_value = created_obj

            result = CertificateService.issue_for_attempt(attempt, user)

        self.assertEqual(result.certificate_code, 'SRL-2026-000042')
        certs_mock.objects.create.assert_called_once()
        kwargs = certs_mock.objects.create.call_args.kwargs
        self.assertEqual(kwargs['customer'], user)
        self.assertEqual(kwargs['challenge_attempt'], attempt)
        self.assertTrue(kwargs['certificate_code'].startswith('SRL-'))
        self.assertEqual(kwargs['qr_code_url'], f"/verify/{kwargs['certificate_code']}")

    def test_issue_for_attempt_skips_incomplete_attempt(self):
        attempt = SimpleNamespace(id=99, status='pending_review', customer=None)
        result = CertificateService.issue_for_attempt(attempt)
        self.assertIsNone(result)


class VoucherCampaignServiceTests(SimpleTestCase):
    def test_issue_welcome_vouchers_enforces_limit_and_creates_notification(self):
        now = timezone.now()
        user = SimpleNamespace(id=11, name='Lan', email='lan@example.com')
        campaign = SimpleNamespace(
            id=3,
            pk=3,
            code='WELCOME15',
            title='Chào bạn mới -15%',
            quantity_total=100,
            quantity_redeemed=0,
            per_user_limit=1,
            effective_from=now - timedelta(days=1),
            effective_to=now + timedelta(days=30),
        )
        module = 'apps.gamification.services.voucher_campaign_service.'

        @contextmanager
        def noop_atomic():
            yield

        with ExitStack() as stack:
            vouchers = stack.enter_context(patch(module + 'Vouchers'))
            user_vouchers = stack.enter_context(patch(module + 'UserVouchers'))
            notifications = stack.enter_context(patch(module + 'Notifications'))
            tx = stack.enter_context(patch(module + 'transaction'))

            tx.atomic.side_effect = noop_atomic
            vouchers.objects.filter.return_value.order_by.return_value = [campaign]
            vouchers.objects.select_for_update.return_value.get.return_value = campaign
            user_vouchers.objects.filter.return_value.count.return_value = 0
            issued_uv = SimpleNamespace(id=88, user=user, voucher=campaign, status='unused')
            user_vouchers.objects.create.return_value = issued_uv

            issued = VoucherCampaignService.issue_welcome_vouchers(user)

        self.assertEqual(len(issued), 1)
        user_vouchers.objects.create.assert_called_once_with(
            user=user,
            voucher=campaign,
            status='unused',
        )
        update_kwargs = vouchers.objects.filter.return_value.update.call_args.kwargs
        self.assertIsInstance(update_kwargs['quantity_redeemed'], CombinedExpression)
        notifications.objects.create.assert_called_once()
