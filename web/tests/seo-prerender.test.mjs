import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { PUBLIC_TOURS_CATALOG } from '../src/data/publicToursCatalog.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const WEB_ROOT = path.resolve(__dirname, '..')
const DIST_DIR = path.join(WEB_ROOT, 'dist')

function extractMeta(html, attrName, attrValue) {
  const escaped = attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re1 = new RegExp(`<meta[^>]+${attrName}="${escaped}"[^>]+content="([^"]*)"`, 'i')
  const re2 = new RegExp(`<meta[^>]+content="([^"]*)"[^>]+${attrName}="${escaped}"`, 'i')
  return html.match(re1)?.[1] ?? html.match(re2)?.[1] ?? null
}

function extractTitle(html) {
  return html.match(/<title>([^<]*)<\/title>/i)?.[1] ?? null
}

function extractCanonical(html) {
  return html.match(/<link[^>]+rel="canonical"[^>]+href="([^"]*)"/i)?.[1] ?? null
}

function extractJsonLd(html) {
  const matches = [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)]
  return matches.map((m) => JSON.parse(m[1]))
}

test('prerendered public pages exist with real SSR HTML and unique SEO metadata', async () => {
  const pages = [
    { file: 'index.html', route: '/' },
    { file: 'tour/index.html', route: '/tour' },
    { file: 'partner/index.html', route: '/partner' },
    ...PUBLIC_TOURS_CATALOG.map((tour) => ({
      file: path.join('tour', tour.slug, 'index.html'),
      route: `/tour/${tour.slug}`,
      tour,
    })),
  ]

  const titles = new Set()
  const descriptions = new Set()

  for (const page of pages) {
    const html = await fs.readFile(path.join(DIST_DIR, page.file), 'utf8')
    assert.ok(html.includes(`data-prerendered-path="${page.route}"`), `${page.file} should mark prerendered path`)
    assert.ok(!html.includes('<!--app-html-->'), `${page.file} should replace app-html placeholder`)
    assert.match(html, /<h1[\s>]/i, `${page.file} should render an H1 heading`)

    const title = extractTitle(html)
    const description = extractMeta(html, 'name', 'description')
    const canonical = extractCanonical(html)
    const robots = extractMeta(html, 'name', 'robots')

    assert.ok(title && title.length > 10, `${page.file} should have non-empty title`)
    assert.ok(description && description.length > 30, `${page.file} should have meta description`)
    assert.ok(canonical && canonical.startsWith('https://'), `${page.file} should have canonical URL`)
    assert.equal(robots, 'index, follow', `${page.file} should be indexable`)

    assert.ok(extractMeta(html, 'property', 'og:title'), `${page.file} missing og:title`)
    assert.ok(extractMeta(html, 'property', 'og:description'), `${page.file} missing og:description`)
    assert.ok(extractMeta(html, 'property', 'og:image'), `${page.file} missing og:image`)
    assert.ok(extractMeta(html, 'property', 'og:url'), `${page.file} missing og:url`)

    assert.ok(!titles.has(title), `Duplicate title detected: ${title}`)
    assert.ok(!descriptions.has(description), `Duplicate description detected: ${description}`)
    titles.add(title)
    descriptions.add(description)

    const jsonLd = extractJsonLd(html)
    assert.ok(jsonLd.length >= 1, `${page.file} should contain JSON-LD`)
  }
})

test('landing page links internally to /tour and individual tour pages', async () => {
  const html = await fs.readFile(path.join(DIST_DIR, 'index.html'), 'utf8')
  assert.ok(html.includes('href="/tour"'), 'Landing page should link to /tour')
  for (const tour of PUBLIC_TOURS_CATALOG) {
    assert.ok(html.includes(`href="/tour/${tour.slug}"`), `Landing page should link to /tour/${tour.slug}`)
  }
})

