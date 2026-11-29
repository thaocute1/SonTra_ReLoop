import React from 'react'
import { Link } from 'react-router-dom'
import { Brand } from './SiteHeader'

const footerGroups = [
  {
    title: 'Tuyến trekking',
    links: [
      { label: 'Tất cả tuyến tour', to: '/tour' },
      { label: 'Đỉnh Bàn Cờ & Chùa Linh Ứng', to: '/tour/trekking-dinh-ban-co' },
      { label: 'Cây Đa Ngàn Năm & Bãi Bắc', to: '/tour/kham-pha-cay-da-ngan-nam-bai-bac' },
      { label: 'Bình minh Mũi Nghê & Ghềnh Bàng', to: '/tour/san-binh-minh-mui-nghe-ghenh-bang' },
    ],
  },
  {
    title: 'Hệ sinh thái',
    links: [
      { label: 'Trang chủ Sơn Trà REloop', to: '/' },
      { label: 'Cổng đối tác lữ hành', to: '/partner' },
      { label: 'Đăng ký làm đối tác', to: '/partner/onboarding' },
    ],
  },
  {
    title: 'Tài khoản & Hỗ trợ',
    links: [
      { label: 'Đăng nhập du khách', to: '/login' },
      { label: 'Đăng ký thành viên xanh', to: '/register' },
      { label: 'Hộ chiếu & Nhiệm vụ xanh', to: '/dashboard/tasks' },
    ],
  },
]

export function SiteFooter() {
  return (
    <footer className="site-footer motion-fade-up">
      <div>
        <Brand />
        <p className="mt-2 text-xs text-[#4A514C]">
          Bán đảo Sơn Trà, Quận Sơn Trà, TP. Đà Nẵng
        </p>
        <p className="mt-1 text-xs text-[#4A514C]">
          10% mỗi đơn đặt tour được phân bổ minh bạch vào Quỹ bảo tồn Sơn Trà.
        </p>
      </div>
      <div className="footer-links motion-stagger">
        {footerGroups.map((group) => (
          <section key={group.title}>
            <h2>{group.title}</h2>
            {group.links.map((item) => (
              <Link to={item.to} key={item.to + item.label} className="motion-underline">
                {item.label}
              </Link>
            ))}
          </section>
        ))}
      </div>
    </footer>
  )
}
