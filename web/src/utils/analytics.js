const MEASUREMENT_ID =
  typeof import.meta !== 'undefined' ? import.meta.env?.VITE_GA_MEASUREMENT_ID || '' : ''

export function initAnalytics() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return
  const id = String(MEASUREMENT_ID).trim()
  if (!id) return

  if (!window.dataLayer) {
    window.dataLayer = []
  }
  if (typeof window.gtag !== 'function') {
    window.gtag = function gtag() {
      window.dataLayer.push(arguments)
    }
    window.gtag('js', new Date())
    window.gtag('config', id, { send_page_view: false })
  }

  const existing = document.querySelector(`script[src*="googletagmanager.com/gtag/js?id=${id}"]`)
  if (!existing) {
    const script = document.createElement('script')
    script.async = true
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`
    document.head.appendChild(script)
  }
}

function sendEvent(name, params = {}) {
  if (typeof window === 'undefined' || typeof window.gtag !== 'function') return
  if (!String(MEASUREMENT_ID).trim()) return
  window.gtag('event', name, params)
}

export function trackPageView(path, title) {
  if (typeof window === 'undefined') return
  sendEvent('page_view', {
    page_path: path,
    page_location: window.location.href,
    page_title: title || document.title,
  })
}

export function trackTourListView(tours = []) {
  sendEvent('view_item_list', {
    item_list_name: 'Tuyến trekking Sơn Trà',
    items: tours.slice(0, 10).map((tour, idx) => ({
      item_id: String(tour.id || tour.slug),
      item_name: tour.title,
      price: Number(tour.price || 0),
      index: idx + 1,
    })),
  })
}

export function trackTourView(tour) {
  if (!tour) return
  sendEvent('view_item', {
    currency: 'VND',
    value: Number(tour.price || 0),
    items: [
      {
        item_id: String(tour.id || tour.slug),
        item_name: tour.title,
        item_category: tour.difficulty_label || tour.difficulty_level || 'trekking',
        price: Number(tour.price || 0),
      },
    ],
  })
}

export function trackBeginBooking(tour, schedule = null) {
  if (!tour) return
  sendEvent('begin_checkout', {
    currency: 'VND',
    value: Number(schedule?.price ?? tour.price ?? 0),
    items: [
      {
        item_id: String(tour.id || tour.slug),
        item_name: tour.title,
        price: Number(schedule?.price ?? tour.price ?? 0),
        quantity: 1,
      },
    ],
  })
}

export function trackBookingComplete(receipt, tour) {
  if (!receipt) return
  sendEvent('purchase', {
    transaction_id: String(receipt.order_code || receipt.order_id || Date.now()),
    currency: 'VND',
    value: Number(receipt.total_amount ?? receipt.final_amount ?? tour?.price ?? 0),
    items: [
      {
        item_id: String(tour?.id || tour?.slug || receipt.tour_id || 'tour'),
        item_name: tour?.title || receipt.tour_title || 'Tour trekking Sơn Trà',
        price: Number(tour?.price || receipt.total_amount || 0),
        quantity: Number(receipt.total_participants || 1),
      },
    ],
  })
}
