import type { Metadata } from "next";
import { AvailableWorksView } from "@/components/sections/available/AvailableWorksView";
import { getAvailableWorks } from "@/lib/data/available-works";
import { getI18n } from "@/lib/i18n/server";

// Short, so a sold work leaves the page within about a minute.
export const revalidate = 60;

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { t } = await getI18n(params);
  const title = `${t("Available Works")} | NUA-ARTE`;
  const description = t("Original works from our exhibitions and collections, available to collect now.");
  return { title, description, openGraph: { title, description } };
}

export default async function AvailableWorksPage({ params }: Props) {
  const { lang } = await getI18n(params);
  return <AvailableWorksView lang={lang} works={(await getAvailableWorks(lang)) ?? []} />;
}
