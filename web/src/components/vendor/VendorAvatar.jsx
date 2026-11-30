import React, { useEffect, useState } from 'react';
import { resolveMediaUrl } from '../../utils/mediaUrl';

/**
 * Render a vendor's uploaded brand logo when available, falling back to
 * initial letters if no logo is set or the image fails to load.
 */
export default function VendorAvatar({
  logoUrl,
  brandName = '',
  fallbackText,
  alt,
  className = 'sr-avatar',
  imgClassName,
  fallback,
}) {
  const [failed, setFailed] = useState(false);
  const src = resolveMediaUrl(logoUrl);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt ?? (brandName ? `Logo ${brandName}` : 'Logo đối tác')}
        onError={() => setFailed(true)}
        className={
          imgClassName ||
          `${className} object-cover bg-white border border-[var(--sr-border)]`
        }
      />
    );
  }

  const label = fallbackText || (brandName ? brandName.trim().charAt(0).toUpperCase() : '');

  return (
    <span className={className} aria-hidden="true">
      {fallback || label || 'ĐV'}
    </span>
  );
}
