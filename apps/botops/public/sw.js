// The console's push worker. Served straight out of /public with no build step over it, so this
// file is plain browser JavaScript — no imports, no syntax a bundler would have to rewrite.

const FALLBACK_TITLE = "Bloxswaps bot fleet";

// A worker parked behind an older one shows nothing, and the alert it was holding is the one the
// operator needed most — so a new build takes over the moment it lands.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);

const readPayload = (event) => {
  if (!event.data) return {};
  try {
    return event.data.json();
  } catch {
    // Something that is not our JSON still has to reach the operator — silence is the worse failure
    return { body: event.data.text() };
  }
};

self.addEventListener("push", (event) => {
  const payload = readPayload(event);

  event.waitUntil(
    self.registration.showNotification(payload.title || FALLBACK_TITLE, {
      body: payload.body || "",
      // Without this the OS shows the browser's own glyph, so an alert does not read as the console's
      icon: "/apple-icon",
      badge: "/apple-icon",
      // One incident, one notification: a repeat under the same tag replaces what is on screen
      tag: payload.tag,
      // A fleet alert that fades out while nobody is at the desk is the problem being fixed here
      requireInteraction: true,
      data: { url: payload.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/";

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const open = windows.find((client) =>
        client.url.startsWith(self.location.origin),
      );

      if (!open) {
        await self.clients.openWindow(url);
        return;
      }

      await open.focus();
      // A tab that loaded before this worker took control cannot be navigated from here, and a
      // focused console beats a rejected promise — the operator is already looking at the fleet.
      await open.navigate(url).catch(() => undefined);
    })(),
  );
});
