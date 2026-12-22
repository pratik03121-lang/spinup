"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Brand } from "@/components/brand";
import { ArrowUpRight, Close, MenuIcon, Phone } from "@/components/icons";
import { TrackedLink } from "@/components/tracked-link";

type NavLink = {
  label: string;
  href: string;
};

type MobileNavProps = {
  links: NavLink[];
  brandName: string;
  brandMeta: string;
  reserveHref?: string;
  reserveLabel?: string;
  phoneHref?: string;
  phoneLabel?: string;
};

export function MobileNav({
  links,
  brandName,
  brandMeta,
  reserveHref,
  reserveLabel = "Reserve",
  phoneHref,
  phoneLabel,
}: MobileNavProps) {
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!open) return;

    const bodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const firstLink = panelRef.current?.querySelector<HTMLElement>("a, button");
    firstLink?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        return;
      }

      if (event.key !== "Tab" || !panelRef.current) return;

      const focusable = [
        ...panelRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), summary, [tabindex]:not([tabindex="-1"])',
        ),
      ].filter((element) => element.offsetParent !== null);

      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = bodyOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      triggerRef.current?.focus();
    };
  }, [open]);

  const dialog = open ? (
    <div
      className="mobile-menu"
      id="mobile-menu"
      role="dialog"
      aria-modal="true"
      aria-label="Site navigation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) setOpen(false);
      }}
    >
      <div className="mobile-menu__panel" ref={panelRef}>
        <div className="mobile-menu__head">
          <Brand name={brandName} meta={brandMeta} variant="location" />
          <button
            type="button"
            className="icon-button"
            onClick={() => setOpen(false)}
            aria-label="Close navigation"
          >
            <Close size={20} />
          </button>
        </div>

        <nav className="mobile-menu__links" aria-label="Mobile navigation">
          {links.map((link, index) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="mobile-menu__link"
            >
              <span className="mobile-menu__index">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span>{link.label}</span>
              <ArrowUpRight size={18} />
            </a>
          ))}
        </nav>

        <div className="mobile-menu__actions">
          {reserveHref && (
            <TrackedLink
              href={reserveHref}
              className="button button--primary"
              event="reservation_click"
              eventParams={{ location_name: brandName, placement: "mobile_menu" }}
              onClick={() => setOpen(false)}
            >
              {reserveLabel}
              <ArrowUpRight size={16} />
            </TrackedLink>
          )}
          {phoneHref && (
            <TrackedLink
              href={phoneHref}
              className="button button--outline"
              event="call_click"
              eventParams={{ location_name: brandName, placement: "mobile_menu" }}
              onClick={() => setOpen(false)}
            >
              <Phone size={16} />
              {phoneLabel ?? "Call"}
            </TrackedLink>
          )}
        </div>

        <p className="mobile-menu__foot">
          {brandMeta} · Built on SPINUP
        </p>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="nav-toggle"
        aria-expanded={open}
        aria-controls="mobile-menu"
        onClick={() => setOpen(true)}
      >
        <MenuIcon size={18} />
        <span>Menu</span>
      </button>
      {mounted && dialog ? createPortal(dialog, document.body) : null}
    </>
  );
}
