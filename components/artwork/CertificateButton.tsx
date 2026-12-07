"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import QRCode from "qrcode";
import { useLanguage } from "@/lib/i18n";
import { INTL_LOCALES } from "@/lib/i18n/config";
import { SITE_URL } from "@/lib/site";

type Props = {
  artworkTitle: string;
  artworkImage?: string | null;
  artistName?: string;
  /** Country the work comes from. */
  provenance?: string | null;
  medium?: string;
  dimensions?: string | null;
  year?: string;
  /** Admin-entered, e.g. "Signed lower right". The row is left out when empty. */
  signature?: string | null;
  /** Admin-assigned reference (e.g. NUA-C2-026), same as on the artwork page. */
  referenceNumber?: string | null;
  artistBio?: string | null;
  artistSlug?: string;
};

const CURATOR = "Anané Vega";
const ISSUER = "NUA-ARTE LLC";
const EMAIL = "nua.arteofficial@gmail.com";
const MAX_BIO = 520;

/** Whole sentences up to what fits on the single A4 page. */
function shortBio(bio: string): string {
  const text = bio.replace(/\s+/g, " ").trim();
  if (text.length <= MAX_BIO) return text;
  const head = text.slice(0, MAX_BIO);
  const end = Math.max(head.lastIndexOf(". "), head.lastIndexOf("! "), head.lastIndexOf("? "));
  return end > 120 ? head.slice(0, end + 1) : `${head.slice(0, head.lastIndexOf(" "))}…`;
}

/** "75 × 107 cm" → "29.5 × 42.1 in | 75 × 107 cm". Text that gives both
 * units, no unit, or anything besides plain sizes is shown as entered. */
function bothUnits(raw: string): string {
  const text = raw.trim();
  const m = text.match(/^(\d+(?:[.,]\d+)?(?:\s*[x×]\s*\d+(?:[.,]\d+)?)+)\s*(cm|in|inches)\.?$/i);
  if (!m) return text;
  const values = m[1].split(/[x×]/i).map((n) => Number(n.trim().replace(",", ".")));
  const show = (v: number[]) => v.map((n) => String(Math.round(n * 10) / 10)).join(" × ");
  const isCm = m[2].toLowerCase() === "cm";
  const inches = isCm ? values.map((v) => v / 2.54) : values;
  const cm = isCm ? values : values.map((v) => v * 2.54);
  return `${show(inches)} in | ${show(cm)} cm`;
}

