"use client";

import Link from "@/components/i18n/Link";
import { Button } from "@/components/ui/Button";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useLanguage, useRouter, useUnlocalizedPathname } from "@/lib/i18n";
import { ThemeToggle } from "./ThemeToggle";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { BasketLink } from "./BasketLink";
import type { SiteMenu } from "@/lib/data/available-works";

/** Menu type once the extra pages are in it; the usual size no longer fits. */
const COMPACT_TYPE =
  "font-navigation text-[11px] leading-5 tracking-[0.03em] min-[1400px]:text-xs min-[1400px]:tracking-[0.05em]";

type NavItem = { href: string; label: string; children?: { href: string; label: string }[] };

/** Main menu in the client's order. Available Works and Exhibition Photos
 * appear once the admin has added something to them. */
function navItems(menu: SiteMenu): NavItem[] {
  return [
  { href: "/artists", label: "Artists" },
  { href: "/virtual-gallery", label: "Virtual gallery" },
  ...(menu.hasWorks
      ? [{
          href: "/available-works",
          label: "Available Works",
          children: [
            ...menu.filters.map((f) => ({ href: `/available-works/${f.kind}/${f.slug}`, label: f.label })),
            { href: "/available-works", label: "View All Available Works" },
          ],
        }]
      : []),
  { href: "/collections", label: "Collections" },
  { href: "/exhibitions", label: "Exhibitions" },
  ...(menu.hasPhotos ? [{ href: "/exhibition-photos", label: "Exhibition Photos" }] : []),
  { href: "/journal", label: "Journal" },
  { href: "/press", label: "Press" },
  ];
}

function useScrolled(threshold = 24) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > threshold);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [threshold]);
  return scrolled;
}

