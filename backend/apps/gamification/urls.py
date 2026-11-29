from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views.reward_views import (
    RewardListView,
    RedeemRewardView,
    ConservationDonateView,
    MyVouchersView,
    PointsLedgerView,
    UserEcoStatsView,
    ESGMetricsAdminView
)
from .views.certificate_views import (
    MyBadgesView,
    MyCertificatesView,
    VerifyCertificateView,
)
from .views.admin_voucher_views import (
    AdminVoucherListCreateView,
    AdminVoucherDetailView,
    AdminRunWinbackCampaignView,
)

app_name = 'gamification'
router = DefaultRouter()

urlpatterns = [
    path('rewards/', RewardListView.as_view(), name='reward-list'),
    path('rewards/redeem/', RedeemRewardView.as_view(), name='reward-redeem'),
    path('rewards/donate/', ConservationDonateView.as_view(), name='reward-donate'),
    path('my-vouchers/', MyVouchersView.as_view(), name='my-vouchers'),
    path('my-badges/', MyBadgesView.as_view(), name='my-badges'),
    path('my-certificates/', MyCertificatesView.as_view(), name='my-certificates'),
    path('certificates/verify/<str:code>/', VerifyCertificateView.as_view(), name='verify-certificate'),
    path('points-ledger/', PointsLedgerView.as_view(), name='points-ledger'),
    path('stats/', UserEcoStatsView.as_view(), name='user-stats'),

    # AD-07: ESG Dashboard Admin Metrics & Admin Voucher Campaigns
    path('admin/esg-metrics/', ESGMetricsAdminView.as_view(), name='admin-esg-metrics'),
    path('admin/vouchers/', AdminVoucherListCreateView.as_view(), name='admin-voucher-list-create'),
    path('admin/vouchers/<int:pk>/', AdminVoucherDetailView.as_view(), name='admin-voucher-detail'),
    path('admin/vouchers/run-winback/', AdminRunWinbackCampaignView.as_view(), name='admin-voucher-winback'),

    path('', include(router.urls)),
]
