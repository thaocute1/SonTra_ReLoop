import imageManifest from '../data/imageManifest.json' with { type: 'json' }
import { resolveTrailImage } from './trailImages.js'

const DEFAULT_SITE_URL = 'https://sontrareloop.vn'

export function getSiteUrl() {
  let raw = DEFAULT_SITE_URL
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_SITE_URL) {
    raw = import.meta.env.VITE_SITE_URL
  } else if (typeof process !== 'undefined' && process.env?.VITE_SITE_URL) {
    raw = process.env.VITE_SITE_URL
  }
  return String(raw || DEFAULT_SITE_URL).trim().replace(/\/+$/, '')
}

export function toAbsoluteUrl(pathOrUrl, siteUrl = getSiteUrl()) {
  if (!pathOrUrl) return siteUrl
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl
  const normalizedPath = pathOrUrl.startsWith('/') ? pathOrUrl : `/${pathOrUrl}`
  return `${siteUrl}${normalizedPath}`
}

function getPreloadAsset(imagePath) {
  if (!imagePath) return null
  const entry = imageManifest[imagePath]
  return entry?.webp || imagePath
}

export function buildLandingSeo(siteUrl = getSiteUrl()) {
  const canonical = `${siteUrl}/`
  const ogImage = toAbsoluteUrl('/images/landing/hero-sontra.png', siteUrl)
  const title = 'Sơn Trà REloop — Du lịch sinh thái & Trekking bán đảo Sơn Trà, Đà Nẵng'
  const description =
    'Nền tảng du lịch sinh thái kết nối du khách trekking, đơn vị lữ hành bản địa và quỹ bảo tồn bán đảo Sơn Trà. Check-in QR/GPS, tích lũy Green Points và minh bạch 10% quỹ ESG.'

  return {
    title,
    description,
    canonical,
    robots: 'index, follow',
    ogType: 'website',
    ogImage,
    preloadImage: getPreloadAsset('/images/landing/card-use-modes.png'),
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: 'Sơn Trà REloop',
        url: siteUrl,
        logo: toAbsoluteUrl('/assets/figma/landing-logo.png', siteUrl),
        description,
      },
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: 'Sơn Trà REloop',
        url: siteUrl,
        potentialAction: {
          '@type': 'SearchAction',
          target: `${siteUrl}/tour?q={search_term_string}`,
          'query-input': 'required name=search_term_string',
        },
      },
    ],
  }
}

export function buildTourListSeo(tours = [], siteUrl = getSiteUrl()) {
  const canonical = `${siteUrl}/tour`
  const title = 'Danh sách tour trekking bán đảo Sơn Trà | Sơn Trà REloop'
  const description =
    'Khám phá các tuyến trekking sinh thái tại bán đảo Sơn Trà, Đà Nẵng: Đỉnh Bàn Cờ, Cây Đa Ngàn Năm & Bãi Bắc, Mũi Nghê & Ghềnh Bàng. Xem độ khó, cự ly, giá vé và lịch khởi hành.'
  const ogImage = toAbsoluteUrl('/images/trails/dinh-ban-co.jpg', siteUrl)

  return {
    title,
    description,
    canonical,
    robots: 'index, follow',
    ogType: 'website',
    ogImage,
    preloadImage: getPreloadAsset('/images/trails/dinh-ban-co.jpg'),
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: 'Tuyến trekking bán đảo Sơn Trà',
        description,
        url: canonical,
      },
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        itemListElement: tours.map((tour, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name: tour.title,
          url: `${siteUrl}/tour/${tour.slug}`,
        })),
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'Tuyến trekking', item: canonical },
        ],
      },
    ],
  }
}

