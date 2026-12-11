import type { Metadata } from "next";
import { getI18n } from "@/lib/i18n/server";

export async function generateMetadata({ params }: { params: Promise<{ lang: string }> }): Promise<Metadata> {
  const { t } = await getI18n(params);
  return {
    title: t("Install NUA-ARTE on your phone"),
    description: t("Add NUA-ARTE to your home screen and open it like an app — no app store needed."),
  };
}

export default function InstallLayout({ children }: { children: React.ReactNode }) {
  return children;
}
