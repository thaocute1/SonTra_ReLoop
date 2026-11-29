import React from 'react'
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom/server'
import { Routes, Route } from 'react-router-dom'
import { GoogleOAuthProvider } from '@react-oauth/google'
import { LandingPage } from './features/trekking/pages/LandingPage'
import PublicToursPage from './features/trekking/pages/PublicToursPage'
import PublicTourDetailPage from './features/trekking/pages/PublicTourDetailPage'
import PartnerLandingPage from './pages/partner/PartnerLandingPage'
import NotFoundPage from './features/trekking/pages/NotFoundPage'
import { PUBLIC_TOURS_CATALOG, findCatalogTourBySlug } from './data/publicToursCatalog'
import {
  buildLandingSeo,
  buildNoIndexSeo,
  buildPartnerSeo,
  buildTourDetailSeo,
  buildTourListSeo,
  getSiteUrl,
} from './utils/seo'

export function render(url, { tours = PUBLIC_TOURS_CATALOG, tour = null, siteUrl = getSiteUrl() } = {}) {
  const cleanPath = String(url || '/').split('?')[0].replace(/\/+$/, '') || '/'
  let seo = buildLandingSeo(siteUrl)
  let statusCode = 200
  let resolvedTour = tour

  if (cleanPath === '/') {
    seo = buildLandingSeo(siteUrl)
  } else if (cleanPath === '/tour') {
    seo = buildTourListSeo(tours, siteUrl)
  } else if (cleanPath === '/partner') {
    seo = buildPartnerSeo(siteUrl)
  } else if (cleanPath.startsWith('/tour/')) {
    const slug = decodeURIComponent(cleanPath.slice('/tour/'.length))
    if (!resolvedTour) {
      resolvedTour = tours.find((item) => item.slug === slug) || findCatalogTourBySlug(slug)
    }
    if (resolvedTour) {
      seo = buildTourDetailSeo(resolvedTour, siteUrl)
    } else {
      statusCode = 404
      seo = buildNoIndexSeo(
        {
          title: '404 — Không tìm thấy trang | Sơn Trà REloop',
          description: 'Tuyến trekking bạn tìm kiếm không tồn tại hoặc đã được di chuyển.',
        },
        siteUrl
      )
    }
  } else {
    statusCode = 404
    seo = buildNoIndexSeo(
      {
        title: '404 — Không tìm thấy trang | Sơn Trà REloop',
        description: 'Trang bạn tìm kiếm không tồn tại hoặc đã được di chuyển.',
      },
      siteUrl
    )
  }

  const html = renderToString(
    <GoogleOAuthProvider clientId="">
      <StaticRouter location={url}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/tour" element={<PublicToursPage initialTours={tours} />} />
          <Route path="/tour/:slug" element={<PublicTourDetailPage initialTour={resolvedTour} />} />
          <Route path="/partner" element={<PartnerLandingPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </StaticRouter>
    </GoogleOAuthProvider>
  )

  return { html, seo, statusCode }
}
