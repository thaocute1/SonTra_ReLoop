import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { PUBLIC_TOURS_CATALOG, enrichTourWithSeoContent, mergePublicTours } from '../src/data/publicToursCatalog.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const WEB_ROOT = path.resolve(__dirname, '..')
const DIST_DIR = path.join(WEB_ROOT, 'dist')
const PUBLIC_DIR = path.join(WEB_ROOT, 'public')
const SSR_DIR = path.join(WEB_ROOT, '.ssr-build')

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function escapeJsonLd(obj) {
  return JSON.stringify(obj).replace(/</g, '\\u003c')
}

async function loadEnv() {
  const env = { ...process.env }
  const envPath = path.join(WEB_ROOT, '.env')
  try {
    const content = await fs.readFile(envPath, 'utf8')
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const eqIdx = trimmed.indexOf('=')
      if (eqIdx === -1) continue
      const key = trimmed.slice(0, eqIdx).trim()
      let val = trimmed.slice(eqIdx + 1).trim()
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1)
      }
      if (!env[key]) env[key] = val
    }
  } catch {
    // .env is optional
  }
  return env
}

async function fetchLiveTours(apiBaseUrl) {
  if (!apiBaseUrl) return null
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 2500)
  try {
    const cleanBase = apiBaseUrl.replace(/\/+$/, '')
    const res = await fetch(`${cleanBase}/tours/`, { signal: controller.signal })
    if (!res.ok) return null
    const json = await res.json()
    const list = json?.status === 'success' ? json.data : json
    return Array.isArray(list) && list.length > 0 ? list : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

function buildHeadTags(seo, { gaId, gscToken }) {
  const lines = [
    `<title>${escapeHtml(seo.title)}</title>`,
    `<meta name="description" content="${escapeHtml(seo.description)}" />`,
    `<meta name="robots" content="${escapeHtml(seo.robots || 'index, follow')}" />`,
  ]

  if (seo.robots !== 'noindex, nofollow' && seo.canonical) {
    lines.push(`<link rel="canonical" href="${escapeHtml(seo.canonical)}" />`)
  }

  lines.push(
    `<meta property="og:type" content="${escapeHtml(seo.ogType || 'website')}" />`,
    `<meta property="og:site_name" content="Sơn Trà REloop" />`,
    `<meta property="og:locale" content="vi_VN" />`,
    `<meta property="og:title" content="${escapeHtml(seo.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(seo.description)}" />`
  )

  if (seo.canonical) {
    lines.push(`<meta property="og:url" content="${escapeHtml(seo.canonical)}" />`)
  }
  if (seo.ogImage) {
    lines.push(`<meta property="og:image" content="${escapeHtml(seo.ogImage)}" />`)
  }

  lines.push(
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(seo.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(seo.description)}" />`
  )
  if (seo.ogImage) {
    lines.push(`<meta name="twitter:image" content="${escapeHtml(seo.ogImage)}" />`)
  }

  if (seo.preloadImage) {
    lines.push(`<link rel="preload" as="image" href="${escapeHtml(seo.preloadImage)}" fetchpriority="high" />`)
  }

  if (gscToken) {
    lines.push(`<meta name="google-site-verification" content="${escapeHtml(gscToken)}" />`)
  }

  if (gaId) {
    const safeGaId = encodeURIComponent(gaId)
    lines.push(
      `<script async src="https://www.googletagmanager.com/gtag/js?id=${safeGaId}"></script>`,
      `<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config',${JSON.stringify(gaId)},{send_page_view:false});</script>`
    )
  }

  if (Array.isArray(seo.jsonLd)) {
    for (const entry of seo.jsonLd) {
      lines.push(`<script type="application/ld+json" data-seo-jsonld="true">${escapeJsonLd(entry)}</script>`)
    }
  }

  return lines.join('\n    ')
}

function injectIntoTemplate(template, { routePath, html, seo, gaId, gscToken }) {
  const seoHead = buildHeadTags(seo, { gaId, gscToken })
  let output = template.replace(
    /<!--seo-head-start-->[\s\S]*?<!--seo-head-end-->/,
    `<!--seo-head-start-->\n    ${seoHead}\n    <!--seo-head-end-->`
  )
  output = output.replace(
    '<div id="root"><!--app-html--></div>',
    `<div id="root" data-prerendered-path="${escapeHtml(routePath)}">${html}</div>`
  )
  return output
}

async function writeRouteHtml(relFilePath, htmlContent) {
  const targetPath = path.join(DIST_DIR, relFilePath)
  await fs.mkdir(path.dirname(targetPath), { recursive: true })
  await fs.writeFile(targetPath, htmlContent, 'utf8')
}

function buildRobotsTxt(siteUrl) {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /dashboard/',
    'Disallow: /admin/',
    'Disallow: /bql-portal/',
    'Disallow: /staff/',
    'Disallow: /vendor/',
    'Disallow: /partner/dashboard',
    'Disallow: /partner/bookings',
    'Disallow: /partner/experiences',
    'Disallow: /partner/inbox',
    'Disallow: /partner/assistant',
    'Disallow: /payment/',
    '',
    `Sitemap: ${siteUrl}/sitemap.xml`,
    '',
  ].join('\n')
}

