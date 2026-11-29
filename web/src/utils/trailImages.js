const LOCAL_TRAIL_IMAGES = [
  "/images/trails/dinh-ban-co.jpg",
  "/images/trails/bai-bac.jpg",
  "/images/trails/mui-nghe.jpg",
];

const GENERIC_STOCK_PATTERNS = [
  "images.unsplash.com/photo-1544735716-392fe2489ffa",
  "images.unsplash.com/photo-1596422846543-75c6fc197f07",
  "images.unsplash.com/photo-1448375240586-882707db888b",
  "images.unsplash.com/photo-1507525428034-b723cf961d3e",
];

export function resolveTrailFallback(tour, index = 0) {
  const haystack = `${tour?.title || ""} ${tour?.slug || ""}`.toLowerCase();
  if (
    haystack.includes("bãi bắc") ||
    haystack.includes("bai-bac") ||
    haystack.includes("cây đa") ||
    haystack.includes("cay-da")
  ) {
    return "/images/trails/bai-bac.jpg";
  }
  if (
    haystack.includes("mũi nghê") ||
    haystack.includes("mui-nghe") ||
    haystack.includes("bình minh") ||
    haystack.includes("san hô") ||
    haystack.includes("bãi nam")
  ) {
    return "/images/trails/mui-nghe.jpg";
  }
  if (
    haystack.includes("bàn cờ") ||
    haystack.includes("bản cờ") ||
    haystack.includes("ban-co") ||
    haystack.includes("tiên sa")
  ) {
    return "/images/trails/dinh-ban-co.jpg";
  }
  return LOCAL_TRAIL_IMAGES[index % LOCAL_TRAIL_IMAGES.length];
}

export function resolveTrailImage(tour, index = 0) {
  const rawUrl = tour?.cover_image_url;
  const fallback = resolveTrailFallback(tour, index);
  const isGenericStock =
    !rawUrl ||
    GENERIC_STOCK_PATTERNS.some((pattern) => String(rawUrl).includes(pattern));
  if (isGenericStock) {
    return { src: fallback, fallback };
  }
  return { src: rawUrl, fallback };
}
