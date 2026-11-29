"use client";

import Link from "@/components/i18n/Link";
import { useLanguage } from "@/lib/i18n";
import { useNewsletter, NewsletterStatus, NewsletterConsent } from "@/lib/newsletter";

/** Social profiles shown in the footer. Fill in the real URL; empty entries are hidden. */
const SOCIAL: { label: string; href: string }[] = [
  { label: "Instagram", href: "https://www.instagram.com/nuaarteofficial/" },
];

const LEGAL = [
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
  { href: "/cookies", label: "Cookies" },
  { href: "/returns", label: "Returns" },
  { href: "/shipping", label: "Shipping" },
];

export function SiteFooter() {
  const { t } = useLanguage();
  const news = useNewsletter("footer");

  return (
    <footer className="bg-inverse-surface text-inverse-on-surface mt-section-gap relative">
      <div className="max-w-container-max mx-auto px-gutter-page py-20 grid grid-cols-1 md:grid-cols-4 gap-14">
        <div className="md:col-span-2 max-w-md">
          <h3 className="font-display text-2xl md:text-[28px] mb-3 leading-tight">
            {t("Stay in")} <span className="italic">{t("the circle.")}</span>
          </h3>
          <p className="text-[13px] leading-relaxed opacity-70 mb-7">
            {t("Editorials, new artist drops, and private viewing invites — delivered with intention.")}
          </p>
          <form onSubmit={news.onSubmit} className="flex">
            <input
              type="email"
              placeholder={t("Your email address")}
              aria-label={t("Your email address")}
              required
              value={news.email}
              onChange={(e) => news.setEmail(e.target.value)}
              className="bg-transparent flex-1 py-3 outline-none text-sm placeholder:text-inverse-on-surface/50"
            />
            <button
              type="submit"
              disabled={news.status === "busy"}
              className="material-symbols-outlined w-11 h-11 flex items-center justify-center shrink-0 hover:text-secondary-fixed-dim transition-colors"
              aria-label={t("Subscribe")}
              style={{ fontSize: "20px" }}
            >
              arrow_forward
            </button>
          </form>
          <NewsletterConsent checked={news.consent} onChange={news.setConsent} className="mt-3 text-xs opacity-75" />
          <NewsletterStatus status={news.status} error={news.error} />
        </div>

        <div>
          <p className="font-label-caps text-label-caps uppercase mb-5 opacity-50">{t("Explore")}</p>
          <ul className="space-y-2.5 text-[13px]">
            <li>
              <Link href="/#atlas" className="opacity-85 hover:opacity-100 hover:text-secondary-fixed-dim">
                {t("Discover")}
              </Link>
            </li>
            <li>
              <Link href="/artists" className="opacity-85 hover:opacity-100 hover:text-secondary-fixed-dim">
                {t("Artists")}
              </Link>
            </li>
            <li>
              <Link href="/collections" className="opacity-85 hover:opacity-100 hover:text-secondary-fixed-dim">
                {t("Collections")}
              </Link>
            </li>
            <li>
              <Link href="/exhibitions" className="opacity-85 hover:opacity-100 hover:text-secondary-fixed-dim">
                {t("Exhibitions")}
              </Link>
            </li>
            <li>
              <Link href="/virtual-gallery" className="opacity-85 hover:opacity-100 hover:text-secondary-fixed-dim">
                {t("Virtual gallery")}
              </Link>
            </li>
            <li>
              <Link href="/journal" className="opacity-85 hover:opacity-100 hover:text-secondary-fixed-dim">
                {t("Journal")}
              </Link>
            </li>
            <li>
              <Link href="/press" className="opacity-85 hover:opacity-100 hover:text-secondary-fixed-dim">
                {t("Press")}
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="font-label-caps text-label-caps uppercase mb-5 opacity-50">{t("Circle")}</p>
          <ul className="space-y-2.5 text-[13px]">
            <li>
              <Link href="/account" className="opacity-85 hover:opacity-100 hover:text-secondary-fixed-dim">
                {t("My Collection")}
              </Link>
            </li>
            <li>
              <Link href="/account" className="opacity-85 hover:opacity-100 hover:text-secondary-fixed-dim">
                {t("Saved & Enquiries")}
              </Link>
            </li>
            <li>
              <Link href="/about" className="opacity-85 hover:opacity-100 hover:text-secondary-fixed-dim">
                {t("About")}
              </Link>
            </li>
            <li>
              <Link href="/faq" className="opacity-85 hover:opacity-100 hover:text-secondary-fixed-dim">
                {t("FAQ")}
              </Link>
            </li>
          </ul>
        </div>
      </div>
      <div>
        <div className="max-w-container-max mx-auto px-gutter-page py-6 flex flex-col md:flex-row gap-2 md:gap-6 justify-between text-[10.5px] uppercase tracking-[0.22em] opacity-55">
          <span translate="no">© {new Date().getFullYear()} NUA-ARTE</span>
          <nav aria-label={t("Legal")} className="flex flex-wrap gap-x-5 gap-y-2">
            {LEGAL.map((l) => (
              <Link key={l.href} href={l.href} className="hover:opacity-100 hover:text-secondary-fixed-dim">
                {t(l.label)}
              </Link>
            ))}
            {SOCIAL.filter((s) => s.href).map((s) => (
              <a key={s.label} href={s.href} target="_blank" rel="noopener noreferrer" className="hover:text-secondary-fixed-dim">
                {s.label}
              </a>
            ))}
          </nav>
          <span translate="no">New York · Luanda</span>
        </div>
      </div>
    </footer>
  );
}