function formatLastMod(value) {
  const date = value ? new Date(value) : new Date()
  if (Number.isNaN(date.getTime())) return new Date().toISOString().slice(0, 10)
  return date.toISOString().slice(0, 10)
}

function buildSitemapXml(siteUrl, tours) {
  const today = new Date().toISOString().slice(0, 10)
  const urls = [
    { loc: `${siteUrl}/`, lastmod: today },
    { loc: `${siteUrl}/tour`, lastmod: today },
    { loc: `${siteUrl}/partner`, lastmod: today },
    ...tours.map((tour) => ({
      loc: `${siteUrl}/tour/${encodeURIComponent(tour.slug)}`,
      lastmod: formatLastMod(tour.updated_at),
    })),
  ]

  const entries = urls
    .map(
      (item) =>
        `  <url>\n    <loc>${escapeHtml(item.loc)}</loc>\n    <lastmod>${escapeHtml(item.lastmod)}</lastmod>\n  </url>`
    )
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`
}

async function findSsrEntry() {
  const candidates = ['entry-server.js', 'entry-server.mjs']
  for (const name of candidates) {
    const full = path.join(SSR_DIR, name)
    try {
      await fs.access(full)
      return full
    } catch {
      // try next
    }
  }
  throw new Error(`Could not find SSR bundle in ${SSR_DIR}`)
}

async function main() {
  const env = await loadEnv()
  const siteUrl = String(env.VITE_SITE_URL || 'https://sontrareloop.vn').trim().replace(/\/+$/, '')
  const gaId = String(env.VITE_GA_MEASUREMENT_ID || '').trim()
  const gscToken = String(env.VITE_GSC_VERIFICATION || '').trim()

  const template = await fs.readFile(path.join(DIST_DIR, 'index.html'), 'utf8')
  const liveTours = await fetchLiveTours(env.VITE_API_BASE_URL)
  const mergedLive = mergePublicTours(liveTours || PUBLIC_TOURS_CATALOG)
  const seenSlugs = new Set(mergedLive.map((t) => t.slug))
  const tours = [
    ...mergedLive,
    ...PUBLIC_TOURS_CATALOG.filter((t) => !seenSlugs.has(t.slug)).map((t, i) =>
      enrichTourWithSeoContent(t, i)
    ),
  ]

  const entryPath = await findSsrEntry()
  const { render } = await import(pathToFileURL(entryPath).href)

  const routesToPrerender = [
    { routePath: '/', file: 'index.html', tour: null },
    { routePath: '/tour', file: path.join('tour', 'index.html'), tour: null },
    { routePath: '/partner', file: path.join('partner', 'index.html'), tour: null },
    ...tours.map((tour) => ({
      routePath: `/tour/${tour.slug}`,
      file: path.join('tour', tour.slug, 'index.html'),
      tour,
    })),
    { routePath: '/404', file: '404.html', tour: null },
  ]

  for (const item of routesToPrerender) {
    const { html, seo } = render(item.routePath, { tours, tour: item.tour, siteUrl })
    const finalHtml = injectIntoTemplate(template, {
      routePath: item.routePath,
      html,
      seo,
      gaId,
      gscToken,
    })
    await writeRouteHtml(item.file, finalHtml)
    console.log(`Prerendered ${item.routePath} -> dist/${item.file.replace(/\\/g, '/')}`)
  }

  const robotsTxt = buildRobotsTxt(siteUrl)
  const sitemapXml = buildSitemapXml(siteUrl, tours)

  await fs.writeFile(path.join(DIST_DIR, 'robots.txt'), robotsTxt, 'utf8')
  await fs.writeFile(path.join(PUBLIC_DIR, 'robots.txt'), robotsTxt, 'utf8')
  await fs.writeFile(path.join(DIST_DIR, 'sitemap.xml'), sitemapXml, 'utf8')
  await fs.writeFile(path.join(PUBLIC_DIR, 'sitemap.xml'), sitemapXml, 'utf8')

  await fs.rm(SSR_DIR, { recursive: true, force: true })
  console.log(`Generated robots.txt and sitemap.xml (${tours.length + 3} URLs)`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
