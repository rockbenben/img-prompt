import { setRequestLocale } from "next-intl/server";
import HomeClient from "./HomeClient";
import BackToTop from "@/app/components/BackToTop";
import HeroHeader from "@/app/components/HeroHeader";

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const { default: bootstrap } = await import(`@/app/data/prompt-bootstrap/${locale}.json`);

  return (
    <>
      <HomeClient
        objects={bootstrap.objects}
        attributes={bootstrap.attributes}
        firstChunk={bootstrap.firstChunk}
        firstChunkTotal={bootstrap.firstChunkTotal ?? bootstrap.firstChunk.length}
      />
      <HeroHeader locale={locale} />
      <BackToTop />
    </>
  );
}
