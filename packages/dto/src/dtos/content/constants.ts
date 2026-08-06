// Re-exported from @bloxswaps/common so DTO decorators and client components
// share one definition. Client components must import these from common
// directly — importing a value from @bloxswaps/dto pulls class-validator's
// decorators into the browser bundle, where Reflect.getMetadata is undefined.
export {
  EXCERPT_MAX_LENGTH,
  META_DESCRIPTION_MAX_LENGTH,
  META_TITLE_MAX_LENGTH,
} from "@bloxswaps/common";
