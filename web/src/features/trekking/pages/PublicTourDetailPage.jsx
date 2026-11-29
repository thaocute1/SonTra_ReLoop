import React, { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  HelpCircle,
  Lock,
  MapPin,
  Mountain,
  ShieldAlert,
  ShieldCheck,
  Star,
  Users,
} from 'lucide-react'
import PublicNavbar from '../../../components/PublicNavbar'
import { SiteFooter } from '../../../components/SiteFooter'
import OptimizedImage from '../../../components/common/OptimizedImage'
import { api } from '../../../lib/axios'
import {
  PUBLIC_TOURS_CATALOG,
  enrichTourWithSeoContent,
  findCatalogTourBySlug,
} from '../../../data/publicToursCatalog'
import { usePageSeo } from '../../../hooks/usePageSeo'
import { buildTourDetailSeo } from '../../../utils/seo'
import { trackBeginBooking, trackTourView } from '../../../utils/analytics'
import NotFoundPage from './NotFoundPage'

export default function PublicTourDetailPage({ initialTour = null }) {
  const { slug } = useParams()
  const navigate = useNavigate()

  const resolvedInitial = useMemo(() => {
    if (initialTour) return enrichTourWithSeoContent(initialTour)
    const preset = findCatalogTourBySlug(slug)
    return preset ? enrichTourWithSeoContent(preset) : null
  }, [initialTour, slug])

  const [tour, setTour] = useState(resolvedInitial)
  const [notFound, setNotFound] = useState(false)
  const [selectedScheduleId, setSelectedScheduleId] = useState(
    () => resolvedInitial?.schedules?.[0]?.id || null
  )
  const [reviews, setReviews] = useState([])
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [ClientMapComponent, setClientMapComponent] = useState(null)

  useEffect(() => {
    setTour(resolvedInitial)
    setNotFound(false)
    setSelectedScheduleId(resolvedInitial?.schedules?.[0]?.id || null)
  }, [resolvedInitial])

  usePageSeo(notFound ? null : buildTourDetailSeo(tour))

  useEffect(() => {
    try {
      const token = localStorage.getItem('access_token')
      const refresh = localStorage.getItem('refresh_token')
      setIsAuthenticated(Boolean(token || refresh))
    } catch {
      setIsAuthenticated(false)
    }
  }, [])

  // Load Leaflet map strictly on the client so Node SSR never touches window/document
  useEffect(() => {
    let active = true
    import('../../../components/common/RouteMapPreview')
      .then((mod) => {
        if (active) setClientMapComponent(() => mod.default)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!slug) return
    let active = true
    const hasCatalogFallback = Boolean(findCatalogTourBySlug(slug))

    api
      .get(`/tours/slug/${encodeURIComponent(slug)}/`)
      .then((res) => {
        if (!active) return
        const payload = res.data?.status === 'success' ? res.data.data : res.data
        if (!payload) {
          if (!hasCatalogFallback) setNotFound(true)
          return
        }
        const enriched = enrichTourWithSeoContent(payload)
        setTour(enriched)
        setNotFound(false)
        const firstOpen =
          enriched.schedules?.find(
            (s) => ['open', 'almost_full'].includes(s.status) && Number(s.remaining_slots) > 0
          ) || enriched.schedules?.[0]
        if (firstOpen) setSelectedScheduleId(firstOpen.id)
        trackTourView(enriched)

        if (payload.id) {
          api
            .get(`/tours/${payload.id}/reviews/`)
            .then((revRes) => {
              if (!active) return
              const list = revRes.data?.data?.results
              if (Array.isArray(list)) setReviews(list.slice(0, 5))
            })
            .catch(() => {})
        }
      })
      .catch(() => {
        if (!active) return
        if (!hasCatalogFallback && !initialTour) {
          setNotFound(true)
        } else if (resolvedInitial) {
          trackTourView(resolvedInitial)
        }
      })

    return () => {
      active = false
    }
  }, [slug])

  if (notFound || !tour) {
    return (
      <NotFoundPage
        title="Không tìm thấy tuyến trekking"
        description="Tuyến trekking này hiện không tồn tại hoặc chưa được mở công khai. Hãy khám phá các tuyến đang hoạt động tại bán đảo Sơn Trà."
      />
    )
  }

  const schedules = Array.isArray(tour.schedules) ? tour.schedules : []
  const selectedSchedule =
    schedules.find((s) => String(s.id) === String(selectedScheduleId)) || schedules[0] || null
  const activePrice = Number(selectedSchedule?.price ?? tour.price ?? 0)
  const activePriceFormatted = `${activePrice.toLocaleString('vi-VN')} đ`

  const siblingTours = PUBLIC_TOURS_CATALOG.filter((item) => item.slug !== tour.slug).map((item, i) =>
    enrichTourWithSeoContent(item, i)
  )

  const handleBookClick = () => {
    trackBeginBooking(tour, selectedSchedule)
    const tourKey = tour.id && /^\d+$/.test(String(tour.id)) ? tour.id : tour.slug
    const scheduleQuery =
      selectedSchedule?.id && !selectedSchedule.isSample
        ? `?schedule=${encodeURIComponent(selectedSchedule.id)}`
        : ''
    const targetPath = `/dashboard/trekking/${encodeURIComponent(tourKey)}${scheduleQuery}`

    if (isAuthenticated) {
      navigate(targetPath)
      return
    }
    navigate(`/login?next=${encodeURIComponent(targetPath)}`)
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F5F5] text-black font-be-vietnam antialiased">
      <PublicNavbar activePath={`/tour/${tour.slug}`} />

      <main className="flex-1">
        {/* Hero section */}
        <section className="bg-white border-b border-black/8">
          <div className="max-w-[88rem] mx-auto px-6 pt-8 pb-10">
            <nav aria-label="Breadcrumb" className="text-xs text-black/55 mb-5 flex flex-wrap items-center gap-2">
              <Link to="/" className="hover:text-black transition-colors">
                Trang chủ
              </Link>
              <span aria-hidden="true">/</span>
              <Link to="/tour" className="hover:text-black transition-colors">
                Tuyến trekking
              </Link>
              <span aria-hidden="true">/</span>
              <span className="text-black font-medium">{tour.title}</span>
            </nav>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              <div className="lg:col-span-6">
                <div className="flex flex-wrap items-center gap-2 mb-4">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold bg-[#DCEBE3] text-[#19392D] px-3 py-1 rounded-full">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {tour.difficulty_label}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium bg-[#F2F5F1] text-black/75 px-3 py-1 rounded-full">
                    Đóng góp {tour.esg_fund_percent || 10}% Quỹ bảo tồn Sơn Trà
                  </span>
                  {Number(tour.total_reviews || 0) > 0 && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium bg-amber-50 text-amber-800 px-3 py-1 rounded-full">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      {Number(tour.avg_rating).toFixed(1)} ({tour.total_reviews} đánh giá)
                    </span>
                  )}
                </div>

                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-black leading-tight mb-4">
                  {tour.title}
                </h1>
                <p className="text-black/70 text-base md:text-lg leading-relaxed mb-6">
                  {tour.subtitle || tour.summary}
                </p>

                <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="bg-[#F8FAF7] rounded-2xl p-3.5 border border-black/8">
                    <dt className="text-xs text-black/55 flex items-center gap-1 mb-1">
                      <Clock className="w-3.5 h-3.5 text-[#2F5D4A]" />
                      Thời lượng
                    </dt>
                    <dd className="text-sm font-semibold text-black">{tour.duration_hours} giờ</dd>
                  </div>
                  <div className="bg-[#F8FAF7] rounded-2xl p-3.5 border border-black/8">
                    <dt className="text-xs text-black/55 flex items-center gap-1 mb-1">
                      <Mountain className="w-3.5 h-3.5 text-[#2F5D4A]" />
                      Cự ly / Độ cao
                    </dt>
                    <dd className="text-sm font-semibold text-black">
                      {tour.route?.total_distance_km || 7.5} km (+{tour.route?.elevation_gain_m || 350}m)
                    </dd>
                  </div>
                  <div className="bg-[#F8FAF7] rounded-2xl p-3.5 border border-black/8">
                    <dt className="text-xs text-black/55 flex items-center gap-1 mb-1">
                      <Users className="w-3.5 h-3.5 text-[#2F5D4A]" />
                      Quy mô đoàn
                    </dt>
                    <dd className="text-sm font-semibold text-black">Tối đa {tour.max_capacity || 15} khách</dd>
                  </div>
                  <div className="bg-[#F8FAF7] rounded-2xl p-3.5 border border-black/8">
                    <dt className="text-xs text-black/55 flex items-center gap-1 mb-1">
                      <Compass className="w-3.5 h-3.5 text-[#2F5D4A]" />
                      Đơn vị vận hành
                    </dt>
                    <dd className="text-sm font-semibold text-black truncate">{tour.vendor_name || 'Sơn Trà REloop'}</dd>
                  </div>
                </dl>
              </div>

              <div className="lg:col-span-6">
                <div className="relative aspect-[16/9] rounded-3xl overflow-hidden bg-[#E7ECE8] shadow-md">
                  <OptimizedImage
                    src={tour.cover_image_url}
                    fallbackSrc={tour.fallback_image_url}
                    alt={`${tour.title} - Tuyến trekking bán đảo Sơn Trà`}
                    priority={true}
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Main 2-column content + booking sidebar */}
        <section className="max-w-[88rem] mx-auto px-6 py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left content column */}
            <div className="lg:col-span-8 space-y-8">
              {/* Overview & Highlights */}
              <div className="bg-white rounded-3xl border border-black/8 p-6 sm:p-8">
                <h2 className="text-2xl font-semibold text-black mb-4">Tổng quan hành trình</h2>
                <p className="text-black/75 leading-relaxed mb-6">{tour.description}</p>

                <div className="bg-[#F2F5F1] rounded-2xl p-5 border border-[#2F5D4A]/15 mb-6">
                  <h3 className="text-sm font-semibold text-[#19392D] flex items-center gap-2 mb-1.5">
                    <MapPin className="w-4 h-4" />
                    Điểm xuất phát &amp; tập kết
                  </h3>
                  <p className="text-sm text-black/80">{tour.meetingPoint}</p>
                </div>

                <h3 className="text-lg font-semibold text-black mb-3">Điểm nhấn nổi bật</h3>
                <ul className="space-y-2.5">
                  {tour.highlights.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-sm text-black/80">
                      <CheckCircle2 className="w-4 h-4 text-[#2F5D4A] mt-0.5 shrink-0" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Checkpoints & Route map */}
              <div className="bg-white rounded-3xl border border-black/8 p-6 sm:p-8">
                <h2 className="text-2xl font-semibold text-black mb-2">Lộ trình &amp; Trạm GPS Checkpoint</h2>
                <p className="text-sm text-black/60 mb-6">
                  Tất cả các trạm điểm danh đều được đồng bộ tọa độ với BQL bán đảo Sơn Trà.
                </p>

                {tour.checkpoints?.length > 0 && (
                  <ol className="space-y-4 mb-6">
                    {tour.checkpoints.map((cp, idx) => (
                      <li
                        key={cp.id || idx}
                        className="flex items-start gap-4 p-4 rounded-2xl bg-[#F8FAF7] border border-black/6"
                      >
                        <span className="w-7 h-7 rounded-full bg-[#19392D] text-white text-xs font-bold flex items-center justify-center shrink-0">
                          {cp.order_index || idx + 1}
                        </span>
                        <div>
                          <p className="font-semibold text-sm text-black">{cp.name}</p>
                          {cp.desc && <p className="text-xs text-black/65 mt-1">{cp.desc}</p>}
                        </div>
                      </li>
                    ))}
                  </ol>
                )}

                {ClientMapComponent && (
                  <ClientMapComponent
                    coordinates={tour.route?.coordinates || []}
                    checkpoints={tour.checkpoints || []}
                    height="320px"
                    tourTitle={tour.title}
                    scrollWheelZoom={false}
                  />
                )}
              </div>

              {/* Safety & Packing */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white rounded-3xl border border-black/8 p-6 sm:p-7">
                  <h2 className="text-xl font-semibold text-black flex items-center gap-2 mb-4">
                    <ShieldAlert className="w-5 h-5 text-[#8B5000]" />
                    Hướng dẫn an toàn &amp; Bảo tồn
                  </h2>
                  <ul className="space-y-3 text-sm text-black/75">
                    {tour.safetyGuidelines.map((rule, idx) => (
                      <li key={idx} className="flex items-start gap-2.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#8B5000] mt-2 shrink-0" />
                        <span>{rule}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="bg-white rounded-3xl border border-black/8 p-6 sm:p-7">
                  <h2 className="text-xl font-semibold text-black mb-4">Bao gồm &amp; Cần chuẩn bị</h2>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#2F5D4A] mb-2">
                    Đã bao gồm trong giá tour
                  </h3>
                  <ul className="space-y-2 text-sm text-black/75 mb-5">
                    {tour.included.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#2F5D4A] mt-0.5 shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-black/60 mb-2">
                    Du khách nên mang theo
                  </h3>
                  <ul className="space-y-1.5 text-sm text-black/70">
                    {tour.packingList.map((item, idx) => (
                      <li key={idx}>• {item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* FAQs */}
              <div className="bg-white rounded-3xl border border-black/8 p-6 sm:p-8">
                <h2 className="text-2xl font-semibold text-black flex items-center gap-2 mb-5">
                  <HelpCircle className="w-5 h-5 text-[#2F5D4A]" />
                  Câu hỏi thường gặp về tuyến {tour.title}
                </h2>
                <div className="space-y-3">
                  {tour.faqs.map((faq, idx) => (
                    <details
                      key={idx}
                      open={idx === 0}
                      className="group rounded-2xl border border-black/10 bg-[#F8FAF7] px-5 py-4"
                    >
                      <summary className="font-semibold text-sm sm:text-base text-black cursor-pointer list-none flex items-center justify-between gap-4">
                        <span>{faq.question}</span>
                        <span className="text-black/45 group-open:rotate-45 transition-transform text-lg leading-none">
                          +
                        </span>
                      </summary>
                      <p className="mt-3 text-sm text-black/75 leading-relaxed">{faq.answer}</p>
                    </details>
                  ))}
                </div>
              </div>

              {/* Reviews if loaded from API */}
              {reviews.length > 0 && (
                <div className="bg-white rounded-3xl border border-black/8 p-6 sm:p-8">
                  <h2 className="text-2xl font-semibold text-black mb-4">Đánh giá từ du khách</h2>
                  <div className="space-y-4">
                    {reviews.map((rev) => (
                      <div key={rev.id} className="p-4 rounded-2xl bg-[#F8FAF7] border border-black/6">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="font-semibold text-sm text-black">
                            {rev.customer_name || 'Du khách Sơn Trà'}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                            {rev.rating}/5
                          </span>
                        </div>
                        {rev.comment && <p className="text-sm text-black/75">{rev.comment}</p>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Sticky booking sidebar */}
            <aside className="lg:col-span-4 lg:sticky lg:top-24">
              <div className="bg-white rounded-3xl border border-black/10 p-6 sm:p-7 shadow-sm">
                <div className="flex items-baseline justify-between gap-3 pb-5 border-b border-black/8">
                  <div>
                    <span className="text-xs text-black/55 block">Giá vé trọn gói</span>
                    <span className="text-3xl font-bold text-[#19392D]">{activePriceFormatted}</span>
                    <span className="text-xs text-black/55"> / khách</span>
                  </div>
                  <span className="text-xs font-semibold bg-[#DCEBE3] text-[#19392D] px-3 py-1 rounded-full">
                    {tour.esg_fund_percent || 10}% ESG
                  </span>
                </div>

                <div className="py-5 border-b border-black/8">
                  <h3 className="text-sm font-semibold text-black flex items-center gap-2 mb-3">
                    <Calendar className="w-4 h-4 text-[#2F5D4A]" />
                    Lịch khởi hành
                  </h3>

                  {schedules.length > 0 ? (
                    <div className="space-y-2.5">
                      {schedules.map((sch) => {
                        const active = String(selectedSchedule?.id) === String(sch.id)
                        return (
                          <button
                            key={sch.id}
                            type="button"
                            onClick={() => setSelectedScheduleId(sch.id)}
                            className={`w-full text-left p-3.5 rounded-2xl border transition-colors cursor-pointer ${
                              active
                                ? 'border-[#19392D] bg-[#F2F5F1]'
                                : 'border-black/10 hover:border-black/30 bg-white'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-black">
                                {sch.formatted_date || sch.departure_date}
                              </span>
                              <span className="text-xs font-semibold text-[#2F5D4A]">
                                {sch.time_slot}
                              </span>
                            </div>
                            <p className="text-xs text-black/60 mt-1">{sch.status_label}</p>
                          </button>
                        )
                      })}
                    </div>
                  ) : (
                    <p className="text-sm text-black/65 bg-[#F8FAF7] p-3.5 rounded-2xl border border-black/8">
                      Hiện chưa có lịch mở bán trực tuyến. Vui lòng đăng nhập để theo dõi lịch khởi hành mới nhất từ đơn vị tổ chức.
                    </p>
                  )}
                </div>

                <div className="pt-5">
                  <button
                    type="button"
                    onClick={handleBookClick}
                    className="w-full inline-flex items-center justify-center gap-2.5 bg-[#19392D] hover:bg-[#254B3C] text-white font-semibold py-3.5 px-6 rounded-full transition-colors cursor-pointer"
                  >
                    {!isAuthenticated && <Lock className="w-4 h-4" />}
                    <span>{isAuthenticated ? 'Tiếp tục đặt tour' : 'Đăng nhập để đặt tour'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <p className="text-xs text-black/55 text-center mt-3 leading-relaxed">
                    {isAuthenticated
                      ? 'Chuyển tới cổng đặt chỗ để chọn số lượng khách và thanh toán.'
                      : 'Cần đăng nhập tài khoản Sơn Trà REloop để hoàn tất giữ chỗ & tích lũy Green Points.'}
                  </p>
                </div>
              </div>
            </aside>
          </div>
        </section>

        {/* Internal links to other routes */}
        {siblingTours.length > 0 && (
          <section className="max-w-[88rem] mx-auto px-6 pb-16">
            <div className="flex items-center justify-between gap-4 mb-6">
              <h2 className="text-2xl font-semibold text-black">Các tuyến trekking khác tại Sơn Trà</h2>
              <Link to="/tour" className="text-sm font-semibold text-[#19392D] hover:underline">
                Xem tất cả tuyến →
              </Link>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {siblingTours.map((item) => (
                <Link
                  key={item.slug}
                  to={`/tour/${item.slug}`}
                  className="group bg-white rounded-2xl border border-black/8 p-4 flex items-center gap-4 hover:shadow-md transition-shadow"
                >
                  <div className="w-28 h-20 rounded-xl overflow-hidden shrink-0 bg-[#E7ECE8]">
                    <OptimizedImage
                      src={item.cover_image_url}
                      fallbackSrc={item.fallback_image_url}
                      alt={item.title}
                      sizes="120px"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-[#2F5D4A]">{item.difficulty_label}</span>
                    <h3 className="font-semibold text-base text-black group-hover:text-[#19392D] truncate">
                      {item.title}
                    </h3>
                    <p className="text-xs text-black/60 mt-1">
                      {item.duration_hours} giờ · {item.route?.total_distance_km} km · {item.price_formatted}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}
      </main>

      <SiteFooter />
    </div>
  )
}
