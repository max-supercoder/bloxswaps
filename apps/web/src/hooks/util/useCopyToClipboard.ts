import { useEffect, useRef, useState } from "react";

// How long a "Copied!" label stays before reverting to its idle text
const COPIED_RESET_MS = 2000;

export const useCopyToClipboard = <TKey extends string = "default">() => {
  const [copiedKey, setCopiedKey] = useState<TKey | null>(null);
  const timeout = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timeout.current), []);

  async function copy(value: string, key: TKey = "default" as TKey) {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      return;
    }

    setCopiedKey(key);
    clearTimeout(timeout.current);
    timeout.current = setTimeout(() => setCopiedKey(null), COPIED_RESET_MS);
  }

  return { copiedKey, isCopied: copiedKey !== null, copy };
};
