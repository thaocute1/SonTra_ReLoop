import React, { useEffect, useState } from 'react'
import imageManifest from '../../data/imageManifest.json'

/**
 * Renders responsive WebP/AVIF <picture> when a local manifest entry exists,
 * declares intrinsic width/height to avoid CLS, and sets priority vs lazy loading.
 */
export default function OptimizedImage({
  src,
  fallbackSrc = '',
  alt = '',
  className = '',
  pictureClassName = '',
  width,
  height,
  priority = false,
  sizes = '100vw',
  style,
  onError,
  ...rest
}) {
  const [currentSrc, setCurrentSrc] = useState(src)

  useEffect(() => {
    setCurrentSrc(src)
  }, [src])

  const entry = currentSrc ? imageManifest[currentSrc] : null
  const resolvedWidth = width ?? entry?.width
  const resolvedHeight = height ?? entry?.height
  const loading = priority ? 'eager' : 'lazy'
  const fetchPriorityAttr = priority ? 'high' : undefined

  const handleError = (event) => {
    if (fallbackSrc && currentSrc !== fallbackSrc) {
      setCurrentSrc(fallbackSrc)
    }
    if (onError) {
      onError(event)
    }
  }

  const imgProps = {
    src: currentSrc || fallbackSrc,
    alt,
    className,
    width: resolvedWidth,
    height: resolvedHeight,
    loading,
    decoding: 'async',
    ...(fetchPriorityAttr ? { fetchpriority: fetchPriorityAttr } : {}),
    style,
    onError: handleError,
    ...rest,
  }

  if (entry) {
    return (
      <picture className={pictureClassName || 'contents'}>
        {entry.avif && <source type="image/avif" srcSet={entry.avif} sizes={sizes} />}
        {entry.webp && <source type="image/webp" srcSet={entry.webp} sizes={sizes} />}
        <img {...imgProps} />
      </picture>
    )
  }

  return <img {...imgProps} />
}
