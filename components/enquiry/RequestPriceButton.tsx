"use client";

import { useState } from "react";
import { useLanguage } from "@/lib/i18n";
import { EnquiryModal } from "./EnquiryModal";
import { useShowPrices } from "@/lib/data/use-public-prices";

type Props = {
  artworkSlug: string;
  artworkTitle: string;
  artistName?: string;
  artworkImage?: string;
  className?: string;
  children?: React.ReactNode;
  /** Fixed wording, used whether or not prices are shown. */
  label?: string;
};

export function RequestPriceButton({
  artworkSlug,
  artworkTitle,
  artistName,
  artworkImage,
  className,
  children,
  label,
}: Props) {
  const [open, setOpen] = useState(false);
  const { t } = useLanguage();
  // With prices public, this is an enquiry, not a price request.
  const priceShown = useShowPrices();

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          className ??
          "bg-primary text-on-primary font-navigation text-navigation uppercase tracking-widest py-4 px-8 hover:bg-secondary transition-colors duration-300"
        }
      >
        {label ? label : priceShown ? t("Enquire about artwork") : (children ?? t("Request Price"))}
      </button>
      <EnquiryModal
        open={open}
        onClose={() => setOpen(false)}
        artworkSlug={artworkSlug}
        artworkTitle={artworkTitle}
        artistName={artistName}
        artworkImage={artworkImage}
      />
    </>
  );
}