test('each public tour page has distinct content and TouristTrip/Product/FAQPage JSON-LD', async () => {
  const seenFaqs = new Set()

  for (const tour of PUBLIC_TOURS_CATALOG) {
    const html = await fs.readFile(path.join(DIST_DIR, 'tour', tour.slug, 'index.html'), 'utf8')
    const decodedHtml = html.replace(/&amp;/g, '&')
    assert.ok(decodedHtml.includes(tour.title), `Tour page should include title: ${tour.title}`)
    assert.ok(decodedHtml.includes(tour.meetingPoint), `Tour page should include meetingPoint for ${tour.slug}`)

    const jsonLd = extractJsonLd(html)
    const types = new Set(jsonLd.map((item) => item['@type']))
    assert.ok(types.has('TouristTrip'), `${tour.slug} missing TouristTrip JSON-LD`)
    assert.ok(types.has('Product'), `${tour.slug} missing Product JSON-LD`)
    assert.ok(types.has('BreadcrumbList'), `${tour.slug} missing BreadcrumbList JSON-LD`)
    assert.ok(types.has('FAQPage'), `${tour.slug} missing FAQPage JSON-LD`)

    const firstQuestion = tour.faqs[0].question
    assert.ok(!seenFaqs.has(firstQuestion), `Duplicate FAQ across tours: ${firstQuestion}`)
    seenFaqs.add(firstQuestion)
  }
})

test('404 page is prerendered with noindex and no canonical', async () => {
  const html = await fs.readFile(path.join(DIST_DIR, '404.html'), 'utf8')
  assert.equal(extractMeta(html, 'name', 'robots'), 'noindex, nofollow')
  assert.equal(extractCanonical(html), null)
  assert.match(html, /404/i)
})

test('robots.txt and sitemap.xml expose only public URLs and exclude private portals', async () => {
  const robots = await fs.readFile(path.join(DIST_DIR, 'robots.txt'), 'utf8')
  assert.ok(robots.includes('Disallow: /dashboard/'))
  assert.ok(robots.includes('Disallow: /admin/'))
  assert.ok(robots.includes('Disallow: /vendor/'))
  assert.match(robots, /Sitemap:\s+https?:\/\/.+\/sitemap\.xml/i)

  const sitemap = await fs.readFile(path.join(DIST_DIR, 'sitemap.xml'), 'utf8')
  assert.ok(!sitemap.includes('/dashboard'))
  assert.ok(!sitemap.includes('/admin'))
  assert.ok(!sitemap.includes('/vendor'))
  assert.ok(!sitemap.includes('/login'))
  assert.ok(!sitemap.includes('<priority>'))
  assert.ok(!sitemap.includes('<changefreq>'))
  assert.ok(sitemap.includes('<lastmod>'))
  for (const tour of PUBLIC_TOURS_CATALOG) {
    assert.ok(sitemap.includes(`/tour/${tour.slug}</loc>`), `Sitemap missing /tour/${tour.slug}`)
  }
})

test('optimized WebP and AVIF images exist and are smaller than source images', async () => {
  const targets = [
    'images/landing/hero-sontra.png',
    'images/landing/card-green-points.png',
    'images/landing/card-use-modes.png',
    'images/trails/dinh-ban-co.jpg',
    'images/trails/bai-bac.jpg',
    'images/trails/mui-nghe.jpg',
  ]

  for (const rel of targets) {
    const origPath = path.join(WEB_ROOT, 'public', rel)
    const parsed = path.parse(origPath)
    const webpPath = path.join(parsed.dir, `${parsed.name}.webp`)
    const avifPath = path.join(parsed.dir, `${parsed.name}.avif`)

    const [origStat, webpStat, avifStat] = await Promise.all([
      fs.stat(origPath),
      fs.stat(webpPath),
      fs.stat(avifPath),
    ])
    assert.ok(webpStat.size > 0 && webpStat.size < origStat.size, `${rel} webp should be smaller than original`)
    assert.ok(avifStat.size > 0 && avifStat.size < origStat.size, `${rel} avif should be smaller than original`)
  }
})
