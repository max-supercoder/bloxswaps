function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not configured`);
  return value;
}

export const env = {
  get contentfulSpaceId() {
    return required("CONTENTFUL_SPACE_ID");
  },
  get contentfulEnvironment() {
    return process.env.CONTENTFUL_ENVIRONMENT || "master";
  },
  get appSigningSecret() {
    return required("CONTENTFUL_APP_SIGNING_SECRET");
  },
  get managementToken() {
    return required("CONTENTFUL_MANAGEMENT_TOKEN");
  },
  get deeplApiKey() {
    return required("DEEPL_API_KEY");
  },
  get siteUrl() {
    return required("SITE_URL").replace(/\/$/, "");
  },
  get webRevalidateUrl() {
    return required("WEB_REVALIDATE_URL");
  },
  get revalidateSecret() {
    return required("REVALIDATE_SECRET");
  },
};
