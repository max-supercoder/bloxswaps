/** Shared shell for the affiliate panels — translucent glass over the page background. */
export const PANEL =
  "relative overflow-hidden rounded-2xl bg-panel-glass p-5 backdrop-blur-[5px] sm:rounded-[30px] sm:p-7.5";

/** The same shell driven by container queries — used by the tiles inside a PANEL. */
export const PANEL_CQ =
  "relative overflow-hidden rounded-2xl bg-panel-glass p-5 backdrop-blur-[5px] @xs:rounded-[30px] @xs:p-6 @sm:p-7.5";

/** Recessed well nested inside a PANEL — inputs, notices. */
export const PANEL_INSET =
  "relative overflow-hidden rounded-2xl bg-panel-inset sm:rounded-[20px]";

export const PANEL_HEADING =
  "font-medium text-base text-foreground uppercase sm:text-lg";

/** Icon slot every stat tile renders its glyph into. */
export const TILE_ICON = "size-10 shrink-0 @xs:size-13";

// Mirrors the @MaxLength on AffiliateCodeRequestDto.
export const AFFILIATE_CODE_MAX_LENGTH = 25;

// How long the referral link's copy button stays in its "copied" state.
export const COPY_FEEDBACK_MS = 2000;
