import Client from "@web/src/app/[locale]/trade/client";
import { getItems, getUserItems } from "@web/src/app/actions";
import generateSEO from "@web/src/utils/seo";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

export const generateMetadata = async () => {
  const t = await getTranslations("PAGES.SEO.DEFAULT");

  return generateSEO({
    title: t("TITLE"),
    description: t("DESC"),
    robots: {
      index: false,
      follow: false,
    },
  });
};

export const dynamic = "auto";

const resolveUserItems = async () => {
  try {
    const userItems = await getUserItems();
    return userItems;
  } catch {
    return [];
  }
};

const resolveSiteItems = async () => {
  try {
    const siteItems = await getItems();
    return siteItems;
  } catch {
    return [];
  }
};

const Index = async () => {
  const userInventory = await resolveUserItems();

  const items = await resolveSiteItems();

  return (
    <Suspense fallback={<div>Loading trade...</div>}>
      <Client items={items} userInventory={userInventory} />
    </Suspense>
  );
};

export default Index;
