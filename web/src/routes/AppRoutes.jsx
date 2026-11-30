import React, { lazy, Suspense, useEffect } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { LandingPage } from '../features/trekking/pages/LandingPage'
import PublicToursPage from '../features/trekking/pages/PublicToursPage'
import PublicTourDetailPage from '../features/trekking/pages/PublicTourDetailPage'
import NotFoundPage from '../features/trekking/pages/NotFoundPage'
import PartnerLandingPage from '../pages/partner/PartnerLandingPage'
import { trackPageView } from '../utils/analytics'

const AuthPortalPage = lazy(() => import('../features/auth/pages/AuthPortalPage'))
const ForgotPasswordPage = lazy(() => import('../features/auth/pages/ForgotPasswordPage'))
const PayPalReturnPage = lazy(() => import('../pages/payments/PayPalReturnPage'))
const VNPayReturnPage = lazy(() => import('../pages/payments/VNPayReturnPage'))
const DashboardPage = lazy(() => import('../features/dashboard/pages/DashboardFigmaPage'))
const TrekkingPage = lazy(() => import('../features/dashboard/pages/TrekkingFigmaPage'))
const FlashSalePage = lazy(() => import('../features/dashboard/pages/FlashSaleFigmaPage'))
const MissionsPage = lazy(() => import('../features/dashboard/pages/MissionsFigmaPage'))
const MarketplacePage = lazy(() => import('../features/dashboard/pages/MarketplaceFigmaPage'))
const CommunityPage = lazy(() => import('../features/dashboard/pages/CommunityFigmaPage'))
const ProfilePage = lazy(() => import('../features/dashboard/pages/ProfileFigmaPage'))
const BookingsPage = lazy(() => import('../features/dashboard/pages/BookingsPage'))
const UserTripChatPage = lazy(() => import('../features/dashboard/pages/UserTripChatPage'))
const ReLoopAssistantPage = lazy(() => import('../features/dashboard/pages/ReLoopAssistantPage'))

const AdminLoginPage = lazy(() => import('../pages/admin/AdminLoginPage'))
const AdminDashboardPage = lazy(() => import('../pages/admin/AdminDashboardPage'))
const FundAllocationPage = lazy(() => import('../pages/admin/FundAllocationPage'))
const VendorApprovalsPage = lazy(() => import('../pages/admin/VendorApprovalsPage'))
const TourReviewPage = lazy(() => import('../pages/admin/TourReviewPage'))
const AdminReviewsPage = lazy(() => import('../pages/admin/AdminReviewsPage'))
const AdminPayoutsPage = lazy(() => import('../pages/admin/BusinessPayoutsPage'))
const AdminReportsPage = lazy(() => import('../pages/admin/BusinessReportsPage'))
const AdminContentPage = lazy(() => import('../pages/admin/AdminContentPage'))
const CampaignListPage = lazy(() => import('../pages/admin/CampaignListPage'))
const UserManagementPage = lazy(() => import('../pages/admin/UserManagementPage'))
const MissionReviewPage = lazy(() => import('../pages/admin/MissionReviewPage'))
const AdminVouchersPage = lazy(() => import('../pages/admin/AdminVouchersPage'))
const CertificateVerifyPage = lazy(() => import('../pages/public/CertificateVerifyPage'))
const StaffDashboardPage = lazy(() => import('../pages/staff/StaffDashboardPage'))

const VendorOnboardingPage = lazy(() => import('../pages/partner/VendorOnboardingPage'))
const PartnerLoginPage = lazy(() => import('../pages/partner/PartnerLoginPage'))
const VendorDashboardPage = lazy(() => import('../pages/vendor/VendorDashboardPage'))
const VendorBookingsPage = lazy(() => import('../pages/vendor/VendorBookingsPage'))
const VendorExperiencesPage = lazy(() => import('../pages/vendor/VendorExperiencesPage'))
const VendorInboxPage = lazy(() => import('../pages/vendor/VendorInboxPage'))
const VendorAssistantPage = lazy(() => import('../pages/vendor/VendorAssistantPage'))
const VendorCompanyProfile = lazy(() => import('../pages/vendor/VendorCompanyProfile'))

