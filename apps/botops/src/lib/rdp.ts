import { slugifyName } from "@bloxswaps/common";
import {
  RDP_BLOB_REVOKE_MS,
  RDP_HANDOFF_TIMEOUT_MS,
  RDP_PORT,
} from "@botops/src/constants/rdp";
import type { HostState } from "@botops/src/types/host-state";

// `rdp:` with no `//` — with them the WHATWG parser reads the settings as an authority and throws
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

// Never try to detect whether the handoff worked — focus loss is ambiguous in both directions
export function launchRdp(
  host: HostState,
  username: string,
  onFileOffer: () => void,
) {
  if (typeof window === "undefined") {
    throw new Error("Remote Desktop can only be opened from the browser");
  }

  // Same-window: navigating to an unclaimed custom scheme does not unload the page
  try {
    window.location.href = rdpUri(host.ip, username);
  } catch {
    // An unparseable or refused scheme still leaves the file, which is what the caller offers
  }

  setTimeout(onFileOffer, RDP_HANDOFF_TIMEOUT_MS);
}
