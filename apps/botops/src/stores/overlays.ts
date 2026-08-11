import { create } from "zustand";
import {
  SELECTABLE_TOAST_DURATION_MS,
  TOAST_DURATION_MS,
} from "../constants/toasts";
import type { Impact } from "../lib/impact";
import type { BotState } from "../types/bot-state";
import type { HostState } from "../types/host-state";

export interface ConfirmRequest {
  title: string;
  sub: string;
  cta: string;
  // Required, so a bare "Are you sure?" with nothing under "What this touches" cannot be opened
  impacts: Impact[];
  // Set on an action nothing can undo: the operator has to type this back before the CTA arms
  confirmText?: string;
  onRun: () => void;
}

type ConfirmDialog = { open: false } | ({ open: true } & ConfirmRequest);

export interface RdpDialog {
  host: HostState;
  // Set when the session was opened from a bot row, so the dialog can name it and its adb port
  bot: BotState | null;
  // Typed in by the operator and never leaves the tab — there is no model to derive it from
  username: string;
}

export type ToastTone = "info" | "success" | "warning" | "danger";

export interface ToastRequest {
  tone: ToastTone;
  title: string;
  body: string;
  // Set by a clipboard write that never landed — the body stays selectable and up for longer
  selectable?: boolean;
}

export interface Toast extends ToastRequest {
  id: string;
}

interface OverlaysState {
  confirm: ConfirmDialog;
  paletteOpen: boolean;
  paletteQuery: string;
  keyboardPanelOpen: boolean;
  rdp: RdpDialog | null;
  toasts: Toast[];
}

interface OverlaysActions {
  openConfirm: (request: ConfirmRequest) => void;
  closeConfirm: () => void;
  runConfirm: () => void;
  togglePalette: () => void;
  setPaletteQuery: (query: string) => void;
  toggleKeyboardPanel: () => void;
  openRdp: (host: HostState, bot?: BotState) => void;
  setRdpUsername: (username: RdpDialog["username"]) => void;
  pushToast: (toast: ToastRequest) => void;
  dismissToast: (toastId: Toast["id"]) => void;
  closeOverlays: () => void;
}

export const useOverlaysStore = create<OverlaysState & OverlaysActions>(
  (set, get) => ({
    confirm: { open: false },
    paletteOpen: false,
    paletteQuery: "",
    keyboardPanelOpen: false,
    rdp: null,
    toasts: [],

    openConfirm: (request) =>
      set({ confirm: { open: true, ...request }, paletteOpen: false }),
    closeConfirm: () => set({ confirm: { open: false } }),
    runConfirm: () => {
      const { confirm } = get();
      if (!confirm.open) return;

      // Close first so a second click cannot fire the same command twice
      set({ confirm: { open: false } });
      confirm.onRun();
    },

    togglePalette: () =>
      set((state) => ({ paletteOpen: !state.paletteOpen, paletteQuery: "" })),
    setPaletteQuery: (query) => set({ paletteQuery: query }),

    toggleKeyboardPanel: () =>
      set((state) => ({ keyboardPanelOpen: !state.keyboardPanelOpen })),

    openRdp: (host, bot) =>
      set({ rdp: { host, bot: bot ?? null, username: "" } }),
    setRdpUsername: (username) => {
      const { rdp } = get();
      if (!rdp) return;
      set({ rdp: { ...rdp, username } });
    },

    pushToast: (toast) => {
      const id = crypto.randomUUID();
      set((state) => ({ toasts: [...state.toasts, { ...toast, id }] }));
      setTimeout(
        () => get().dismissToast(id),
        toast.selectable ? SELECTABLE_TOAST_DURATION_MS : TOAST_DURATION_MS,
      );
    },
    dismissToast: (toastId) =>
      set((state) => ({
        toasts: state.toasts.filter((toast) => toast.id !== toastId),
      })),

    closeOverlays: () =>
      set({
        confirm: { open: false },
        paletteOpen: false,
        paletteQuery: "",
        keyboardPanelOpen: false,
        rdp: null,
      }),
  }),
);
