import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Clock, MapPin, Mountain, ShieldCheck, Star } from 'lucide-react'
import PublicNavbar from '../../../components/PublicNavbar'
import { SiteFooter } from '../../../components/SiteFooter'
import OptimizedImage from '../../../components/common/OptimizedImage'
import { api } from '../../../lib/axios'
import { PUBLIC_TOURS_CATALOG, mergePublicTours } from '../../../data/publicToursCatalog'
import { usePageSeo } from '../../../hooks/usePageSeo'
import { buildTourListSeo } from '../../../utils/seo'
import { trackTourListView } from '../../../utils/analytics'

export default function PublicToursPage({ initialTours = PUBLIC_TOURS_CATALOG }) {
  const [tours, setTours] = useState(() => mergePublicTours(initialTours))

  usePageSeo(buildTourListSeo(tours))

  useEffect(() => {
    let active = true
    api
      .get('/tours/')
      .then((res) => {
        if (!active) return
        const payload = res.data?.status === 'success' ? res.data.data : res.data
        if (Array.isArray(payload) && payload.length > 0) {
          const merged = mergePublicTours(payload)
          setTours(merged)
          trackTourListView(merged)
        } else {
          trackTourListView(tours)
        }
      })
      .catch(() => {
        if (active) trackTourListView(tours)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F5F5] text-black font-be-vietnam antialiased">
      <PublicNavbar activePath="/tour" />

      <main className="flex-1">
        {/* Header section */}
        <section className="px-6 pt-12 pb-10 border-b border-black/8 bg-white">
          <div className="max-w-[88rem] mx-auto">
            <nav aria-label="Breadcrumb" className="text-xs text-black/55 mb-4 flex items-center gap-2">
              <Link to="/" className="hover:text-black transition-colors">
                Trang chủ
              </Link>
              <span aria-hidden="true">/</span>
              <span className="text-black font-medium">Tuyến trekking Sơn Trà</span>
            </nav>

            <div className="max-w-3xl">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#19392D] bg-[#DCEBE3] px-3 py-1 rounded-full mb-4">
                <ShieldCheck className="w-3.5 h-3.5" />
                Chuẩn hóa bởi BQL Bán đảo Sơn Trà
              </span>
              <h1 className="text-3xl sm:text-4xl md:text-5xl font-semibold tracking-tight text-black leading-tight mb-4">
                Các tuyến trekking sinh thái tại Sơn Trà
              </h1>
              <p className="text-black/70 text-base md:text-lg leading-relaxed">
                Khám phá các tuyến trekking nổi bật tại bán đảo Sơn Trà. Đăng nhập khi sẵn sàng giữ chỗ và trải nghiệm đầy đủ tính năng.
              </p>
            </div>
          </div>
        </section>

        {/* Tour cards grid */}
        <section className="px-6 py-12">
          <div className="max-w-[88rem] mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {tours.map((tour, index) => (
                  <article
                    key={tour.slug}
                    className="group bg-white rounded-3xl border border-black/8 overflow-hidden flex flex-col hover:-translate-y-1 hover:shadow-xl transition-all duration-300"
                  >
                    <Link to={`/tour/${tour.slug}`} className="block relative aspect-[16/9] overflow-hidden bg-[#E7ECE8]">
                      <OptimizedImage
                        src={tour.cover_image_url}
                        fallbackSrc={tour.fallback_image_url}
                        alt={tour.title}
                        priority={index < 2}
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                      />
                      <span className="absolute top-3 left-3 bg-white/92 backdrop-blur text-[#19392D] text-xs font-semibold px-3 py-1 rounded-full">
                        {tour.difficulty_label}
                      </span>
                      {Number(tour.total_reviews || 0) > 0 && (
                        <span className="absolute top-3 right-3 bg-black/75 text-white text-xs font-medium px-2.5 py-1 rounded-full inline-flex items-center gap-1">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          {Number(tour.avg_rating).toFixed(1)} ({tour.total_reviews})
                        </span>
                      )}
                    </Link>

                    <div className="p-6 flex-1 flex flex-col">
                      <div className="flex flex-wrap items-center gap-3 text-xs text-black/60 mb-3">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-[#2F5D4A]" />
                          {tour.duration_hours} giờ
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Mountain className="w-3.5 h-3.5 text-[#2F5D4A]" />
                          {tour.route?.total_distance_km || 7.5} km
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[#2F5D4A]" />
                          {tour.route?.start_point || 'Bán đảo Sơn Trà'}
                        </span>
                      </div>

                      <h2 className="text-xl font-semibold text-black leading-snug mb-2 group-hover:text-[#19392D] transition-colors">
                        <Link to={`/tour/${tour.slug}`}>{tour.title}</Link>
                      </h2>
                      <p className="text-sm text-black/65 leading-relaxed mb-5 line-clamp-3">
                        {tour.summary}
                      </p>

                      <div className="mt-auto pt-4 border-t border-black/8 flex items-center justify-between gap-3">
                        <div>
                          <span className="block text-xs text-black/50">Giá từ</span>
                          <span className="text-lg font-bold text-[#19392D]">{tour.price_formatted}</span>
                        </div>
                        <Link
                          to={`/tour/${tour.slug}`}
                          className="inline-flex items-center gap-2 bg-black !text-white text-sm font-medium px-4 py-2.5 rounded-full hover:bg-[#19392D] transition-colors"
                        >
                          <span>Xem chi tiết</span>
                          <ArrowRight className="w-4 h-4" />
                        </Link>
                      </div>
                    </div>
                  </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
