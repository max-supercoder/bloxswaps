"use client";

import { ApiError } from "@botops/src/lib/api/instance";
import { notifications } from "@botops/src/lib/api/notifications";
import { useOverlaysStore } from "@botops/src/stores/overlays";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

// Served out of /public, so the worker's scope is the whole console
const SERVICE_WORKER_PATH = "/sw.js";

// The key is minted once per console and never rotates inside a session
const PUSH_KEY_QUERY_KEY = ["push", "key"] as const;

// Only tested when the browser exposes no push API at all. Every iOS browser is Safari underneath
// and none of them expose one until the console has been installed to the Home Screen; macOS
// Safari wants it in the Dock. Chrome on a Mac never reaches this — it has the API in a plain tab.
const NEEDS_INSTALL = /iPhone|iPad|iPod|Macintosh/;

type PushSupport = "reading" | "unavailable" | "install-first" | "supported";

// The three unsupported states carry straight through as statuses of their own; everything below
// "blocked" is only reachable once the browser has an API to work with
export type NotificationStatus =
  | Exclude<PushSupport, "supported">
  | "blocked"
  | "unconfigured"
  | "unreadable"
  | "off"
  | "on";

// applicationServerKey is raw bytes. The base64url string form is in the spec but not honoured by
// every engine, so the key the console serves is decoded here rather than handed over as-is.
const decodeKey = (publicKey: string) => {
  const padding = "=".repeat((4 - (publicKey.length % 4)) % 4);
  const binary = atob(
    `${publicKey.replace(/-/g, "+").replace(/_/g, "/")}${padding}`,
  );
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
};

/**
 * Push notifications are opted into per device: the subscription lives in this browser, so nothing
 * here can be read off the server or shared with the operator's other machines.
 */
export const useNotifications = () => {
  const pushToast = useOverlaysStore((state) => state.pushToast);
  const [support, setSupport] = useState<PushSupport>("reading");
  const [permission, setPermission] =
    useState<NotificationPermission>("default");
  const [subscription, setSubscription] = useState<PushSubscription | null>(
    null,
  );

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      setSupport(
        NEEDS_INSTALL.test(navigator.userAgent)
          ? "install-first"
          : "unavailable",
      );
      return;
    }

    setSupport("supported");
    setPermission(Notification.permission);
    // Reads only — registering here would install a worker on a console nobody opted in from
    navigator.serviceWorker
      .getRegistration()
      .then(
        (registration) => registration?.pushManager.getSubscription() ?? null,
      )
      .then(setSubscription)
      // Private windows refuse the question outright, and a browser that will not answer has
      // nothing for the operator to turn off
      .catch(() => setSubscription(null));
  }, []);

  const keyQuery = useQuery({
    queryKey: PUSH_KEY_QUERY_KEY,
    queryFn: notifications.key,
    enabled: support === "supported",
    staleTime: Number.POSITIVE_INFINITY,
  });
  const publicKey = keyQuery.data?.publicKey;

  const enable = useMutation({
    mutationFn: async () => {
      if (!publicKey) throw new Error("This console has no push key");

      const granted = await Notification.requestPermission();
      setPermission(granted);
      if (granted !== "granted") {
        throw new Error("The browser did not allow notifications");
      }

      await navigator.serviceWorker.register(SERVICE_WORKER_PATH);
      // pushManager only answers once a worker is active, which register() does not wait for
      const registration = await navigator.serviceWorker.ready;
      const created = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeKey(publicKey),
      });

      try {
        await notifications.subscribe(created.toJSON());
      } catch (error) {
        // Nothing stored it, so a browser left subscribed would show an "on" that sends nothing
        await created.unsubscribe();
        throw error;
      }

      return created;
    },
    onSuccess: (created) => {
      setSubscription(created);
      pushToast({
        tone: "success",
        title: "Notifications on",
        body: "This device is told when a bot goes down, a cookie stops working, or a host is in trouble.",
      });
    },
    onError: (error) =>
      pushToast({
        tone: "danger",
        title: "Notifications are still off",
        body: error.message,
      }),
  });

  const disable = useMutation({
    mutationFn: async () => {
      if (!subscription) throw new Error("This device is not subscribed");

      // The console forgets it first: an endpoint it still holds after the browser dropped it goes
      // on being pushed to until the push service gets round to rejecting it
      await notifications.unsubscribe(subscription.endpoint);
      await subscription.unsubscribe();
    },
    onSuccess: () => {
      setSubscription(null);
      pushToast({
        tone: "info",
        title: "Notifications off",
        body: "Nothing more is sent to this device.",
      });
    },
    onError: (error) =>
      pushToast({
        tone: "danger",
        title: "Notifications are still on",
        body: error.message,
      }),
  });

  const test = useMutation({
    mutationFn: async () => {
      if (!subscription) throw new Error("This device has nothing to test");
      await notifications.test(subscription.endpoint);
    },
    onSuccess: () =>
      pushToast({
        tone: "info",
        title: "Test sent",
        body: "It arrives as an operating-system notification, not in this tab.",
      }),
    onError: (error) => {
      // 410 is the push service saying this device is gone, and the console has already dropped it
      if (error instanceof ApiError && error.status === 410) {
        subscription?.unsubscribe().catch(() => undefined);
        setSubscription(null);
      }
      pushToast({
        tone: "danger",
        title: "Nothing was sent",
        body: error.message,
      });
    },
  });

  const resolveStatus = (): NotificationStatus => {
    if (support !== "supported") return support;
    if (permission === "denied") return "blocked";
    if (keyQuery.isError) return "unreadable";
    // The query has not answered yet — undefined is "unread", null is "the console has no key"
    if (publicKey === undefined) return "reading";
    if (publicKey === null) return "unconfigured";
    return subscription ? "on" : "off";
  };

  const status = resolveStatus();

  return {
    status,
    // The failure behind an "unreadable" status; every other status speaks for itself
    detail: status === "unreadable" ? (keyQuery.error?.message ?? null) : null,
    isBusy: enable.isPending || disable.isPending,
    isTesting: test.isPending,
    enable: enable.mutate,
    disable: disable.mutate,
    sendTest: test.mutate,
  };
};
