from django.core.management.base import BaseCommand

from apps.gamification.services.voucher_campaign_service import VoucherCampaignService


class Command(BaseCommand):
    help = 'Issues winback retention vouchers to customers inactive for N days.'

    def add_arguments(self, parser):
        parser.add_argument('--days', type=int, default=60, help='Inactive threshold in days (default: 60)')

    def handle(self, *args, **options):
        days = options['days']
        result = VoucherCampaignService.run_winback_campaign(inactive_days=days)
        self.stdout.write(
            self.style.SUCCESS(
                f"Winback campaign ({days}d): targeted={result['targeted_users']}, issued={result['issued_count']}"
            )
        )
