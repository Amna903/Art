import type { Metadata } from "next";
import { EventPhotos } from "@/components/sections/available/EventPhotos";
import { getEventsWithPhotos } from "@/lib/data/available-works";
import { getI18n } from "@/lib/i18n/server";
import { formatDate } from "@/lib/i18n/translate";

export const revalidate = 3600;

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await getI18n(params);
  const title = `${t("Exhibition Photos")} | NUA-ARTE`;
  const description = t("Photographs from NUA-ARTE exhibitions: the works, the performances and the guests.");
  return { title, description, openGraph: { title, description } };
}

export default async function ExhibitionPhotosPage({ params }: Props) {
  const { lang, t } = await getI18n(params);
  const events = await getEventsWithPhotos();

  return (
    <div className="max-w-container-max mx-auto px-gutter-page pt-28 pb-section-gap">
      <header className="mb-14">
        <h1 className="font-headline-md text-headline-md mb-4">{t("Exhibition Photos")}</h1>
        <p className="font-body-lg text-on-surface-variant max-w-2xl">
          {t("Photographs from NUA-ARTE exhibitions: the works, the performances and the guests.")}
        </p>
        {events.length > 1 && (
          <nav aria-label={t("Jump to")} className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
            <span className="text-on-surface-variant">{t("Jump to")}</span>
            {events.map((e) => (
              <a key={e.id} href={`#${e.slug}`} className="border-b border-secondary/40 py-1 hover:text-secondary">
                {e.jump_label}
              </a>
            ))}
          </nav>
        )}
      </header>

      {events.length === 0 && (
        <p className="border-t border-primary/10 py-20 text-center font-body-lg text-on-surface-variant">{t("Photos are coming soon.")}</p>
      )}

      {events.map((e) => (
        <section key={e.id} id={e.slug} className="mb-section-gap scroll-mt-24">
          <h2 className="font-display text-3xl md:text-4xl">{e.title}</h2>
          <p className="mt-2 mb-8 text-on-surface-variant">
            {e.city} / {formatDate(new Date(`${e.event_date}T12:00:00Z`), lang, { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" })}
          </p>
          <EventPhotos
            title={e.title}
            photos={e.photos.map((p) => ({ id: p.id, image: p.image_url, thumb: p.thumb_url, credit: p.credit }))}
          />
        </section>
      ))}
    </div>
  );
}
