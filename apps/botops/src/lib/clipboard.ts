// navigator.clipboard is permission-gated and rejects silently in some contexts, so fall back to a
// selection copy and resolve only when something actually landed on the clipboard.
export async function copyText(text: string): Promise<void> {
  if (navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch {
      // Blocked by permissions policy — the selection copy below still works in that case
    }
  }

  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.cssText =
    "position:fixed;top:0;left:0;opacity:0;pointer-events:none";
  document.body.appendChild(textarea);
  textarea.select();
  textarea.setSelectionRange(0, text.length);

  let copied = false;
  try {
    copied = document.execCommand("copy");
  } catch {
    // execCommand throws in sandboxed frames; copied stays false
  }
  textarea.remove();

  if (!copied) {
    throw new Error("Clipboard is blocked here — select this instead");
  }
}
