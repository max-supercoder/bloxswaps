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

// Hands the host off to an OS-registered Remote Desktop client, then tells the caller the .rdp file
// is the way in if nothing opened.
//
// It does NOT try to detect whether the handoff worked, because that cannot be done from a browser.
// The only available signal is losing focus, and it is ambiguous in both directions: opening a tab
// steals focus by itself, and Windows' own "no app is associated with this file" dialog steals it
// too — so a machine with NO handler registered looks exactly like a successful launch. Two rounds
// of trying to be clever here both suppressed the fallback on precisely the machines that needed
// it. Announcing the file instead of guessing is the honest version.
export function launchRdp(
  host: HostState,
  username: string,
  onFileOffer: () => void,
) {
  if (typeof window === "undefined") {
    throw new Error("Remote Desktop can only be opened from the browser");
  }

  // Same-window assignment, not a new tab: navigating to an unclaimed custom scheme does not unload
  // the page, so nothing is lost when nothing answers, and the click that got here is the user
  // gesture browsers require before dispatching one.
  try {
    window.location.href = rdpUri(host.ip, username);
  } catch {
    // An unparseable or refused scheme still leaves the file, which is what the caller offers
  }

  setTimeout(onFileOffer, RDP_HANDOFF_TIMEOUT_MS);
}
