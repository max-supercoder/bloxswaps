// Remote Desktop's port on every emulator host
export const RDP_PORT = 3389;
// Windows account the emulator hosts are administered with — mirrors EMULATOR_SSH_USER in apps/bot
export const RDP_DEFAULT_USERNAME = "Administrator";
// No focus loss by this point means nothing claimed the scheme, so we fall back to a .rdp file
export const RDP_HANDOFF_TIMEOUT_MS = 1400;
// Grace period before the .rdp blob url is revoked, so the download has actually started
export const RDP_BLOB_REVOKE_MS = 2000;
