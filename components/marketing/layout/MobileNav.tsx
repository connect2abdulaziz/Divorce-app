"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { NAV_LINKS, SERVICES_DROPDOWN_ITEMS } from "@/lib/marketing/content";
import { useMarketingSession } from "@/components/marketing/hooks/useMarketingSession";
import { PrimaryButton } from "../ui/PrimaryButton";
import { Icon } from "../ui/Icon";

export function MobileNav({
  open,
  onClose,
  onStart,
  onSignIn,
}: {
  open: boolean;
  onClose: () => void;
  onStart: (helpPreference?: string | null) => void;
  onSignIn: () => void;
}) {
  const { isAuthed, ready } = useMarketingSession();
  const [servicesOpen, setServicesOpen] = useState(false);

  useEffect(() => {
    if (!open) setServicesOpen(false);
  }, [open]);

  return (
    <>
      <button
        type="button"
        className={open ? "mobile-nav-backdrop is-open" : "mobile-nav-backdrop"}
        aria-label="Close navigation"
        aria-hidden={!open}
        tabIndex={open ? 0 : -1}
        onClick={onClose}
      />
      <nav
        id="mobile-nav"
        className={open ? "mobile-nav is-open" : "mobile-nav"}
        aria-label="Mobile navigation"
        aria-hidden={!open}
        {...(!open ? { inert: true } : {})}
      >
        <div className="mobile-nav__scroll">
          <div className="mobile-nav-services">
            <button
              type="button"
              className="mobile-nav-services__trigger mobile-nav__link"
              aria-expanded={servicesOpen}
              onClick={() => setServicesOpen((current) => !current)}
            >
              <span>Services</span>
              <Icon name={servicesOpen ? "chevronUp" : "chevronDown"} size={14} />
            </button>
            <div className="mobile-nav-services__panel" hidden={!servicesOpen}>
              {SERVICES_DROPDOWN_ITEMS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="mobile-nav-services__link"
                  onClick={() => {
                    setServicesOpen(false);
                    onClose();
                  }}
                >
                  {item.title}
                </Link>
              ))}
            </div>
          </div>
          {NAV_LINKS.map((link) => (
            <a key={link.href} className="mobile-nav__link" href={link.href} onClick={onClose}>
              {link.label}
            </a>
          ))}
          {ready && isAuthed ? (
            <Link className="mobile-nav__link" href="/dashboard" onClick={onClose}>
              Dashboard
            </Link>
          ) : (
            <button className="mobile-nav__link" type="button" onClick={onSignIn}>
              Sign In
            </button>
          )}
        </div>
        <div className="mobile-nav__footer">
          <PrimaryButton
            className="mobile-nav__cta marketing-cta-primary"
            onClick={() => {
              onClose();
              onStart();
            }}
          >
            Start my divorce
          </PrimaryButton>
        </div>
      </nav>
    </>
  );
}