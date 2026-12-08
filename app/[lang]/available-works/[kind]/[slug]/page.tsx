import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AvailableWorksView } from "@/components/sections/available/AvailableWorksView";
import { getAvailableWorks, getSiteMenu } from "@/lib/data/available-works";
import { getI18n } from "@/lib/i18n/server";

export const revalidate = 60;
// Nothing at build time; each shared link is cached after its first visit.
export const generateStaticParams = () => [];

type Props = { params: Promise<{ lang: string; kind: string; slug: string }> };

async function resolve(params: Props["params"]) {
  const { kind, slug } = await params;
  const { lang, t } = await getI18n(params);
  const active = (await getSiteMenu(lang)).filters.find((f) => f.kind === kind && f.slug === slug);
  return { lang, t, active };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t, active } = await resolve(params);
  if (!active) return {};
  const title = `${t(active.label)} · ${t("Available Works")} | NUA-ARTE`;
  const description = t("Original works from our exhibitions and collections, available to collect now.");
  return { title, description, openGraph: { title, description } };
}

export default async function FilteredWorksPage({ params }: Props) {
  const { lang, active } = await resolve(params);
  const works = active && (await getAvailableWorks(lang, active));
  if (!active || !works) notFound();
  return <AvailableWorksView lang={lang} works={works} active={active} />;
}
