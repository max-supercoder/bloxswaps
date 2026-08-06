// SEO field caps. These live in common rather than dto because client
// components need them at runtime, and importing a value from @bloxswaps/dto
// pulls its class-validator decorators into the browser bundle, where
// Reflect.getMetadata does not exist.
export const META_TITLE_MAX_LENGTH = 60;
export const META_DESCRIPTION_MAX_LENGTH = 160;

// Blog card excerpt shown on the index and category pages
export const EXCERPT_MAX_LENGTH = 300;
