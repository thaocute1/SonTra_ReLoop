import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Compass } from 'lucide-react'
import PublicNavbar from '../../../components/PublicNavbar'
import { SiteFooter } from '../../../components/SiteFooter'
import { usePageSeo } from '../../../hooks/usePageSeo'
import { buildNoIndexSeo } from '../../../utils/seo'

export default function NotFoundPage({
  title = '404 — Không tìm thấy trang',
  description = 'Đường dẫn hoặc tuyến trekking bạn đang tìm kiếm không tồn tại, đã đổi tên hoặc tạm ngưng hoạt động.',
}) {
  usePageSeo(
    buildNoIndexSeo({
      title: '404 — Không tìm thấy trang | Sơn Trà REloop',
      description,
    })
  )

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F5F5] text-black font-be-vietnam antialiased">
      <PublicNavbar />

      <main className="flex-1 flex items-center justify-center px-6 py-20">
        <div className="max-w-xl w-full bg-white rounded-3xl border border-black/8 p-8 sm:p-12 text-center shadow-sm">
          <span className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#DCEBE3] text-[#19392D] mb-6">
            <Compass className="w-7 h-7" />
          </span>
          <p className="text-xs font-mono uppercase tracking-widest text-[#2F5D4A] mb-2">
            HTTP 404
          </p>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-black mb-4">
            {title}
          </h1>
          <p className="text-black/65 text-base leading-relaxed mb-8">{description}</p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/tour"
              className="inline-flex items-center gap-2 bg-[#19392D] !text-white font-medium px-6 py-3 rounded-full hover:bg-[#254B3C] transition-colors"
            >
              Xem các tuyến trekking
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-2 bg-white border border-black/15 !text-black font-medium px-6 py-3 rounded-full hover:border-black/40 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Về trang chủ
            </Link>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  )
}
