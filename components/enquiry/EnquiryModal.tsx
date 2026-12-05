"use client";

import { useState, useEffect, useRef, useId } from "react";
import { createPortal } from "react-dom";
import { submitEnquiry } from "@/lib/data/enquiries";
import { track } from "@/lib/analytics";
import { richText } from "@/lib/i18n/rich";
import { useLanguage } from "@/lib/i18n";
import { useShowPrices } from "@/lib/data/use-public-prices";

type Props = {
  open: boolean;
  onClose: () => void;
  artworkSlug: string;
  artworkTitle: string;
  artistName?: string;
  artworkImage?: string;
};

export function EnquiryModal({
  open,
  onClose,
  artworkSlug,
  artworkTitle,
  artistName,
  artworkImage,
}: Props) {
  const { t } = useLanguage();
  // Prices public: an acquisition enquiry rather than a price request.
  const priceShown = useShowPrices();
  const [mounted, setMounted] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  const uid = useId();
  const ids = {
    title: `${uid}-title`,
    name: `${uid}-name`,
    email: `${uid}-email`,
    phone: `${uid}-phone`,
    message: `${uid}-message`,
  };

  useEffect(() => {
    setMounted(true);
  }, []);

  // Dialog keyboard behaviour: Esc closes, Tab stays inside the panel, and
  // focus goes back to whatever opened the modal once it closes.
  useEffect(() => {
    if (!open || !mounted) return;
    const opener = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    const focusable = () =>
      Array.from(
        panel?.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ) ?? [],
      );
    (panel?.querySelector<HTMLElement>("input") ?? focusable()[0])?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setSent(false);
        setError(null);
        onCloseRef.current();
      } else if (e.key === "Tab") {
        const items = focusable();
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      opener?.focus?.();
    };
  }, [open, mounted]);

  useEffect(() => {
    if (open) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  if (!open || !mounted) return null;

  const reset = () => {
    setSent(false);
    setError(null);
    setName("");
    setEmail("");
    setPhone("");
    setMessage("");
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);

    const res = await submitEnquiry({
      artworkSlug,
      artworkTitle,
      artistName,
      name,
      email,
      phone: phone.trim() || undefined,
      message: message.trim() || undefined,
    });

    setBusy(false);

    if (res.error) {
      setError(res.error);
    } else {
      track({ type: "price_request", artworkSlug, artworkTitle, artistName });
      setSent(true);
    }
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md transition-opacity duration-200"
      onClick={handleClose}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={ids.title}
        className="w-full max-w-2xl max-h-[calc(100dvh-2rem)] overflow-y-auto bg-[#161616] text-[#F0F0EE] border border-[#333333] shadow-2xl relative overflow-hidden rounded-none my-auto transition-transform duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle decorative top bar */}
        <div className="h-1 w-full bg-gradient-to-r from-[#D7141E] via-[#FF4D57] to-[#D7141E]" />

        {/* Close Button */}
        <button
          onClick={handleClose}
          aria-label={t("Close modal")}
          className="absolute top-4 right-4 z-10 w-9 h-9 rounded-full bg-[#1A1A1A] text-[#B8B8B8] hover:text-[#F0F0EE] hover:bg-[#262626] border border-[#333333] flex items-center justify-center transition-all"
        >
          <span className="material-symbols-outlined text-lg">close</span>
        </button>

        <div className="p-7 sm:p-10">
          {sent ? (
            <div className="py-8 text-center animate-in zoom-in-95 duration-300">
              <div className="w-16 h-16 bg-[#1F1F1F] border border-[#333333] text-[#FF4D57] rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
                <span className="material-symbols-outlined text-3xl">check_circle</span>
              </div>
              <span className="text-xs font-mono tracking-widest text-[#FF4D57] uppercase block mb-2">
                {t("Inquiry Dispatched")}
              </span>
              <h3 id={ids.title} className="font-serif text-2xl mb-3 text-[#F0F0EE]">{t("Curatorial Request Sent")}</h3>
              <p className="text-[#B8B8B8] text-base leading-relaxed max-w-md mx-auto mb-8">
                {richText(
                  priceShown
                    ? t("Thank you, {name}. A member of our Senior Curatorial Team has received your enquiry about “{title}” and will respond directly to {email} within 24 business hours with availability, provenance, acquisition and shipping details.")
                    : t(
                        "Thank you, {name}. A member of our Senior Curatorial Team has received your inquiry for “{title}” and will respond directly to {email} within 24 business hours with pricing, provenance, and private acquisition details.",
                      ),
                  {
                    name: <strong className="text-[#F0F0EE] font-medium">{name}</strong>,
                    title: <span className="italic text-[#F0F0EE]">{artworkTitle}</span>,
                    email: <span className="text-[#FF4D57] underline">{email}</span>,
                  },
                )}
              </p>
              <button
                onClick={handleClose}
                className="w-full bg-[#FF4D57] text-[#1F1F1F] font-mono text-sm uppercase tracking-widest py-4 px-6 font-semibold hover:bg-[#F0F0EE] transition-colors"
              >
                {t("Return to Gallery")}
              </button>
            </div>
          ) : (
            <>
              {/* Clean Single Modal Header */}
              <div className="mb-6 border-b border-[#262626] pb-5">
                <span className="text-xs font-mono tracking-widest text-[#FF4D57] uppercase font-semibold block mb-2 pr-12">
                  {t("Private Curatorial Advisory")}
                </span>
                <h3 id={ids.title} className="font-serif text-3xl font-medium text-[#F0F0EE] leading-tight mb-1 pr-12">
                  {artworkTitle}
                </h3>
                {artistName && (
                  <p className="text-base text-[#B8B8B8] italic">
                    {t("By")} {artistName}
                  </p>
                )}
              </div>

              <div className="mb-6">
                <h4 className="text-lg font-medium text-[#F0F0EE] mb-2">
                  {priceShown ? t("Artwork & Acquisition Enquiry") : t("Request Pricing & Provenance")}
                </h4>
                <p className="text-base text-[#B8B8B8] leading-relaxed">
                  {priceShown
                    ? t("Provide your contact details below to receive further information about this artwork, its availability, provenance, acquisition and shipping options.")
                    : t("Provide your contact details below to receive current availability, pricing guide, and shipping options.")}
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor={ids.name} className="block text-xs font-mono uppercase tracking-widest text-[#B8B8B8] mb-1.5">
                      {t("Full Name")} <span className="text-[#FF4D57]">*</span>
                    </label>
                    <input
                      required
                      type="text"
                      placeholder={t("e.g. Eleanor Vance")}
                      id={ids.name}
                    value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full bg-[#1A1A1A] border border-[#333333] px-4 py-3 text-base text-[#F0F0EE] placeholder-[#5C5C5C] focus:outline-none focus:border-[#FF4D57] transition-colors"
                    />
                  </div>

                  <div>
                    <label htmlFor={ids.email} className="block text-xs font-mono uppercase tracking-widest text-[#B8B8B8] mb-1.5">
                      {t("Email Address")} <span className="text-[#FF4D57]">*</span>
                    </label>
                    <input
                      required
                      type="email"
                      placeholder={t("e.g. collector@domain.com")}
                      id={ids.email}
                    value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full bg-[#1A1A1A] border border-[#333333] px-4 py-3 text-base text-[#F0F0EE] placeholder-[#5C5C5C] focus:outline-none focus:border-[#FF4D57] transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor={ids.phone} className="block text-xs font-mono uppercase tracking-widest text-[#B8B8B8] mb-1.5">
                    {t("Phone / WhatsApp")} <span className="text-[#8C8C8C]">{t("(Optional)")}</span>
                  </label>
                  <input
                    type="tel"
                    placeholder="+1 (555) 000-0000"
                    id={ids.phone}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-[#1A1A1A] border border-[#333333] px-4 py-3 text-base text-[#F0F0EE] placeholder-[#5C5C5C] focus:outline-none focus:border-[#FF4D57] transition-colors"
                  />
                </div>

                <div>
                  <label htmlFor={ids.message} className="block text-xs font-mono uppercase tracking-widest text-[#B8B8B8] mb-1.5">
                    {t("Message / Special Requirements")} <span className="text-[#8C8C8C]">{t("(Optional)")}</span>
                  </label>
                  <textarea
                    id={ids.message}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    rows={3}
                    placeholder={t("Mention any specific questions regarding framing, global insured transport, or presentation...")}
                    className="w-full bg-[#1A1A1A] border border-[#333333] px-4 py-3 text-base text-[#F0F0EE] placeholder-[#5C5C5C] focus:outline-none focus:border-[#FF4D57] transition-colors resize-none"
                  />
                </div>

                {error && (
                  <div className="p-3 bg-[#1A1A1A] border border-[#B0000E] text-[#FF4D57] text-sm flex items-center gap-2">
                    <span className="material-symbols-outlined text-sm">error</span>
                    <span>{error}</span>
                  </div>
                )}

                <button
                  disabled={busy}
                  type="submit"
                  className="w-full bg-[#FF4D57] text-[#1F1F1F] font-mono text-sm uppercase tracking-widest py-4 px-6 font-semibold hover:bg-[#F0F0EE] disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                >
                  {busy ? (
                    <>
                      <span className="w-4 h-4 border-2 border-[#1F1F1F] border-t-transparent rounded-full animate-spin" />
                      <span>{t("Dispatching Request...")}</span>
                    </>
                  ) : (
                    <>
                      <span>{priceShown ? t("Submit Enquiry") : t("Submit Pricing Inquiry")}</span>
                      <span className="material-symbols-outlined text-sm">arrow_forward</span>
                    </>
                  )}
                </button>

                <div className="pt-2 flex items-center justify-center gap-2 text-sm text-[#8C8C8C] text-center">
                  <span className="material-symbols-outlined text-xs text-[#FF4D57]">lock</span>
                  <span>{t("Direct & Private Communication • Guaranteed Response within 24h")}</span>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