export function buildTourDetailSeo(tour, siteUrl = getSiteUrl()) {
  if (!tour) {
    return buildNoIndexSeo(
      {
        title: 'Không tìm thấy tour | Sơn Trà REloop',
        description: 'Tuyến trekking bạn tìm kiếm hiện không khả dụng.',
        path: '/tour',
      },
      siteUrl
    )
  }

  const canonical = `${siteUrl}/tour/${tour.slug}`
  const resolvedImage = resolveTrailImage(tour)
  const ogImage = toAbsoluteUrl(resolvedImage.src, siteUrl)
  const title = tour.seoTitle || `${tour.title} | Sơn Trà REloop`
  const description = tour.seoDescription || tour.summary || tour.description

  const productSchema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: tour.title,
    description,
    image: [ogImage],
    brand: {
      '@type': 'Organization',
      name: tour.vendor_name || 'Sơn Trà REloop',
    },
    offers: {
      '@type': 'Offer',
      url: canonical,
      priceCurrency: 'VND',
      price: String(Number(tour.price || 0)),
      availability: 'https://schema.org/InStock',
    },
  }

  if (Number(tour.total_reviews || 0) > 0 && Number(tour.avg_rating || 0) > 0) {
    productSchema.aggregateRating = {
      '@type': 'AggregateRating',
      ratingValue: String(tour.avg_rating),
      reviewCount: String(tour.total_reviews),
    }
  }

  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'TouristTrip',
      name: tour.title,
      description,
      touristType: tour.tour_type_label || 'Du khách yêu thiên nhiên',
      url: canonical,
      image: ogImage,
      provider: {
        '@type': 'Organization',
        name: tour.vendor_name || 'Sơn Trà REloop',
      },
      offers: {
        '@type': 'Offer',
        priceCurrency: 'VND',
        price: String(Number(tour.price || 0)),
        availability: 'https://schema.org/InStock',
      },
    },
    productSchema,
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${siteUrl}/` },
        { '@type': 'ListItem', position: 2, name: 'Tuyến trekking', item: `${siteUrl}/tour` },
        { '@type': 'ListItem', position: 3, name: tour.title, item: canonical },
      ],
    },
  ]

  if (Array.isArray(tour.faqs) && tour.faqs.length > 0) {
    jsonLd.push({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: tour.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    })
  }

  return {
    title,
    description,
    canonical,
    robots: 'index, follow',
    ogType: 'website',
    ogImage,
    preloadImage: getPreloadAsset(resolvedImage.src),
    jsonLd,
  }
}

export function buildPartnerSeo(siteUrl = getSiteUrl()) {
  const canonical = `${siteUrl}/partner`
  const title = 'Cổng đối tác lữ hành & bảo tồn | Sơn Trà REloop'
  const description =
    'Kết nối đơn vị lữ hành, hướng dẫn viên và làng nghề bản địa với cộng đồng du lịch sinh thái bán đảo Sơn Trà. Chuẩn hóa tuyến GPS và minh bạch 10% quỹ bảo tồn ESG.'
  const ogImage = toAbsoluteUrl('/images/landing/card-use-modes.png', siteUrl)

  return {
    title,
    description,
    canonical,
    robots: 'index, follow',
    ogType: 'website',
    ogImage,
    preloadImage: getPreloadAsset('/images/landing/card-use-modes.png'),
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        name: title,
        description,
        url: canonical,
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Trang chủ', item: `${siteUrl}/` },
          { '@type': 'ListItem', position: 2, name: 'Cổng đối tác', item: canonical },
        ],
      },
    ],
  }
}

export function buildNoIndexSeo(
  { title = 'Sơn Trà REloop', description = 'Nền tảng du lịch sinh thái bán đảo Sơn Trà.', path = '' } = {},
  siteUrl = getSiteUrl()
) {
  return {
    title,
    description,
    canonical: path ? `${siteUrl}${path.startsWith('/') ? path : `/${path}`}` : `${siteUrl}/`,
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImage: toAbsoluteUrl('/images/landing/hero-sontra.png', siteUrl),
    jsonLd: [],
  }
}
