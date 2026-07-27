import { slugifyName } from "@bloxswaps/common";
import {
  RDP_BLOB_REVOKE_MS,
  RDP_HANDOFF_TIMEOUT_MS,
  RDP_PORT,
} from "@botops/src/constants/rdp";
import type { HostState } from "@botops/src/types/host-state";

// The password is never in the URI or the file — Remote Desktop prompts for it.
//
// `rdp:` with no `//`, deliberately. The handoff spec writes `rdp://…`, but the `//` makes the
// WHATWG URL parser read `full%20address=s:<ip>:3389&…` as an authority, and that is not a valid
// host:port — so `window.open` threw a SyntaxError before the OS ever saw the URI. Without the
// slashes the scheme is opaque, the string parses, and the handler receives the same settings.
const rdpUri = (ip: HostState["ip"], username: string) =>
  `rdp:full%20address=s:${ip}:${RDP_PORT}&username=s:${encodeURIComponent(username)}&screen%20mode%20id=i:2`;

export function downloadRdpFile(host: HostState, username: string) {
  const body = [
    `full address:s:${host.ip}:${RDP_PORT}`,
    `username:s:${username}`,
    "screen mode id:i:2",
    "authentication level:i:2",
    "prompt for credentials:i:1",
  ].join("\r\n");

  const url = URL.createObjectURL(
    new Blob([body], { type: "application/x-rdp" }),
  );
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${slugifyName(host.label)}.rdp`;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), RDP_BLOB_REVOKE_MS);
}

// Hands the host off to the OS-registered Remote Desktop client, and falls back to a generated .rdp
// only when nothing claims the scheme — the tab stays put in that case, so we can detect it.
export function launchRdp(
  host: HostState,
  username: string,
  onFileFallback: () => void,
) {
  if (typeof window === "undefined") {
    throw new Error("Remote Desktop can only be opened from the browser");
  }

  const uri = rdpUri(host.ip, username);
  let handled = false;
  const markHandled = () => {
    handled = true;
  };
  // Losing focus, or the page being backgrounded, is the only signal available that the OS took the
  // URI — nothing reports success for a custom scheme.
  window.addEventListener("blur", markHandled, { once: true });
  document.addEventListener("visibilitychange", markHandled, { once: true });

  // Same-window assignment, NOT a new tab. A tab hands focus to itself, which fires the very blur
  // this uses to detect the OS taking over — so `handled` was always true and the .rdp fallback
  // below could never run, on any machine. Navigating to an unclaimed custom scheme does not unload
  // the page, so nothing is lost when nothing answers; the click that got here is the user gesture
  // browsers require before dispatching one.
  try {
    window.location.href = uri;
  } catch {
    // An unparseable or refused scheme is exactly what the fallback exists for
  }

  setTimeout(() => {
    window.removeEventListener("blur", markHandled);
    document.removeEventListener("visibilitychange", markHandled);
    if (handled) return;
    downloadRdpFile(host, username);
    onFileFallback();
  }, RDP_HANDOFF_TIMEOUT_MS);
}
