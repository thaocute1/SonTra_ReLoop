import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

function LogoIcon({ className = 'w-6 h-6' }) {
  return (
    <svg viewBox="0 0 256 256" fill="currentColor" className={className} aria-hidden="true">
      <path d="M 128.005 191.173 C 128.448 156.208 156.93 128 192 128 L 192 64 L 128 64 C 128 99.346 99.346 128 64 128 L 64 192 L 128 192 Z M 192 256 L 64 256 C 28.654 256 0 227.346 0 192 L 0 64 L 64 64 L 64 0 L 192 0 C 227.346 0 256 28.654 256 64 L 256 192 L 192 192 Z" />
    </svg>
  )
}

export default function PublicNavbar({ activePath = '' }) {
  const [hasSession, setHasSession] = useState(false)

  useEffect(() => {
    try {
      const token = localStorage.getItem('access_token')
      const refresh = localStorage.getItem('refresh_token')
      setHasSession(Boolean(token || refresh))
    } catch {
      setHasSession(false)
    }
  }, [])

  return (
    <header className="sticky top-0 z-30 bg-[#F5F5F5]/92 backdrop-blur-md border-b border-black/8 px-6 py-4">
      <div className="max-w-[88rem] mx-auto flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 text-black hover:opacity-80 transition-opacity shrink-0">
          <LogoIcon className="w-7 h-7 text-[#19392D]" />
          <span className="text-lg md:text-xl font-semibold tracking-tight text-black">Sơn Trà REloop</span>
        </Link>

        <nav aria-label="Điều hướng công khai" className="hidden md:flex items-center gap-7 text-sm font-medium">
          <Link
            to="/"
            className={`transition-colors ${activePath === '/' ? 'text-[#19392D] font-semibold' : 'text-black/70 hover:text-black'}`}
          >
            Trang chủ
          </Link>
          <Link
            to="/tour"
            className={`transition-colors ${activePath.startsWith('/tour') ? 'text-[#19392D] font-semibold' : 'text-black/70 hover:text-black'}`}
          >
            Tuyến trekking
          </Link>
          <Link
            to="/partner"
            className={`transition-colors ${activePath.startsWith('/partner') ? 'text-[#19392D] font-semibold' : 'text-black/70 hover:text-black'}`}
          >
            Đối tác
          </Link>
        </nav>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <Link
            to="/tour"
            className="md:hidden text-sm font-medium text-black/80 hover:text-black px-3 py-2"
          >
            Tuyến tour
          </Link>
          {hasSession ? (
            <Link
              to="/dashboard/home"
              className="bg-[#19392D] !text-white text-sm font-medium px-5 py-2.5 rounded-full hover:bg-[#254B3C] transition-colors"
            >
              Vào bảng điều khiển
            </Link>
          ) : (
            <>
              <Link
                to="/login"
                className="hidden sm:inline-flex items-center bg-white border border-black/15 !text-black text-sm font-medium px-5 py-2 rounded-full hover:border-black/35 transition-colors"
              >
                Đăng nhập
              </Link>
              <Link
                to="/tour"
                className="bg-black !text-white text-sm font-medium px-5 py-2.5 rounded-full hover:bg-gray-800 transition-colors"
              >
                Khám phá tour
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