export function CertificateButton(props: Props) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex items-center gap-2 group cursor-pointer">
        <span className="material-symbols-outlined text-primary group-hover:text-secondary transition-colors">
          description
        </span>
        <span className="font-label-caps text-label-caps uppercase">{t("Certificate")}</span>
      </button>
      {open && <CertificateModal {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

// The sheet is a fixed A4 page. Every size is in cqw (1% of the sheet's
// width), so it looks the same on a phone, a desktop and paper.
const CSS = `
.coa-sheet { container-type: inline-size; width: 100%; aspect-ratio: 210 / 297; background: #F0F0EE; color: #1F1F1F; font-family: var(--font-cormorant), serif; font-variant-numeric: lining-nums; }
.coa-page { box-sizing: border-box; height: 100%; padding: 4.75cqw; font-size: 1.25cqw; line-height: 1.3; }
.coa-outer { box-sizing: border-box; height: 100%; border: .3cqw solid #1F1F1F; padding: 1.05cqw; }
.coa-inner { box-sizing: border-box; height: 100%; border: .1cqw solid #1F1F1F; padding: 4cqw 6.7cqw 2.2cqw; display: flex; flex-direction: column; }
.coa-logo { display: block; height: 16.6cqw; width: auto; margin: 0 auto; }
.coa-h { font-size: 4.7cqw; font-weight: 400; line-height: 1.15; letter-spacing: .015em; text-align: center; margin: 1.4cqw 0 1.1cqw; }
.coa-thread { position: relative; width: 22cqw; height: 0; border-top: .14cqw solid #D7141E; margin: .5cqw auto 2cqw; flex-shrink: 0; }
.coa-thread::after { content: ""; position: absolute; left: 50%; top: -.07cqw; width: 1.1cqw; height: 1.1cqw; border-radius: 50%; background: #D7141E; transform: translate(-50%, -50%); }
.coa-label { font-size: 1.25cqw; font-weight: 500; letter-spacing: .25em; text-transform: uppercase; color: #5C5C5C; }
.coa-ref { box-sizing: border-box; min-width: 31.4cqw; margin: 0 auto 2.4cqw; border: .1cqw solid #8C8C8C; padding: .9cqw 3cqw; text-align: center; }
.coa-ref b { display: block; min-height: 3.6cqw; font-size: 2.8cqw; font-weight: 600; letter-spacing: .2em; margin-right: -.2em; }
.coa-main { display: grid; grid-template-columns: 28.4cqw 1fr; gap: 3.9cqw; align-items: start; border-top: .1cqw solid #BDBDBB; padding-top: 2.2cqw; }
.coa-art { display: block; max-width: 100%; max-height: 41cqw; margin: 0 auto; box-shadow: 0 .1cqw .5cqw rgba(0,0,0,.35); }
.coa-row { display: flex; align-items: baseline; justify-content: space-between; gap: 2cqw; padding: .63cqw 0; border-bottom: .07cqw solid #DDDDDB; }
.coa-row dt { flex-shrink: 0; }
.coa-row dd { margin: 0; font-size: 1.85cqw; font-weight: 500; text-align: right; overflow-wrap: anywhere; }
.coa-row:first-child dd { font-size: 2.45cqw; font-weight: 600; line-height: 1.2; }
.coa-bio { margin-top: 1.8cqw; }
.coa-bio p { margin: .5cqw 0 0; font-size: 1.75cqw; font-weight: 500; line-height: 1.45; text-align: justify; }
.coa-verify { display: flex; align-items: center; gap: 4cqw; margin-top: 2.2cqw; padding: 1.6cqw 0; border-top: .1cqw solid #BDBDBB; border-bottom: .1cqw solid #BDBDBB; }
.coa-verify > p { flex: 1; margin: 0; font-size: 1.8cqw; font-style: italic; line-height: 1.5; text-align: center; color: #3A3A3A; }
.coa-qr { text-align: center; }
.coa-qr img { display: block; width: 8.8cqw; height: 8.8cqw; margin: 0 auto .9cqw; }
.coa-foot { margin-top: auto; border-top: .07cqw solid #DDDDDB; padding-top: 1cqw; text-align: center; font-size: 1.55cqw; letter-spacing: .05em; color: #5C5C5C; }
.coa-foot b { font-weight: 600; color: #1F1F1F; }
.coa-foot i { color: #D7141E; font-style: normal; margin: 0 .6em; }
@media print {
  @page { size: A4; margin: 0; }
  html, body { height: auto !important; min-height: 0 !important; margin: 0 !important; background: #F0F0EE !important; }
  body > *:not(.coa-root) { display: none !important; }
  .coa-root { position: static !important; display: block !important; padding: 0 !important; overflow: visible !important; background: none !important; backdrop-filter: none !important; }
  .coa-wrap { max-width: none !important; margin: 0 !important; }
  .coa-sheet { width: 210mm; height: 296.5mm; aspect-ratio: auto; box-shadow: none !important; break-inside: avoid; }
  .coa-sheet, .coa-sheet * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}
`;

function CertificateModal({
  artworkTitle, artworkImage, artistName, provenance, medium, dimensions, year, signature, referenceNumber, artistBio, artistSlug, onClose,
}: Props & { onClose: () => void }) {
  const { t, language } = useLanguage();
  const [qr, setQr] = useState<string | null>(null);
  // Day before month, as on the gallery's printed certificates.
  const issued = new Intl.DateTimeFormat(language === "en" ? "en-GB" : INTL_LOCALES[language], { dateStyle: "long" }).format(new Date());
  // The artist's page stays online after the work is sold; the work's may not.
  const verifyUrl = artistSlug ? `${SITE_URL}/artists/${artistSlug}` : SITE_URL;

  useEffect(() => {
    let live = true;
    QRCode.toDataURL(verifyUrl, { errorCorrectionLevel: "M", margin: 0, width: 600, color: { dark: "#1F1F1F", light: "#F0F0EE" } })
      .then((url) => live && setQr(url))
      .catch((err) => console.error("[certificate] QR failed:", err));
    return () => {
      live = false;
    };
  }, [verifyUrl]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const rows: [string, string | null | undefined][] = [
    ["Title", artworkTitle],
    ["Artist", artistName],
    ["Provenance", provenance && t(provenance)],
    ["Medium", medium],
    ["Dimensions", dimensions && bothUnits(dimensions)],
    ["Year", year],
    ["Edition", t("Unique piece (1 of 1)")],
    ["Signature", signature && t(signature)],
    ["Curator", CURATOR],
    ["Issued by", ISSUER],
    ["Date of issue", issued],
  ];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t("Certificate of Authenticity")}
      className="coa-root fixed inset-0 z-[9999] overflow-y-auto p-4 sm:p-6 bg-black/85 backdrop-blur-md"
      onClick={onClose}
    >
      <style>{CSS}</style>
      <div className="coa-wrap mx-auto w-full max-w-[794px]" onClick={(e) => e.stopPropagation()}>
        <div className="flex justify-between gap-3 mb-3 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            disabled={!qr}
            className="bg-[#F0F0EE] text-[#161616] text-xs uppercase tracking-widest py-3 px-5 font-semibold hover:bg-white transition-colors flex items-center gap-2 disabled:opacity-60"
          >
            <span className="material-symbols-outlined text-sm">print</span>
            {t("Print / Save as PDF")}
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("Close modal")}
            className="w-11 h-11 bg-[#F0F0EE] text-[#161616] hover:bg-white flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-lg">close</span>
          </button>
        </div>

        <div className="coa-sheet shadow-2xl">
          <div className="coa-page">
            <div className="coa-outer">
              <div className="coa-inner">
                {/* Plain <img>: lazy or resized images can be missing from a print. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="coa-logo" src="/images/certificate-logo.webp" alt="NUA-ARTE" />
                <h2 className="coa-h">{t("Certificate of Authenticity")}</h2>
                <div className="coa-thread" />
                {/* Left blank to fill in by hand when no number is assigned. */}
                <div className="coa-ref">
                  <span className="coa-label">{t("Reference No.")}</span>
                  <b>{referenceNumber ?? ""}</b>
                </div>

                <div className="coa-main">
                  <div>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {artworkImage && <img className="coa-art" src={artworkImage} alt={artworkTitle} />}
                  </div>
                  <dl style={{ margin: 0 }}>
                    {rows.filter(([, value]) => value).map(([label, value]) => (
                      <div key={label} className="coa-row">
                        <dt className="coa-label">{t(label)}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                {artistBio && (
                  <div className="coa-bio">
                    <span className="coa-label">{t("About the artist")}</span>
                    <p>{shortBio(artistBio)}</p>
                  </div>
                )}

                <div className="coa-verify">
                  <p>
                    {t("This certifies that the work described above is an original by the named artist, has been authenticated by the NUA-ARTE curatorial team, and is sold with full provenance documentation.")}
                  </p>
                  <div className="coa-qr">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {qr && <img src={qr} alt={verifyUrl} />}
                    <span className="coa-label">{t("Scan to verify")}</span>
                  </div>
                </div>

                <div className="coa-foot">
                  <b>{ISSUER}</b><i>·</i>www.nua-arte.com<i>·</i>{EMAIL}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
