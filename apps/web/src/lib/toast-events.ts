import type { Messages } from "@web/src/@types/i18n";

type NestedKeyOf<T, Prefix extends string = ""> =
  T extends Record<string, unknown>
    ? {
        [K in keyof T & string]: T[K] extends Record<string, unknown>
          ? NestedKeyOf<T[K], Prefix extends "" ? K : `${Prefix}.${K}`>
          : Prefix extends ""
            ? K
            : `${Prefix}.${K}`;
      }[keyof T & string]
    : never;

type MessageKey = NestedKeyOf<Messages>;

export interface LocalizedToastDetail {
  titleKey: MessageKey;
  descriptionKey?: MessageKey;
  values?: Record<string, string | number>;
  color: "danger" | "warning" | "success";
}

export const LOCALIZED_TOAST_EVENT = "toast:localized";

export function dispatchLocalizedToast(detail: LocalizedToastDetail) {
  window.dispatchEvent(
    new CustomEvent<LocalizedToastDetail>(LOCALIZED_TOAST_EVENT, { detail }),
  );
}
