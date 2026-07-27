"use client";

import { useOverlaysStore } from "@botops/src/stores/overlays";
import { useEffect } from "react";
import { CommandPalette } from "./command-palette";
import { ConfirmDialog } from "./confirm-dialog";
import { KeyboardPanel } from "./keyboard-panel";
import { RdpDialog } from "./rdp-dialog";
import { Toaster } from "./toaster";

// "?" is Shift+/ on most layouts, so it would otherwise swallow a character mid-search
const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA");

export function OverlayHost() {
  const confirm = useOverlaysStore((state) => state.confirm);
  const paletteOpen = useOverlaysStore((state) => state.paletteOpen);
  const keyboardPanelOpen = useOverlaysStore(
    (state) => state.keyboardPanelOpen,
  );
  const rdp = useOverlaysStore((state) => state.rdp);
  const closeConfirm = useOverlaysStore((state) => state.closeConfirm);
  const runConfirm = useOverlaysStore((state) => state.runConfirm);
  const togglePalette = useOverlaysStore((state) => state.togglePalette);
  const toggleKeyboardPanel = useOverlaysStore(
    (state) => state.toggleKeyboardPanel,
  );
  const closeOverlays = useOverlaysStore((state) => state.closeOverlays);

  // One owner for every global binding — the dialogs themselves never listen on window
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        togglePalette();
        return;
      }

      if (event.key === "Escape") {
        closeOverlays();
        return;
      }

      if (event.key === "?" && !isTyping(event.target)) toggleKeyboardPanel();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [togglePalette, toggleKeyboardPanel, closeOverlays]);

  return (
    <>
      {confirm.open && (
        <ConfirmDialog
          cta={confirm.cta}
          impacts={confirm.impacts}
          onCancel={closeConfirm}
          onConfirm={runConfirm}
          sub={confirm.sub}
          title={confirm.title}
        />
      )}
      {paletteOpen && <CommandPalette />}
      {rdp && <RdpDialog session={rdp} />}
      {/* closeOverlays, not toggleKeyboardPanel: Escape reaches both this and the dialog's own
          dismiss handler, and a toggle would reopen the panel if it landed second */}
      {keyboardPanelOpen && <KeyboardPanel onClose={closeOverlays} />}
      <Toaster />
    </>
  );
}
