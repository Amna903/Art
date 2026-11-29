import { getI18n } from "@/lib/i18n/server";
import type { Translator } from "@/lib/i18n/translate";
import { PRESS_CONTACT_HREF, getPressItems, youtubeId, type PressItem, type PressKind } from "@/lib/data/press";

export const revalidate = 3600;

export async function generateMetadata({ params }: PageProps<"/[lang]/press">) {
  const { t } = await getI18n(params);
  return {
    title: t("Press | NUA-ARTE"),
    description: t("Features, interviews, and coverage of NUA-ARTE, our artists, and our exhibitions."),
  };
}

const KIND_LABEL: Record<PressKind, string> = {
  interview: "Interview",
  article: "Article",
  exhibition: "Exhibition coverage",
  listing: "Exhibition listing",
  video: "Video",
};

const CTA_LABEL: Record<PressKind, string> = {
  interview: "Read interview",
  article: "Read article",
  exhibition: "Read article",
  listing: "View listing",
  video: "Watch video",
};

function isExternal(url: string) {
  return /^https?:\/\//.test(url);
}

function Meta({ item, t, formatDate }: { item: PressItem; t: Translator; formatDate: (d: Date) => string }) {
  return (
    <p className="font-label-caps text-label-caps uppercase text-on-surface-variant">
      <span translate="no">{item.outlet}</span>
      <span aria-hidden> · </span>
      {t(KIND_LABEL[item.kind])}
      {item.date && (
        <>
          <span aria-hidden> · </span>
          {formatDate(new Date(item.date))}
        </>
      )}
    </p>
  );
}

function ItemLink({ item, label, className }: { item: PressItem; label: string; className: string }) {
  const ext = isExternal(item.url);
  return (
    <a href={item.url} className={className} {...(ext ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
      {label} <span aria-hidden>→</span>
    </a>
  );
}

export default async function PressPage({ params }: PageProps<"/[lang]/press">) {
  const { t, lang } = await getI18n(params);
  const formatDate = (d: Date) => d.toLocaleDateString(lang, { year: "numeric", month: "long", day: "numeric" });
  const all = await getPressItems();
  // Newest item marked "featured" leads the page; everything else is listed.
  const featured = all.find((i) => i.featured) ?? null;
  const list = all.filter((i) => i !== featured);
  const featuredVideo = featured ? youtubeId(featured.url) : null;
  const hasSamples = all.some((i) => i.sample);

  return (
    <main className="max-w-container-max mx-auto px-gutter-page py-16 md:py-24">
      <header className="text-center pb-10 border-b border-primary">
        <h1 className="font-display-lg text-display-lg-mobile md:text-display-lg italic mb-4">
          {t("NUA-ARTE in the Press")}
        </h1>
        <p className="text-lg text-on-surface-variant">
          {t("Features, interviews, and coverage of NUA-ARTE, our artists, and our exhibitions.")}
        </p>
      </header>

      {featured && (
        <section className="grid md:grid-cols-2 gap-8 md:gap-12 items-center py-10 border-b border-primary">
          <div className="relative aspect-video bg-[#241f20] overflow-hidden">
            {featuredVideo ? (
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${featuredVideo}`}
                title={featured.title}
                allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="absolute inset-0 w-full h-full"
              />
            ) : featured.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={featured.image} alt="" className="absolute inset-0 w-full h-full object-cover" />
            ) : (
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="font-display text-3xl italic text-white/80" translate="no">NUA-ARTE</span>
              </div>
            )}
          </div>
          <div>
            <p className="font-label-caps text-label-caps uppercase text-secondary mb-4">{t("Featured coverage")}</p>
            <Meta item={featured} t={t} formatDate={formatDate} />
            <h2 className="font-display text-4xl md:text-5xl leading-tight mt-4 mb-4">{featured.title}</h2>
            {featured.summary && <p className="text-lg text-on-surface-variant mb-6">{featured.summary}</p>}
            <ItemLink
              item={featured}
              label={featuredVideo ? t("Watch video") : t("Read the feature")}
              className="font-semibold text-secondary hover:underline underline-offset-4"
            />
          </div>
        </section>
      )}

      <section className="pt-10">
        <div className="flex items-baseline justify-between mb-6">
          <h2 className="font-display text-4xl">{t("All Coverage")}</h2>
          {hasSamples && (
            <span className="font-label-caps text-label-caps uppercase text-on-surface-variant">{t("Sample entries")}</span>
          )}
        </div>
        {list.length === 0 ? (
          <p className="py-8 border-t border-outline-variant text-on-surface-variant">{t("Press coverage will appear here soon.")}</p>
        ) : (
          <ul className="border-t border-outline-variant">
            {list.map((item) => (
              <li
                key={`${item.title}-${item.url}`}
                className="flex flex-col md:flex-row md:items-end md:justify-between gap-3 py-5 border-b border-outline-variant"
              >
                <div>
                  <Meta item={item} t={t} formatDate={formatDate} />
                  <h3 className="font-display text-2xl md:text-3xl mt-2">{item.title}</h3>
                </div>
                <ItemLink
                  item={item}
                  label={t(youtubeId(item.url) ? "Watch video" : CTA_LABEL[item.kind])}
                  className="shrink-0 font-semibold text-secondary hover:underline underline-offset-4"
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pt-12 mt-4">
        <div>
          <h2 className="font-display text-4xl mb-2">{t("Press Inquiries")}</h2>
          <p className="text-lg text-on-surface-variant">
            {t("For interviews, images, or information about NUA-ARTE and our artists.")}
          </p>
        </div>
        <a href={PRESS_CONTACT_HREF} className="shrink-0 font-semibold text-secondary hover:underline underline-offset-4">
          {t("Contact NUA-ARTE")} <span aria-hidden>→</span>
        </a>
      </section>
    </main>
  );
}