import AdminLayout from '../layouts/AdminLayout'
import UserDashboardLayout from '../layouts/UserDashboardLayout'
import VendorDashboardLayout from '../layouts/VendorDashboardLayout'
import ProtectedRoute from './ProtectedRoute'

function isIndexablePublicPath(pathname) {
  if (pathname === '/' || pathname === '/tour' || pathname === '/partner') return true
  if (pathname.startsWith('/tour/') && pathname.length > '/tour/'.length) return true
  return false
}

export default function AppRoutes() {
  const { pathname, search, hash } = useLocation()

  useEffect(() => {
    if (!hash) {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    }
  }, [pathname, hash])

  useEffect(() => {
    if (typeof document === 'undefined') return
    if (!isIndexablePublicPath(pathname)) {
      let robotsMeta = document.head.querySelector('meta[name="robots"]')
      if (!robotsMeta) {
        robotsMeta = document.createElement('meta')
        robotsMeta.setAttribute('name', 'robots')
        document.head.appendChild(robotsMeta)
      }
      robotsMeta.setAttribute('content', 'noindex, nofollow')
    }
    trackPageView(`${pathname}${search}`, document.title)
  }, [pathname, search])

  return (
    <Suspense fallback={<div className="route-loading" role="status">Đang tải trang…</div>}>
    <Routes>
      {/* Public Auth Routes */}
      <Route path="/login" element={<AuthPortalPage />} />
      <Route path="/register" element={<AuthPortalPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/payment/paypal/return" element={<PayPalReturnPage />} />
      <Route path="/payment/paypal/cancel" element={<PayPalReturnPage />} />
      <Route path="/payment/vnpay/return" element={<VNPayReturnPage />} />

      {/* Partner / Vendor Public Routes */}
      <Route path="/partner" element={<PartnerLandingPage />} />
      <Route path="/partner/onboarding" element={<VendorOnboardingPage />} />
      <Route path="/verify/:code" element={<CertificateVerifyPage />} />
      <Route path="/partner/login" element={<PartnerLoginPage />} />
      <Route path="/vendor/login" element={<Navigate to="/partner/login" replace />} />
      <Route path="/partner/register" element={<Navigate to="/partner/onboarding" replace />} />
      <Route path="/vendor/register" element={<Navigate to="/partner/onboarding" replace />} />

      {/* Protected Partner / Vendor Domain Routes */}
      <Route element={<ProtectedRoute allowedRoles={['vendor_admin', 'vendor']} redirectTo="/partner/login" />}>
        <Route element={<VendorDashboardLayout />}>
          <Route path="/vendor/dashboard" element={<VendorDashboardPage />} />
          <Route path="/partner/dashboard" element={<VendorDashboardPage />} />
          <Route path="/vendor/bookings" element={<VendorBookingsPage />} />
          <Route path="/partner/bookings" element={<VendorBookingsPage />} />
          <Route path="/vendor/experiences" element={<VendorExperiencesPage />} />
          <Route path="/partner/experiences" element={<VendorExperiencesPage />} />
          <Route path="/vendor/inbox" element={<VendorInboxPage />} />
          <Route path="/partner/inbox" element={<VendorInboxPage />} />
          <Route path="/vendor/assistant" element={<VendorAssistantPage />} />
          <Route path="/partner/assistant" element={<VendorAssistantPage />} />
          <Route path="/vendor/profile" element={<VendorCompanyProfile />} />
          <Route path="/partner/profile" element={<VendorCompanyProfile />} />
          <Route path="/vendor/routes" element={<Navigate to="/vendor/experiences?view=routes" replace />} />
          <Route path="/partner/routes" element={<Navigate to="/partner/experiences?view=routes" replace />} />
          <Route path="/vendor" element={<Navigate to="/vendor/dashboard" replace />} />
        </Route>
      </Route>

      {/* Single BQL Portal Login Entry Point (Both Admin & BQL Staff Login Here) */}
      <Route path="/bql-portal/login" element={<AdminLoginPage />} />
      <Route path="/bql-portal" element={<Navigate to="/bql-portal/login" replace />} />
      <Route path="/admin/login" element={<Navigate to="/bql-portal/login" replace />} />
      <Route path="/admin" element={<Navigate to="/bql-portal/login" replace />} />
      <Route path="/staff/login" element={<Navigate to="/bql-portal/login" replace />} />
      <Route path="/staff" element={<Navigate to="/bql-portal/login" replace />} />

      {/* Public Landing & Tour Catalog Pages */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/tour" element={<PublicToursPage />} />
      <Route path="/tours" element={<Navigate to="/tour" replace />} />
      <Route path="/tour/:slug" element={<PublicTourDetailPage />} />

      {/* Protected Customer / User Dashboard */}
      <Route element={<ProtectedRoute allowedRoles={['customer', 'system_admin', 'staff']} redirectTo="/login" />}>
        <Route element={<UserDashboardLayout />}>
          <Route path="/dashboard/home" element={<DashboardPage />} />
          <Route path="/dashboard/trekking" element={<TrekkingPage />} />
          <Route path="/dashboard/trekking/:tourId" element={<TrekkingPage />} />
          <Route path="/dashboard/bookings" element={<BookingsPage />} />
          <Route path="/dashboard/flash-sale" element={<FlashSalePage />} />
          <Route path="/dashboard/tasks" element={<MissionsPage />} />
          <Route path="/dashboard/missions" element={<Navigate to="/dashboard/tasks" replace />} />
          <Route path="/dashboard/marketplace" element={<MarketplacePage />} />
          <Route path="/dashboard/community" element={<CommunityPage />} />
          <Route path="/dashboard/profile" element={<ProfilePage />} />
          <Route path="/dashboard/inbox" element={<UserTripChatPage />} />
          <Route path="/dashboard/assistant" element={<ReLoopAssistantPage />} />
          <Route path="/dashboard" element={<Navigate to="/dashboard/home" replace />} />
        </Route>
      </Route>

      {/* Protected Admin Pages Wrapped inside AdminLayout (100% SRS AD-01 to AD-08) */}
      <Route element={<ProtectedRoute allowedRoles={['system_admin', 'staff']} redirectTo="/bql-portal/login" />}>
        <Route element={<AdminLayout />}>
          {/* 1. TỔNG QUAN & BẢO TỒN */}
          <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
          <Route path="/admin/incidents" element={<Navigate to="/admin/content?tab=incidents" replace />} />
          <Route path="/admin/fund-allocation" element={<FundAllocationPage />} />
          
          {/* 2. ĐỐI TÁC & DOANH THU */}
          <Route path="/admin/vendors" element={<VendorApprovalsPage />} />
          <Route path="/admin/tours" element={<TourReviewPage />} />
          <Route path="/admin/reviews" element={<AdminReviewsPage />} />
          <Route path="/admin/approvals" element={<Navigate to="/admin/vendors" replace />} />
          <Route path="/admin/reports" element={<AdminReportsPage />} />

          {/* 3. NỘI DUNG & HỆ THỐNG */}
          <Route path="/admin/content" element={<AdminContentPage />} />
          <Route path="/admin/campaigns" element={<CampaignListPage />} />
          <Route path="/admin/vouchers" element={<AdminVouchersPage />} />
          <Route path="/admin/missions/review" element={<MissionReviewPage />} />
          <Route path="/admin/assistant" element={<ReLoopAssistantPage />} />

          {/* System Admin Only Routes */}
          <Route element={<ProtectedRoute allowedRoles={['system_admin']} redirectTo="/bql-portal/login" />}>
            <Route path="/admin/payouts" element={<AdminPayoutsPage />} />
            <Route path="/admin/users" element={<UserManagementPage />} />
          </Route>

          {/* Fallbacks for legacy routes */}
          <Route path="/admin/bookings" element={<Navigate to="/admin/reports" replace />} />
          <Route path="/admin/orders" element={<Navigate to="/admin/reports" replace />} />
          <Route path="/admin/cms" element={<Navigate to="/admin/content" replace />} />
          <Route path="/admin/settings" element={<Navigate to="/admin/dashboard" replace />} />
        </Route>
      </Route>

      {/* Protected Staff Dashboard */}
      <Route element={<ProtectedRoute allowedRoles={['staff', 'system_admin']} redirectTo="/bql-portal/login" />}>
        <Route path="/staff/dashboard" element={<StaffDashboardPage />} />
      </Route>

      {/* Fallback 404 */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
    </Suspense>
  )
}
