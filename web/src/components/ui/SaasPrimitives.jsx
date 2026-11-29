import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown } from "lucide-react";

/**
 * Custom ARIA Listbox dropdown (replaces native <select> with full keyboard support).
 */
export function SaasSelect({ label, value, options, onChange, className = "" }) {
  const [open, setOpen] = useState(false);
  const [focusIdx, setFocusIdx] = useState(() =>
    Math.max(0, options.findIndex((opt) => opt.value === value))
  );
  const [menuStyle, setMenuStyle] = useState(null);
  const wrapRef = useRef(null);
  const menuRef = useRef(null);
  const listId = useId();

  const selectedOption = options.find((opt) => opt.value === value) || options[0];

  useEffect(() => {
    const handleOutside = (event) => {
      const inWrap = wrapRef.current && wrapRef.current.contains(event.target);
      const inMenu = menuRef.current && menuRef.current.contains(event.target);
      if (!inWrap && !inMenu) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  useLayoutEffect(() => {
    if (!open || !wrapRef.current) return undefined;
    const updatePosition = () => {
      if (!wrapRef.current) return;
      const rect = wrapRef.current.getBoundingClientRect();
      const estimatedMenuHeight = Math.min(260, options.length * 36 + 12);
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      const openUpward = spaceBelow < estimatedMenuHeight && spaceAbove > spaceBelow;
      setMenuStyle({
        position: "fixed",
        left: `${rect.left}px`,
        minWidth: `${rect.width}px`,
        maxHeight: "260px",
        overflowY: "auto",
        zIndex: 9999,
        ...(openUpward
          ? { top: "auto", bottom: `${window.innerHeight - rect.top + 4}px` }
          : { top: `${rect.bottom + 4}px`, bottom: "auto" }),
      });
    };
    updatePosition();
    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, options.length]);

  const handleKeyDown = (event) => {
    if (!open && ["ArrowDown", "ArrowUp", "Enter", " "].includes(event.key)) {
      event.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;

    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      setFocusIdx((prev) => (prev + 1) % options.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setFocusIdx((prev) => (prev - 1 + options.length) % options.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      setFocusIdx(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setFocusIdx(options.length - 1);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const chosen = options[focusIdx];
      if (chosen) {
        onChange(chosen.value);
        setOpen(false);
      }
    }
  };

  return (
    <div ref={wrapRef} className={`sr-select-wrap ${open ? "is-open" : ""} ${className}`}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={label}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className="sr-select-trigger"
      >
        <span>{label ? `${label}: ${selectedOption?.label}` : selectedOption?.label}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <ul
            ref={menuRef}
            id={listId}
            role="listbox"
            aria-label={label}
            style={menuStyle || { position: "fixed", visibility: "hidden", zIndex: 9999 }}
            className="sr-select-menu motion-popover-enter"
          >
            {options.map((opt, idx) => {
              const isSelected = opt.value === value;
              return (
                <li
                  key={opt.value}
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setFocusIdx(idx)}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={`sr-select-option ${isSelected ? "is-selected" : ""} ${
                    focusIdx === idx ? "is-focused" : ""
                  }`}
                >
                  <span>{opt.label}</span>
                  {isSelected && <Check size={14} aria-hidden="true" />}
                </li>
              );
            })}
          </ul>,
          document.body
        )}
    </div>
  );
}

/**
 * Editorial page header with prominent display title and optional actions.
 */
export function PageHeader({ title, subtitle, actions }) {
  return (
    <header className="sr-page-header">
      <div className="sr-page-titles">
        <h1 className="sr-h1">{title}</h1>
        {subtitle && <p className="sr-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

/**
 * Floating tooltip rendered next to collapsed sidebar rail icons.
 */
export function SidebarRailTooltip({ tooltip }) {
  if (!tooltip) return null;
  return (
    <div
      role="tooltip"
      className="sr-rail-tooltip"
      style={{ top: `${tooltip.top}px`, left: `${tooltip.left}px` }}
    >
      {tooltip.label}
    </div>
  );
}
