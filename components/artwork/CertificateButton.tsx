"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/i18n";
import { createPortal } from "react-dom";
import { SITE_URL } from "@/lib/site";

type Props = {
  artworkTitle: string;
  artistName?: string;
  medium?: string;
  year?: string;
  /** Admin-assigned reference (e.g. NA-C1-001), same as on the artwork page. */
  referenceNumber?: string | null;
  /** Shown on the certificate so buyers can read about the artist. */
  artistBio?: string | null;
  artistSlug?: string;
};

export function CertificateButton({ artworkTitle, artistName, medium, year, referenceNumber, artistBio, artistSlug }: Props) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 group cursor-pointer"
      >
        <span className="material-symbols-outlined text-primary group-hover:text-secondary transition-colors">
          description
        </span>
        <span className="font-label-caps text-label-caps uppercase">{t("Certificate")}</span>
      </button>
      {open && (
        <CertificateModal
          artworkTitle={artworkTitle}
          artistName={artistName}
          medium={medium}
          year={year}
          referenceNumber={referenceNumber}
          artistBio={artistBio}
          artistSlug={artistSlug}
          onClose={() => setOpen(false)}
 />
      )}
    </>
  );
}

function CertificateModal({
  artworkTitle,
  artistName,
  medium,
  year,
  referenceNumber,
  artistBio,
  artistSlug,
  onClose,
}: Props & { onClose: () => void }) {
  const { t, formatDate } = useLanguage();
  const issued = formatDate(new Date());
  // Absolute link so it still means something on a printed or saved PDF copy.
  const artistUrl = artistSlug ? `${SITE_URL}/artists/${artistSlug}` : null;

  const modalContent = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md print:bg-white print:p-0"
      onClick={onClose}
    >
      <style>{`
        @media print {
          body * { visibility: hidden; }
          .certificate-print, .certificate-print * { visibility: visible; }
          .certificate-print { position: fixed; inset: 0; margin: auto; }
        }
      `}</style>
      <div
        className="certificate-print w-full max-w-lg max-h-[90vh] overflow-y-auto print:max-h-none print:overflow-visible bg-[#F0F0EE] text-[#1F1F1F] border-4 border-double border-[#333333] shadow-2xl relative p-8 sm:p-12"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label={t("Close modal")}
          className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-[#161616]/5 hover:bg-[#161616]/10 flex items-center justify-center transition-all print:hidden"
        >
          <span className="material-symbols-outlined text-lg">close</span>
        </button>

        <div className="text-center mb-8">
          <span className="material-symbols-outlined text-3xl text-[#D7141E]">verified_user</span>
          <h3 className="font-serif text-2xl mt-2 mb-1 tracking-wide">{t("Certificate of Authenticity")}</h3>
          <p className="text-tiny font-mono uppercase tracking-[0.2em] text-[#5C5C5C]">{t("NUA-ARTE Collective")}</p>
        </div>

        {/* Dedicated reference block: the admin-assigned number, exactly as
            shown on the artwork page. Left blank to fill in by hand if unset. */}
        <div className="mb-6 border border-[#333333]/40 px-4 py-3 text-center">
          <p className="text-tiny font-mono uppercase tracking-[0.2em] text-[#5C5C5C] mb-1">{t("Reference No.")}</p>
          <p className="font-mono text-lg tracking-[0.15em] min-h-[1.75rem]">{referenceNumber ?? ""}</p>
        </div>

        <div className="border-t border-b border-[#333333]/30 py-6 space-y-4 text-sm">
          <Row label={t("Title")} value={artworkTitle} emphasis />
          {artistName && <Row label={t("Artist")} value={artistName} />}
          {medium && <Row label={t("Medium")} value={medium} />}
          {year && <Row label={t("Year")} value={year} />}
          <Row label={t("Edition")} value={t("Unique piece (1 of 1)")} />
          <Row label={t("Issued")} value={issued} />
        </div>

        {(artistBio || artistUrl) && (
          <div className="pt-6 text-sm">
            <p className="text-tiny font-mono uppercase tracking-widest text-[#5C5C5C] mb-2">{t("About the artist")}</p>
            {artistBio && <p className="leading-relaxed line-clamp-6 print:line-clamp-none">{artistBio}</p>}
            {artistUrl && (
              <a
                href={artistUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block text-[#D7141E] underline underline-offset-4 break-all"
              >
                {t("Read the full biography")}
                <span className="hidden print:inline">: {artistUrl}</span>
              </a>
            )}
          </div>
        )}

        <p className="text-xs text-[#5C5C5C] leading-relaxed mt-6 text-center">
          {t("This certifies that the above work has been authenticated by NUA-ARTE's curatorial team and is sold with full provenance documentation.")}
        </p>

        <button
          onClick={() => window.print()}
          className="w-full mt-8 bg-[#161616] text-[#F0F0EE] font-mono text-xs uppercase tracking-widest py-3.5 px-6 font-semibold hover:bg-[#262626] transition-colors flex items-center justify-center gap-2 print:hidden"
        >
          <span className="material-symbols-outlined text-sm">print</span>
          {t("Print / Save as PDF")}
        </button>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}

function Row({ label, value, emphasis }: { label: string; value: string; emphasis?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <span className="text-tiny font-mono uppercase tracking-widest text-[#5C5C5C] shrink-0">{label}</span>
      <span className={emphasis ? "font-serif text-base text-right" : "text-right"}>{value}</span>
    </div>
  );
}