export function SiteHeader({ menu }: { menu: SiteMenu }) {
  const nav = navItems(menu);
  // Six items: the standard header. With the extra pages the menu needs
  // smaller type, and starts at a wider screen (xl instead of lg).
  const extended = nav.length > 6;
  const navType = extended ? COMPACT_TYPE : "font-navigation text-navigation";
  const desktopOnly = extended ? "hidden xl:flex" : "hidden lg:flex";
  const mobileOnly = extended ? "xl:hidden" : "lg:hidden";
  const pathname = useUnlocalizedPathname();
  const { user, role, signOut } = useAuth();
  const { t, language } = useLanguage();
  // Longer menu words: sign out becomes a small link under Dashboard.
  const compactAccount = extended && language !== "en";
  const router = useRouter();
  const scrolled = useScrolled();
  // The homepage hero is a dark full-bleed image, so the header stays solid
  // white everywhere rather than turning translucent over it.
  const transparent = false;

  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus();
  }, [searchOpen]);

  // While the mobile menu is open: lock page scroll and let Esc close it.
  useEffect(() => {
    if (!mobileOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMobileOpen(false);
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", onKey);
    };
  }, [mobileOpen]);

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
    setSearchOpen(false);
    setQuery("");
  };

  const shellClass = transparent
    ? "bg-[var(--brand-marfim)]/30 backdrop-blur-xl backdrop-saturate-150 border-b border-[var(--brand-cinza)]/20"
    : "bg-[var(--brand-marfim)]/70 backdrop-blur-xl backdrop-saturate-150 border-b border-[var(--brand-cinza)]/40";

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${shellClass} ${
        // Open mobile menu: the header grows to the full screen so nothing behind shows through.
        mobileOpen
          ? extended
            ? "max-xl:h-[100dvh] max-xl:flex max-xl:flex-col"
            : "max-lg:h-[100dvh] max-lg:flex max-lg:flex-col"
          : ""
      }`}
    >
      <nav
        className={`w-full px-4 sm:px-6 lg:px-8 ${nav.length > 7 ? "max-w-[1440px] min-[1600px]:max-w-[1560px]" : "max-w-container-max"} mx-auto transition-all duration-300 ${
          scrolled ? "py-2" : "py-3"
        } flex items-center justify-between gap-4 ${extended ? "" : "lg:gap-8"}`}
      >
        {/* Left — logo */}
        <div className="flex items-center justify-start shrink-0">
          <Link href="/" className="flex items-center shrink-0">
            <Image
              src="/images/logo-62x80.webp"
              alt="NUA-ARTE"
              // 2× its largest display size (40 px tall); served as-is, no optimizer.
              width={62}
              height={80}
              unoptimized
              loading="eager"
              className={`w-auto object-contain transition-all duration-300 ${scrolled ? "h-8" : "h-10"}`}
 />
          </Link>
        </div>

        {/* Center — primary nav */}
        <div className={`${desktopOnly} items-center justify-center shrink-0 ${
            nav.length > 7 ? "gap-3 min-[1400px]:gap-4 min-[1600px]:gap-6" : extended ? "gap-5 min-[1400px]:gap-6" : "gap-3 xl:gap-6 2xl:gap-8"
          }`}>
          {nav.map((item) => {
            const active = pathname === item.href || (!!item.children && pathname.startsWith(`${item.href}/`));
            if (item.children) return <NavDropdown key={item.label} item={item} active={active} pathname={pathname} />;
            return (
              <Link
                key={item.label}
                href={item.href}
                className={
                  `relative whitespace-nowrap ${navType} uppercase transition-colors duration-300 ` +
                  (active ? "text-secondary" : "text-on-surface hover:text-secondary")
                }
              >
                {t(item.label)}
                {active && (
                  <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 h-px w-4 bg-secondary" />
                )}
              </Link>
            );
          })}
        </div>

        {/* Right — search / lang / auth */}
        <div className="flex items-center justify-end gap-1.5 sm:gap-2 xl:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              setSearchOpen((v) => !v);
            }}
            aria-label={searchOpen ? t("Close search") : t("Search")}
            aria-expanded={searchOpen}
            className="material-symbols-outlined w-10 h-10 flex items-center justify-center text-on-surface hover:text-secondary transition-colors shrink-0"
          >
            {searchOpen ? "close" : "search"}
          </button>
          <BasketLink />

          <div className={`${desktopOnly} items-center gap-2 xl:gap-3 shrink-0`}>
            <ThemeToggle />
            <LanguageSwitcher />
          </div>

          <div className={`${desktopOnly} items-center gap-2 xl:gap-3 shrink-0`}>
            {user ? (
              <>
                <div className="flex flex-col items-end leading-tight">
                  <Link
                    href="/dashboard"
                    className="font-navigation text-navigation uppercase text-on-surface hover:text-secondary whitespace-nowrap"
                  >
                    {t("Dashboard")}
                  </Link>
                  <div className="flex items-center gap-2">
                  {role === "admin" ? (
                    <Link
                      href="/admin"
                      className="font-label-caps text-micro uppercase tracking-widest text-secondary hover:text-primary"
                    >
                      {t("Admin")}
                    </Link>
                  ) : role && !compactAccount ? (
                    <span className="font-label-caps text-micro uppercase tracking-widest text-on-surface-variant">
                      {t(role)}
                    </span>
                  ) : null}
                  {compactAccount && (
                    <button
                      type="button"
                      onClick={() => signOut().then(() => router.push("/"))}
                      className="whitespace-nowrap font-label-caps text-micro uppercase text-on-surface-variant hover:text-secondary"
                    >
                      {t("Sign out")}
                    </button>
                  )}
                  </div>
                </div>
                {!compactAccount && <button
                  onClick={() => signOut().then(() => router.push("/"))}
                  className="bg-primary text-on-primary px-3.5 xl:px-4 py-2 font-navigation text-navigation uppercase whitespace-nowrap"
                >
                  {t("Sign out")}
                </button>}
              </>
            ) : (
              <Link
                href="/auth"
                className="bg-primary text-on-primary px-3.5 xl:px-5 py-2 font-navigation text-navigation uppercase hover:scale-[0.97] duration-200 transition-transform whitespace-nowrap"
              >
                {t("Join the Circle")}
              </Link>
            )}
          </div>

          <div className={`flex ${mobileOnly} shrink-0`}>
            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setMobileOpen((v) => !v);
              }}
              aria-label={mobileOpen ? t("Close menu") : t("Open menu")}
              aria-expanded={mobileOpen}
              aria-controls="mobile-menu"
              className="material-symbols-outlined w-10 h-10 flex items-center justify-center text-on-surface hover:text-secondary transition-colors"
            >
              {mobileOpen ? "close" : "menu"}
            </button>
          </div>
        </div>
      </nav>

      {searchOpen && (
        <div className="border-t border-[var(--brand-cinza)]/30 bg-[var(--brand-marfim)]/95 backdrop-blur-xl">
          <form
            onSubmit={submitSearch}
            className="max-w-container-max mx-auto px-gutter-page py-4 flex items-center gap-3"
          >
            <span className="material-symbols-outlined text-on-surface-variant">search</span>
            <input
              ref={searchInputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("Search artists, countries, artworks…")}
              aria-label={t("Search")}
              className="flex-1 bg-transparent border-b border-primary/30 focus:border-secondary outline-none py-2 font-body-md text-lg text-primary placeholder:text-on-surface-variant/40 transition-colors"
 />
            <button
              type="submit"
              className="font-navigation text-navigation uppercase tracking-widest text-secondary hover:text-primary shrink-0"
            >
              {t("Search")}
            </button>
          </form>
        </div>
      )}

      {mobileOpen && (
        <div id="mobile-menu" className={`${mobileOnly} flex-1 overflow-y-auto overscroll-contain border-t border-[var(--brand-cinza)]/30 bg-[var(--brand-marfim)]`}>
          <div className="max-w-container-max mx-auto px-gutter-page py-6 flex flex-col gap-1">
            {nav.flatMap((item) => [item, ...(item.children ?? []).map((c) => ({ ...c, sub: true }))]).map((item) => {
              const active = pathname === item.href;
              const sub = "sub" in item;
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={
                    "min-h-[44px] flex items-center transition-colors " +
                    (sub ? "pl-5 text-sm " : "font-navigation text-navigation uppercase tracking-widest ") +
                    (active ? "text-secondary" : "text-on-surface hover:text-secondary")
                  }
                >
                  {t(item.label)}
                </Link>
              );
            })}

            <div className="my-4 border-t border-[var(--brand-cinza)]/30" />

            <div className="flex items-center justify-between min-h-[44px]">
              <span className="font-navigation text-navigation uppercase tracking-widest text-on-surface-variant">
                {t("Language")}
              </span>
              <LanguageSwitcher />
            </div>

            <div className="flex items-center justify-between min-h-[44px]">
              <span className="font-navigation text-navigation uppercase tracking-widest text-on-surface-variant">
                {t("Theme")}
              </span>
              <ThemeToggle />
            </div>

            <div className="mt-2 flex flex-col gap-3">
              {user ? (
                <>
                  <div className="flex flex-col">
                    <Link
                      href="/dashboard"
                      onClick={() => setMobileOpen(false)}
                      className="min-h-[44px] flex items-center font-navigation text-navigation uppercase tracking-widest text-on-surface hover:text-secondary"
                    >
                      {t("Dashboard")}
                    </Link>
                    {role === "admin" ? (
                      <Link
                        href="/admin"
                        onClick={() => setMobileOpen(false)}
                        className="min-h-[36px] flex items-center pl-4 font-label-caps text-tiny uppercase tracking-widest text-secondary hover:text-primary"
                      >
                        {t("Admin")}
                      </Link>
                    ) : role ? (
                      <span className="min-h-[36px] flex items-center pl-4 font-label-caps text-tiny uppercase tracking-widest text-on-surface-variant">
                        {t(role)}
                      </span>
                    ) : null}
                  </div>
                  <Button
                    size="sm"
                    className="min-h-[44px]"
                    onClick={() => {
                      setMobileOpen(false);
                      signOut().then(() => router.push("/"));
                    }}
                  >
                    {t("Sign out")}
                  </Button>
                </>
              ) : (
                <Button href="/auth" size="sm" className="min-h-[44px]" onClick={() => setMobileOpen(false)}>
                  {t("Join the Circle")}
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}

/** Opens on hover, click or keyboard; closes on Esc, on leaving it and after choosing. */
function NavDropdown({ item, active, pathname }: { item: NavItem; active: boolean; pathname: string }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return (
    <div
      className="relative"
      onPointerEnter={(e) => e.pointerType === "mouse" && setOpen(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setOpen(false)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
    >
      <button
        type="button"
        aria-expanded={open}
        // A mouse has already opened it by hovering, so a click keeps it open.
        onClick={(e) => setOpen((v) => ((e.nativeEvent as PointerEvent).pointerType === "mouse" ? true : !v))}
        className={
          `flex items-center gap-1 whitespace-nowrap ${COMPACT_TYPE} uppercase transition-colors duration-300 ` +
          (active ? "text-secondary" : "text-on-surface hover:text-secondary")
        }
      >
        {t(item.label)}
        <svg aria-hidden="true" viewBox="0 0 10 6" className={`h-1.5 w-2.5 transition-transform ${open ? "rotate-180" : ""}`}>
          <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.3" />
        </svg>
      </button>
      {open && (
        <div className="absolute left-1/2 top-full -translate-x-1/2 pt-3">
          <ul className="max-h-[70vh] min-w-60 overflow-y-auto border border-[var(--brand-cinza)]/40 bg-[var(--brand-marfim)] py-2 shadow-lg">
            {item.children?.map((c, i, all) => (
              <li key={c.href} className={i === all.length - 1 ? "mt-2 border-t border-[var(--brand-cinza)]/40 pt-2" : ""}>
                <Link
                  href={c.href}
                  onClick={() => setOpen(false)}
                  className={`block whitespace-nowrap px-5 py-2 text-sm hover:text-secondary ${pathname === c.href ? "text-secondary" : "text-on-surface"}`}
                >
                  {t(c.label)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
