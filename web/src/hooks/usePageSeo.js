import { useEffect } from 'react'

function upsertMeta(attrName, attrValue, content) {
  if (typeof document === 'undefined') return
  let el = document.head.querySelector(`meta[${attrName}="${attrValue}"]`)
  if (!content) {
    if (el) el.remove()
    return
  }
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attrName, attrValue)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function upsertCanonical(href) {
  if (typeof document === 'undefined') return
  let link = document.head.querySelector('link[rel="canonical"]')
  if (!href) {
    if (link) link.remove()
    return
  }
  if (!link) {
    link = document.createElement('link')
    link.setAttribute('rel', 'canonical')
    document.head.appendChild(link)
  }
  link.setAttribute('href', href)
}

export function usePageSeo(seo) {
  const serialized = seo ? JSON.stringify(seo) : ''

  useEffect(() => {
    if (typeof document === 'undefined' || !seo) return

    if (seo.title) {
      document.title = seo.title
    }
    upsertMeta('name', 'description', seo.description || '')
    upsertMeta('name', 'robots', seo.robots || 'index, follow')
    upsertCanonical(seo.canonical || '')

    upsertMeta('property', 'og:type', seo.ogType || 'website')
    upsertMeta('property', 'og:site_name', 'Sơn Trà REloop')
    upsertMeta('property', 'og:locale', 'vi_VN')
    upsertMeta('property', 'og:title', seo.title || '')
    upsertMeta('property', 'og:description', seo.description || '')
    upsertMeta('property', 'og:url', seo.canonical || '')
    upsertMeta('property', 'og:image', seo.ogImage || '')

    upsertMeta('name', 'twitter:card', 'summary_large_image')
    upsertMeta('name', 'twitter:title', seo.title || '')
    upsertMeta('name', 'twitter:description', seo.description || '')
    upsertMeta('name', 'twitter:image', seo.ogImage || '')

    const existingScripts = document.head.querySelectorAll('script[data-seo-jsonld="true"]')
    existingScripts.forEach((node) => node.remove())

    if (Array.isArray(seo.jsonLd)) {
      seo.jsonLd.forEach((entry) => {
        const script = document.createElement('script')
        script.type = 'application/ld+json'
        script.setAttribute('data-seo-jsonld', 'true')
        script.textContent = JSON.stringify(entry)
        document.head.appendChild(script)
      })
    }
  }, [serialized])
}

export default usePageSeo
