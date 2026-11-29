from django.urls import path
from .views.vendor_views import (
    VendorRegisterView,
    VendorApplicationsView,
    VendorApplicationStatsView,
    VendorApplicationDetailView,
    VendorApplicationReviewView,
    VendorCompanyProfileView,
    VendorGuidesView,
    VendorGuideDetailView,
    GuideTeamView,
    VendorDashboardView,
    VendorBookingsListView,
    VendorBookingCreateView,
    VendorBookingStatusUpdateView,
    VendorInboxTripsView,
    VendorTripChatMessagesView,
    VendorReviewsListView,
    VendorReviewReplyView,
)
from apps.tours.views.tour_views import (
    VendorTourListView,
    VendorTourDetailView,
    VendorTourImageUploadView,
    VendorTourScheduleCreateView,
    TourRouteMapView
)

app_name = 'vendors'

urlpatterns = [
    # 1. Đăng ký đối tác mới từ Cổng Đối tác
    path('register/', VendorRegisterView.as_view(), name='vendor-register'),

    # 2. Danh sách hồ sơ đối tác & Thống kê cho Admin BQL
    path('applications/', VendorApplicationsView.as_view(), name='vendor-applications-list'),
    path('applications/stats/', VendorApplicationStatsView.as_view(), name='vendor-applications-stats'),

    # 3. Chi tiết và Thẩm định phê duyệt hồ sơ đối tác
    path('applications/<int:pk>/', VendorApplicationDetailView.as_view(), name='vendor-application-detail'),
    path('applications/<int:pk>/review/', VendorApplicationReviewView.as_view(), name='vendor-application-review'),

    # 4. Thống kê và thông tin tổng quan Vendor Dashboard
    path('dashboard/', VendorDashboardView.as_view(), name='vendor-dashboard'),
    path('profile/', VendorCompanyProfileView.as_view(), name='vendor-company-profile'),
    path('guides/', VendorGuidesView.as_view(), name='vendor-guides'),
    path('guides/<int:guide_id>/', VendorGuideDetailView.as_view(), name='vendor-guide-detail'),
    path('guide/team/', GuideTeamView.as_view(), name='guide-team'),

    # 5. Lịch và Đơn đặt tour của Vendor
    path('bookings/', VendorBookingsListView.as_view(), name='vendor-bookings-list'),
    path('bookings/create/', VendorBookingCreateView.as_view(), name='vendor-booking-create'),
    path('bookings/<str:booking_id>/status/', VendorBookingStatusUpdateView.as_view(), name='vendor-booking-status-update'),

    # 6. Quản lý tour & Lịch khởi hành của Vendor
    path('tours/', VendorTourListView.as_view(), name='vendor-tours-list-create'),
    path('tours/upload-image/', VendorTourImageUploadView.as_view(), name='vendor-tour-upload-image'),
    path('tours/<int:pk>/', VendorTourDetailView.as_view(), name='vendor-tours-detail'),
    path('tours/<int:pk>/schedules/', VendorTourScheduleCreateView.as_view(), name='vendor-tour-schedule-create'),
    path('tours/<int:pk>/route-map/', TourRouteMapView.as_view(), name='vendor-tour-route-map'),

    # 7. Hộp thư & Phòng chat điều phối chuyến đi thực địa (Group Box Chat 3 Bên)
    path('inbox/trips/', VendorInboxTripsView.as_view(), name='vendor-inbox-trips'),
    path('inbox/messages/', VendorTripChatMessagesView.as_view(), name='vendor-inbox-messages'),

    # 8. Quản lý và phản hồi đánh giá khách hàng (SRS VT-06)
    path('reviews/', VendorReviewsListView.as_view(), name='vendor-reviews-list'),
    path('reviews/<int:review_id>/reply/', VendorReviewReplyView.as_view(), name='vendor-review-reply'),
]
