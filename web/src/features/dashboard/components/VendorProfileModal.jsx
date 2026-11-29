import React from "react";
import { BadgeCheck, Mail, Phone, Star, X } from "lucide-react";

export default function VendorProfileModal({ vendor, onClose }) {
  if (!vendor) return null;

  const initials = (vendor.vendor_name || "ĐV")
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div
      className="sr-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vendor-profile-modal-title"
      onClick={onClose}
    >
      <div
        className="sr-modal-panel max-w-md"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-center justify-between border-b border-[var(--sr-border)] px-5 py-4">
          <h2 id="vendor-profile-modal-title" className="sr-h2 m-0">
            Hồ sơ đơn vị cung cấp
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hồ sơ đơn vị"
            className="sr-btn sr-btn-sm sr-btn-secondary"
          >
            <X size={16} />
          </button>
        </header>

        <div className="p-5 flex flex-col gap-4">
          <div className="flex items-center gap-3.5">
            {vendor.vendor_logo_url ? (
              <img
                src={vendor.vendor_logo_url}
                alt={vendor.vendor_name}
                className="w-14 h-14 rounded-2xl object-cover border border-[var(--sr-border)] shrink-0"
              />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-[var(--sr-accent-soft)] text-[var(--sr-accent)] font-bold text-lg flex items-center justify-center shrink-0">
                {initials}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-[var(--sr-text-primary)] m-0">
                  {vendor.vendor_name || "Đơn vị tổ chức"}
                </h3>
                {vendor.vendor_verified && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-xs font-medium text-emerald-700">
                    <BadgeCheck size={13} aria-hidden="true" />
                    <span>Đã xác minh</span>
                  </span>
                )}
              </div>
              <div className="mt-1 flex items-center gap-1.5 text-xs text-[var(--sr-text-muted)]">
                <Star size={13} className="text-amber-500 fill-amber-400" aria-hidden="true" />
                {Number(vendor.vendor_total_reviews || 0) > 0 ? (
                  <span>
                    {Number(vendor.vendor_rating || 0).toFixed(1)} / 5.0 ({vendor.vendor_total_reviews} đánh giá)
                  </span>
                ) : (
                  <span>Đối tác lữ hành Sơn Trà ReLoop</span>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-page)] p-3.5 flex flex-col gap-2 text-sm">
            {vendor.vendor_phone && (
              <div className="flex items-center gap-2 text-[var(--sr-text-secondary)]">
                <Phone size={14} className="text-[var(--sr-accent)] shrink-0" aria-hidden="true" />
                <span>{vendor.vendor_phone}</span>
              </div>
            )}
            {vendor.vendor_email && (
              <div className="flex items-center gap-2 text-[var(--sr-text-secondary)]">
                <Mail size={14} className="text-[var(--sr-accent)] shrink-0" aria-hidden="true" />
                <span>{vendor.vendor_email}</span>
              </div>
            )}
            {!vendor.vendor_phone && !vendor.vendor_email && (
              <p className="text-xs text-[var(--sr-text-muted)] m-0">
                Đơn vị đã được Ban Quản Lý Sơn Trà kiểm duyệt hồ sơ pháp lý và an toàn tuyến trekking.
              </p>
            )}
          </div>
        </div>

        <footer className="flex justify-end border-t border-[var(--sr-border)] bg-[var(--sr-bg-page)] px-5 py-3">
          <button type="button" onClick={onClose} className="sr-btn sr-btn-primary">
            Đóng
          </button>
        </footer>
      </div>
    </div>
  );
}
