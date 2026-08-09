"use strict";

// ZenRows superproxy uses a non-public-CA cert on its TLS-proxy endpoint.
// Disable validation before undici loads; only the proxy leg is affected.
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

require("dotenv").config();

// rebrowser-patches Runtime.enable fix mode — addBinding is the recommended one.
// Must be set before rebrowser-puppeteer-core is required.
process.env.REBROWSER_PATCHES_RUNTIME_FIX_MODE =
  process.env.REBROWSER_PATCHES_RUNTIME_FIX_MODE || "addBinding";

const { PrismaClient } = require("@bloxswaps/database");
const { ProxyAgent, fetch: undiciFetch } = require("undici");
const { addExtra } = require("puppeteer-extra");
const StealthPlugin = require("puppeteer-extra-plugin-stealth");
const { executablePath } = require("puppeteer");
const {
  cpSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} = require("node:fs");
const { homedir, tmpdir } = require("node:os");
const path = require("node:path");

// rebrowser-puppeteer-core patches the Runtime.enable CDP leak that plain
// puppeteer + stealth can't hide; puppeteer-extra layers stealth on top
const puppeteer = addExtra(require("rebrowser-puppeteer-core"));
puppeteer.use(StealthPlugin());

// ─── logging ───────────────────────────────────────────────────────────────

const pad = (s, w) => String(s).padEnd(w);
const ts = () => {
  const d = new Date();
  return [d.getHours(), d.getMinutes(), d.getSeconds()]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
};

const SYS = (m) => console.log(`  ${ts()}   ${pad("SYS", 6)} ${m}`);
const INFO = (m) => console.log(`  ${ts()}   ${pad("INFO", 6)} ${m}`);
const OK = (m) => console.log(`  ${ts()}    ${pad("OK", 5)} ${m}`);
const WARN = (m) => console.log(`  ${ts()}   ${pad("WARN", 6)} ${m}`);
const ERR = (m) => console.log(`  ${ts()}   ${pad("ERR", 6)} ${m}`);
const DIV = () =>
  console.log(
    `  ${ts()}   SYS    ──────────────────────────────────────────────────`,
  );

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ─── config ────────────────────────────────────────────────────────────────

// CHROME_PATH lets you point at a specific Chrome (e.g. the Chrome-for-Testing
// build NOVA ships) — defaults to puppeteer's bundled Chrome
const CHROME_EXE = process.env.CHROME_PATH || executablePath();
// Chrome auto-updates the Web-Store-installed extensions in this profile, so build from the newest
// installed version and a Chrome update flows through without re-vendoring. Falls back to the bundled
// copy when it isn't installed or the copy is incomplete; set EXTENSIONS_PIN_BUNDLED=1 to force bundled.
const CHROME_EXTENSIONS_DIR =
  process.env.CHROME_EXTENSIONS_DIR ||
  path.join(
    process.env.LOCALAPPDATA || path.join(homedir(), "AppData", "Local"),
    "Google/Chrome/User Data/Default/Extensions",
  );

// Compare "1.4.6_0"-style version-dir names numerically; highest wins.
function cmpVersionDir(a, b) {
  const pa = a.split("_")[0].split(".").map(Number);
  const pb = b.split("_")[0].split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++)
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  return 0;
}

// Every js/css a manifest's content_scripts + background declare — Chrome refuses
// to load the whole extension if any of these is missing on disk ("Could not load
// JavaScript/CSS '…' for script"). Content-script/background paths are concrete
// (never globs), so a plain existsSync check is safe.
function requiredExtensionFiles(dir) {
  const manifest = JSON.parse(
    readFileSync(path.join(dir, "manifest.json"), "utf8"),
  );
  const files = [];
  for (const s of manifest.content_scripts || [])
    files.push(...(s.js || []), ...(s.css || []));
  const bg = manifest.background || {};
  if (bg.service_worker) files.push(bg.service_worker);
  if (bg.scripts) files.push(...bg.scripts);
  return files;
}

// True when the manifest parses and every file it references is present. Chrome
// mutates its live extension dir during auto-updates, so a version dir (or a copy
// taken mid-update) can have a manifest but be missing resource files.
function isExtensionComplete(dir) {
  if (!existsSync(path.join(dir, "manifest.json"))) return false;
  try {
    return requiredExtensionFiles(dir).every((f) =>
      existsSync(path.join(dir, f)),
    );
  } catch {
    return false; // manifest present but mid-write / unparseable
  }
}

// Newest COMPLETE installed version of a Chrome extension id, or the bundled
// fallback. Skipping incomplete version dirs means a half-written mid-update dir
// is ignored in favour of the previous good one (Chrome keeps it until the update
// finalizes), so we never resolve to a partial tree.
function resolveExtensionSource(extId, fallback) {
  if (process.env.EXTENSIONS_PIN_BUNDLED) return fallback;
  const dir = path.join(CHROME_EXTENSIONS_DIR, extId);
  if (!existsSync(dir)) return fallback;
  const versions = readdirSync(dir)
    .filter((v) => isExtensionComplete(path.join(dir, v)))
    .sort(cmpVersionDir);
  return versions.length
    ? path.join(dir, versions[versions.length - 1])
    : fallback;
}

// One-line source label for the startup banner, e.g. "1.4.6 (chrome)".
function extLabel(dir) {
  const { version } = JSON.parse(
    readFileSync(path.join(dir, "manifest.json"), "utf8"),
  );
  return `${version} (${dir.startsWith(CHROME_EXTENSIONS_DIR) ? "chrome" : "bundled"})`;
}

// In-repo copies, used as the fallback when Chrome's copy is absent or incomplete.
const YES_BUNDLED = path.join(__dirname, "../captcha-extension");
const OMO_BUNDLED = path.join(__dirname, "../omo-extension");
const YES_EXTENSION_SOURCE = resolveExtensionSource(
  "jiofmdifioeejeilfkpegipdjiopiekl",
  YES_BUNDLED,
);
const OMO_EXTENSION_SOURCE = resolveExtensionSource(
  "dfjghhjachoacpgpkmbpdlpppeagojhe",
  OMO_BUNDLED,
);
// Real desktop window size — viewport tracks the window (see defaultViewport: null)
const WINDOW_WIDTH = Number(process.env.WINDOW_WIDTH) || 1280;
const WINDOW_HEIGHT = Number(process.env.WINDOW_HEIGHT) || 800;
// Short breather between full sweeps — poll continuously, no long idle
const POLL_INTERVAL = Number(process.env.POLL_INTERVAL) || 5_000;
const SOLVE_TIMEOUT = Number(process.env.SOLVE_TIMEOUT) || 300_000;
// After a solve, re-probe join-game this many times before declaring it failed
const POST_SOLVE_PROBES = Number(process.env.POST_SOLVE_PROBES) || 3;
const POST_SOLVE_PROBE_DELAY =
  Number(process.env.POST_SOLVE_PROBE_DELAY) || 2_000;
// Solve attempts per provider within a round — try OmoCaptcha first, fall back to YesCaptcha
const OMO_RETRIES = Number(process.env.OMO_RETRIES) || 5;
const YES_RETRIES =
  Number(process.env.YES_RETRIES) || Number(process.env.SOLVE_RETRIES) || 5;
// Short pause between solve attempts
const RETRY_DELAY = Number(process.env.RETRY_DELAY) || 5_000;
// Near-immediate re-check while captchas are still pending — loop right back
const RETRY_POLL_INTERVAL = Number(process.env.RETRY_POLL_INTERVAL) || 3_000;
// Max Chrome solvers running at once — each is a full headful browser + its own proxy session/IP
const MAX_CONCURRENT = Number(process.env.MAX_CONCURRENT) || 3;
const YESCAPTCHA_KEY = process.env.YESCAPTCHA_KEY;
const OMOCAPTCHA_KEY = process.env.OMOCAPTCHA_KEY;
const DISCORD_WEBHOOK_URL = process.env.DISCORD_WEBHOOK_URL;

// NegTVN solves server-side from the cookie alone — no Chrome, no proxy, no GPU —
// so it runs ahead of the extension providers. Disabled when unkeyed.
const NEGTVN_KEY = process.env.NEGTVN_KEY;
const NEGTVN_BASE_URL = process.env.NEGTVN_BASE_URL || "https://negtvn.xyz";
const NEGTVN_RETRIES = Number(process.env.NEGTVN_RETRIES) || 3;
const NEGTVN_POLL_INTERVAL = Number(process.env.NEGTVN_POLL_INTERVAL) || 3_000;
// A job typically settles in ~90s; give it double before abandoning it
// Alert below this balance, in centipoints (a solve costs ~6cp; 2000cp ≈ 330 solves)
const NEGTVN_LOW_BALANCE_CP =
  Number(process.env.NEGTVN_LOW_BALANCE_CP) || 2_000;

const ZENROWS_USER = process.env.ZENROWS_USER;
const ZENROWS_PASS = process.env.ZENROWS_PASS;
const ZENROWS_HOST = process.env.ZENROWS_HOST || "superproxy.zenrows.com";
const ZENROWS_PORT = Number(process.env.ZENROWS_PORT) || 1338;
const ZENROWS_COUNTRY = process.env.ZENROWS_COUNTRY || "ca";
// Match the browser to the proxy exit country — Arkose cross-checks timezone +
// language against the IP. Timezone is resolved live from the exit IP (below);
// these are the per-country locale + timezone fallback.
const COUNTRY_TZ = {
  ca: "America/Toronto",
  us: "America/New_York",
  gb: "Europe/London",
  au: "Australia/Sydney",
  de: "Europe/Berlin",
  fr: "Europe/Paris",
};
const COUNTRY_LANG = {
  ca: "en-CA,en;q=0.9",
  us: "en-US,en;q=0.9",
  gb: "en-GB,en;q=0.9",
  au: "en-AU,en;q=0.9",
  de: "de-DE,de;q=0.9,en;q=0.8",
  fr: "fr-FR,fr;q=0.9,en;q=0.8",
};
const FALLBACK_TZ = COUNTRY_TZ[ZENROWS_COUNTRY] || "America/Toronto";
const ACCEPT_LANGUAGE = COUNTRY_LANG[ZENROWS_COUNTRY] || "en-US,en;q=0.9";
const LOCALE = ACCEPT_LANGUAGE.split(",")[0];

// Human-like solve pacing for YesCaptcha (defaults slower than stock 200/500/100/0.1) —
// Arkose scores interaction timing, so robotic-fast clicks are a tell. All tunable.
const YES_CLICK_MS = Number(process.env.YES_CLICK_MS) || 1500; // base per-click interval (jittered)
const YES_PREPAGE_MS = Number(process.env.YES_PREPAGE_MS) || 3000; // dwell before clicking Start/verify
const YES_SUBMIT_MS = Number(process.env.YES_SUBMIT_MS) || 1200; // delay before submitting a wave
const YES_SUBMIT_JITTER = Number(process.env.YES_SUBMIT_JITTER) || 0.4; // submit-delay float rate

if (!ZENROWS_USER) {
  console.error("ZENROWS_USER required");
  process.exit(1);
}
if (!ZENROWS_PASS) {
  console.error("ZENROWS_PASS required");
  process.exit(1);
}
if (!YESCAPTCHA_KEY) {
  console.error("YESCAPTCHA_KEY required");
  process.exit(1);
}

// Replace the (empty) clientKey literal in a file, asserting the swap happened
function patchClientKey(file, key) {
  const patched = readFileSync(file, "utf8").replace(
    /clientKey:\s*["'][^"']*["']/,
    `clientKey: "${key}"`,
  );
  if (!patched.includes(`clientKey: "${key}"`))
    throw new Error(`failed to inject clientKey into ${path.basename(file)}`);
  writeFileSync(file, patched);
}

// Slow the solve pacing to human-like values in a file (stock is 200/500/100/0.1).
// Both config.js and background.js carry these defaults — patch whichever seeds storage.
function patchTiming(file) {
  const src = readFileSync(file, "utf8")
    .replace(/times:\s*200\b/g, `times:${YES_CLICK_MS}`)
    .replace(
      /checkBoxClickDelayTime:\s*"500"/g,
      `checkBoxClickDelayTime:"${YES_PREPAGE_MS}"`,
    )
    .replace(
      /autoSubmitDelayTime:\s*100\b/g,
      `autoSubmitDelayTime:${YES_SUBMIT_MS}`,
    )
    .replace(
      /autoSubmitDelayFloatRate:\s*[\d.]+/g,
      `autoSubmitDelayFloatRate:${YES_SUBMIT_JITTER}`,
    );
  writeFileSync(file, src);
}

// Don't copy the web-store _metadata/ signature into the temp copy: we modify files
// below, and its presence lets Chrome content-verify (and reject) the modified copy.
const skipMetadata = (src) => path.basename(src) !== "_metadata";

// Copy an extension into a fresh temp dir, returning it only if the snapshot is
// complete. Returns null on any failure — including cpSync throwing because Chrome
// deleted the source version dir mid-copy while finalizing an update — cleaning up
// the temp dir so the caller can fall back.
function snapshotExtension(source, prefix, isComplete) {
  const dir = mkdtempSync(path.join(tmpdir(), prefix));
  try {
    cpSync(source, dir, { recursive: true, filter: skipMetadata });
    if (isComplete(dir)) return dir;
  } catch {}
  rmSync(dir, { recursive: true, force: true });
  return null;
}

// Snapshot an extension into a temp dir, verifying the copy is complete. Chrome's
// live extension dir mutates during auto-updates, so a snapshot can land missing a
// manifest-referenced file — Chrome then refuses the whole extension ("Could not
// load JavaScript/CSS '…' for script"). If the snapshot is unusable, fall back to
// the bundled copy; the auto-updated one is picked up on the next restart. `extra`
// lists non-manifest files the build step needs (e.g. config.js, configs.json).
function copyExtension(source, fallback, prefix, extra = []) {
  const isComplete = (d) =>
    isExtensionComplete(d) && extra.every((f) => existsSync(path.join(d, f)));
  const dir = snapshotExtension(source, prefix, isComplete);
  if (dir) return dir;
  if (source === fallback)
    throw new Error(
      `bundled extension ${fallback} is incomplete or unreadable`,
    );
  WARN(`unusable copy from ${source} — falling back to bundled ${fallback}`);
  const bundledDir = snapshotExtension(fallback, prefix, isComplete);
  if (!bundledDir)
    throw new Error(
      `bundled extension ${fallback} is incomplete or unreadable`,
    );
  return bundledDir;
}

// Non-manifest files each builder reads after copying — a snapshot missing one must
// fall back (copyExtension's `extra`) instead of crashing the patch step, and the same
// list re-verifies a cached copy before each launch (see makeBrowserProvider).
const YES_EXTRA = ["config.js"];
const OMO_EXTRA = ["configs.json"];

// Inject the YesCaptcha key into a temp copy of the extension. 1.4.5 seeds the key
// into chrome.storage from BOTH config.js (imported by the service worker) and
// background.js's own defaults — whichever wins the race. Patch both, or the empty
// default can clobber the injected key.
function buildYesExtension(key) {
  const dir = copyExtension(
    YES_EXTENSION_SOURCE,
    YES_BUNDLED,
    "yescaptcha-",
    YES_EXTRA,
  );
  patchClientKey(path.join(dir, "config.js"), key);
  patchClientKey(path.join(dir, "background.js"), key);
  patchTiming(path.join(dir, "config.js"));
  patchTiming(path.join(dir, "background.js"));
  return dir;
}

// Inject the OmoCaptcha key into a temp copy of the extension (configs.json).
// The extension background seeds chrome.storage from configs.json on a fresh profile.
function buildOmoExtension(key) {
  const dir = copyExtension(
    OMO_EXTENSION_SOURCE,
    OMO_BUNDLED,
    "omocaptcha-",
    OMO_EXTRA,
  );
  const configPath = path.join(dir, "configs.json");
  const cfg = JSON.parse(readFileSync(configPath, "utf8"));
  cfg.api_key = key;
  writeFileSync(configPath, JSON.stringify(cfg, null, 2));
  return dir;
}

// A provider clears one account and confirms it with our own join-game probe:
// solve(ctx) resolves true only once the account actually comes back clean.
//
// A browser provider owns a built extension copy and hands out a launch-ready dir. The
// copy is built once up front (fail-fast + reused while intact), but files can vanish
// from %TEMP% mid-run — Storage Sense, antivirus, temp cleaners — and Chrome then refuses
// to load it ("Could not load JavaScript/CSS '…' for script"). acquire() re-verifies
// before each launch and, if the cached copy lost files, builds a throwaway copy just
// for that launch (never mutating the shared dir — concurrent launches still use it).
function makeBrowserProvider({ name, retries, extra, build }) {
  const dir = build();
  const intact = (d) =>
    isExtensionComplete(d) && extra.every((f) => existsSync(path.join(d, f)));
  const provider = {
    name,
    retries,
    acquire() {
      if (intact(dir)) return { dir, ephemeral: false };
      WARN(
        `${name} extension copy ${dir} lost files — rebuilding for this launch`,
      );
      return { dir: build(), ephemeral: true };
    },
    solve: (ctx) => solveViaChallengePage(ctx, provider),
  };
  return provider;
}

// Provider order via PROVIDER_ORDER (e.g. "yes,omo") — default NegTVN first (no
// browser, so it costs no GPU and no proxy session), then the extension providers.
// NegTVN and Omo are skipped when unkeyed.
const PROVIDER_DEFS = {
  neg: NEGTVN_KEY
    ? { name: "NegTVN", retries: NEGTVN_RETRIES, solve: solveViaNegtvn }
    : null,
  omo: OMOCAPTCHA_KEY
    ? makeBrowserProvider({
        name: "OmoCaptcha",
        retries: OMO_RETRIES,
        extra: OMO_EXTRA,
        build: () => buildOmoExtension(OMOCAPTCHA_KEY),
      })
    : null,
  yes: makeBrowserProvider({
    name: "YesCaptcha",
    retries: YES_RETRIES,
    extra: YES_EXTRA,
    build: () => buildYesExtension(YESCAPTCHA_KEY),
  }),
};
const PROVIDER_ORDER = (process.env.PROVIDER_ORDER || "neg,omo,yes")
  .toLowerCase()
  .split(",")
  .map((s) => s.trim());
const PROVIDERS = PROVIDER_ORDER.map((k) => PROVIDER_DEFS[k]).filter(Boolean);

const prisma = new PrismaClient();

// ─── discord ───────────────────────────────────────────────────────────────

const DISCORD_CAPTCHA = 0xf59e0b;
const DISCORD_SUCCESS = 0x22c55e;
const DISCORD_FAILED = 0xef4444;

// Best-effort webhook alert — never throws, never blocks the solve loop
function sendDiscordAlert(title, color, fields) {
  if (!DISCORD_WEBHOOK_URL) return;
  undiciFetch(DISCORD_WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      embeds: [{ title, color, fields, timestamp: new Date().toISOString() }],
    }),
  }).catch(() => {});
}

// ─── zenrows ───────────────────────────────────────────────────────────────

function makeSessionId() {
  return Math.random().toString(36).slice(2, 14);
}

// Each try gets its own sticky session: a fresh sessionId pins one exit IP for
// ZenRows' 10-minute session window, reused for BOTH the probe and the browser
// solve so Roblox issues and validates the challenge from the SAME IP. No ttl —
// the session id alone holds the IP far longer than a solve, then the next try
// gets a fresh session/IP.
function getProxy() {
  const sessionId = makeSessionId();
  const password = `${ZENROWS_PASS}_country-${ZENROWS_COUNTRY}_session-${sessionId}`;
  return {
    scheme: "https",
    proxy_address: ZENROWS_HOST,
    port: ZENROWS_PORT,
    username: ZENROWS_USER,
    password,
    sessionId,
  };
}

function makeProxyAgent(proxy) {
  const user = encodeURIComponent(proxy.username);
  const pass = encodeURIComponent(proxy.password);
  return new ProxyAgent(
    `${proxy.scheme}://${user}:${pass}@${proxy.proxy_address}:${proxy.port}`,
  );
}

// Resolve the proxy exit IP's timezone + lat/lon via a lookup through the SAME proxy,
// so the browser clock and geolocation match the IP. Best-effort — falls back to the
// country default timezone with no coordinates.
async function lookupGeo(dispatcher) {
  try {
    const res = await undiciFetch(
      "http://ip-api.com/json/?fields=status,timezone,lat,lon",
      { dispatcher },
    );
    const j = await res.json();
    if (j.status === "success" && j.timezone)
      return { timezone: j.timezone, lat: j.lat, lon: j.lon };
  } catch {}
  return { timezone: FALLBACK_TZ, lat: null, lon: null };
}

function describeErr(e) {
  const parts = [e.message];
  if (e.cause?.code) parts.push(`cause.code=${e.cause.code}`);
  if (e.cause?.message) parts.push(`cause.message=${e.cause.message}`);
  return parts.join(" | ");
}

// ─── database ──────────────────────────────────────────────────────────────

async function loadAccounts() {
  const bots = await prisma.bot.findMany({ where: { enabled: true } });
  const accounts = [];
  for (const bot of bots) {
    const [cookieRow] = await prisma.botCookie.findMany({
      where: { botId: bot.id },
      take: 1,
    });
    if (cookieRow?.cookie) {
      accounts.push({
        id: bot.name,
        botId: bot.id,
        cookie: cookieRow.cookie,
        placeId: bot.placeId,
        status: "unknown",
      });
    }
  }
  return accounts;
}

// ─── roblox probe ──────────────────────────────────────────────────────────

async function getCsrf(cookie, dispatcher) {
  if (!dispatcher)
    throw new Error(
      "getCsrf: dispatcher required — refusing to leak machine IP to Roblox",
    );
  const res = await undiciFetch("https://auth.roblox.com/v2/logout", {
    method: "POST",
    headers: {
      Cookie: `.ROBLOSECURITY=${cookie}`,
      "User-Agent": "Roblox/WinInet",
    },
    dispatcher,
  });
  return res.headers.get("x-csrf-token") || "";
}

async function probeJoin(cookie, placeId, dispatcher) {
  if (!dispatcher)
    throw new Error(
      "probeJoin: dispatcher required — refusing to leak machine IP to Roblox",
    );
  const csrf = await getCsrf(cookie, dispatcher);
  const res = await undiciFetch("https://gamejoin.roblox.com/v1/join-game", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Cookie: `.ROBLOSECURITY=${cookie}`,
      "X-CSRF-TOKEN": csrf,
      "User-Agent": "Roblox/WinInet",
      Accept: "application/json",
    },
    body: JSON.stringify({ placeId: Number(placeId), isTeleport: false }),
    redirect: "manual",
    dispatcher,
  });
  const text = await res.text();
  const headers = Object.fromEntries(res.headers.entries());
  return { status: res.status, headers, text };
}

function classify(result) {
  if (result.status === 200) return "clean";
  if (
    result.status === 403 &&
    (result.headers["rblx-challenge-type"] ||
      result.headers["rblx-challenge-id"] ||
      result.text.includes("unifiedCaptchaId"))
  )
    return "captcha";
  return "failed";
}

// Redemption is async — a cleared account can still answer with the challenge for
// a moment, so re-probe a few times before calling the solve a failure.
async function confirmClear(slotId, acc, dispatcher) {
  for (let probe = 1; probe <= POST_SOLVE_PROBES; probe++) {
    const after = await probeJoin(acc.cookie, acc.placeId, dispatcher);
    const kind = classify(after);
    INFO(
      `[S${slotId}] re-probe ${probe}/${POST_SOLVE_PROBES}: ${kind} (status=${after.status})`,
    );
    if (kind === "clean") return true;
    if (probe < POST_SOLVE_PROBES) await sleep(POST_SOLVE_PROBE_DELAY);
  }
  return false;
}

// ─── negtvn solve (api) ────────────────────────────────────────────────────

// Job statuses NegTVN never moves off — anything else is still in flight
const NEGTVN_TERMINAL = new Set([
  "success",
  "success_no_captcha",
  "no_captcha",
  "failed",
  "dead",
  "cancelled",
  "error",
  "in_progress",
  "already_queued",
  "queue_blacklisted",
  "captcha_failed",
]);
// ...of which only these mean the account should now be clear
const NEGTVN_CLEARED = new Set(["success", "success_no_captcha", "no_captcha"]);

// Read at startup so the low-balance alert can quote solves remaining — NegTVN
// prices per account, so it isn't a constant.
let negtvnPriceCP = 0;
let negtvnLowBalanceAlerted = false;

async function negtvnFetch(endpoint, init) {
  const res = await undiciFetch(`${NEGTVN_BASE_URL}${endpoint}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${NEGTVN_KEY}`,
      "Content-Type": "application/json",
    },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok)
    throw new Error(
      `NegTVN ${endpoint} ${res.status}: ${body.error?.message || body.error?.code || "unknown error"}`,
    );
  return body;
}

const formatPoints = (cp) => `${(cp / 100).toFixed(2)} points`;

// Every /v1/captcha response carries the post-charge balance, so the check rides
// along for free. Latched — alerts on the way down, re-arms once topped up.
function trackBalance(balanceCP) {
  if (balanceCP >= NEGTVN_LOW_BALANCE_CP) {
    negtvnLowBalanceAlerted = false;
    return;
  }
  const solves = negtvnPriceCP ? Math.floor(balanceCP / negtvnPriceCP) : null;
  WARN(
    `NegTVN balance low: ${formatPoints(balanceCP)}${solves === null ? "" : ` (~${solves} solves left)`}`,
  );
  if (negtvnLowBalanceAlerted) return;
  negtvnLowBalanceAlerted = true;
  sendDiscordAlert("💸 NegTVN balance low", DISCORD_FAILED, [
    { name: "Balance", value: formatPoints(balanceCP), inline: true },
    ...(solves === null
      ? []
      : [{ name: "Solves left", value: `~${solves}`, inline: true }]),
  ]);
}

// Validate the key and arm the low-balance alert before the first captcha lands.
async function initNegtvn() {
  const { service_prices: prices } = await negtvnFetch("/v1/auth/me");
  const solve = (prices || []).find((p) => p.service_key === "captcha_solve");
  negtvnPriceCP = Number(solve?.price_cp ?? solve?.default_price_cp ?? 0);
  const { balance_cp: balanceCP } = await negtvnFetch("/v1/balance");
  SYS(
    `NegTVN: ${formatPoints(balanceCP)} balance, ${formatPoints(negtvnPriceCP)}/solve`,
  );
  trackBalance(balanceCP);
}

// Hand the cookie to NegTVN, wait for the job to settle, then confirm with our own
// join-game probe — the job saying "success" is their word, the probe is ours.
async function solveViaNegtvn({ slotId, acc, dispatcher }) {
  const {
    job_id: jobId,
    queued,
    balance_cp: balanceCP,
  } = await negtvnFetch("/v1/captcha", {
    method: "POST",
    body: JSON.stringify({ username: acc.id, cookie: acc.cookie }),
  });
  if (balanceCP != null) trackBalance(balanceCP);
  if (!jobId)
    throw new Error("NegTVN accepted the cookie but returned no job id");
  INFO(
    `[S${slotId}] NegTVN job ${jobId}${queued ? "" : " (not queued — refunded)"}`,
  );

  // No deadline of our own: NegTVN ends every job itself — failed, dead, cancelled and error are
  // all in NEGTVN_TERMINAL — so a timer here only turns their eventual verdict into our error and
  // abandons a solve we already paid for. negtvnFetch throws on a bad response, so an API that
  // stops answering still breaks this loop.
  while (true) {
    await sleep(NEGTVN_POLL_INTERVAL);
    const job = await negtvnFetch(`/v1/jobs/${jobId}`);
    const status = String(job.status || "").toLowerCase();
    if (!NEGTVN_TERMINAL.has(status)) continue;
    if (!NEGTVN_CLEARED.has(status)) {
      WARN(
        `[S${slotId}] NegTVN job ${jobId}: ${status}${job.error_detail ? ` — ${job.error_detail}` : ""}`,
      );
      return false;
    }
    OK(`[S${slotId}] NegTVN job ${jobId}: ${status} — confirming clear...`);
    return confirmClear(slotId, acc, dispatcher);
  }
}

// ─── browser solve (NOVA-style) ────────────────────────────────────────────

const SOLVE_LISTENER_JS = `
(function(){
  var isTop = false;
  try { isTop = (window.top === window); } catch(e) { isTop = false; }

  if (isTop) {
    if (!window._nova_listener_init) {
      window._nova_listener_init = true;
      window._captcha_solved = false;
      window._captcha_token = null;
      window._captcha_error = null;
      window._ext_status = 'waiting';
      window._challenge_completed = false;
      window._omo_status = '';
      window._omo_phase = 'idle';
      window._omo_attempts = 0;
      window._omo_solved = false;
      window._omo_failed = false;
      window._omo_last = '';

      window.addEventListener('message', function(ev) {
        try {
          var d = (typeof ev.data === 'string') ? JSON.parse(ev.data) : ev.data;
          if (!d) return;

          if (d.__nova_omo === true && typeof d.text === 'string') {
            var clean = d.text.replace(/^\\[OMOcaptcha[^\\]]*\\]\\s*/, '').trim();
            if (clean && clean !== window._omo_last) {
              window._omo_last = clean;
              window._omo_status = clean;
              var lc = clean.toLowerCase();
              if (lc.indexOf('successfully solved') !== -1) { window._omo_solved = true; window._omo_phase = 'solved'; }
              else if (lc.indexOf('failed to solve') !== -1 || lc.indexOf('stop function') !== -1) { window._omo_failed = true; window._omo_phase = 'failed'; }
              else if (lc.indexOf('restart') !== -1) { window._omo_attempts++; window._omo_phase = 'retry'; }
              else if (lc.indexOf('no taskid') !== -1 || lc.indexOf('no task result') !== -1 || lc.indexOf('no imagebase64') !== -1) { window._omo_phase = 'error'; }
              else { window._omo_phase = 'solving'; }
            }
            return;
          }

          if (d.eventId === 'challenge-completed' || d.type === 'challenge-completed' || d.message === 'challenge completed') { window._challenge_completed = true; window._captcha_solved = true; window._captcha_token = (d.data && d.data.token) || d.payload || d.data || d; }
          if (d.captchaToken) { window._captcha_solved = true; window._captcha_token = d.captchaToken; }
          if (d.crx === 'yesCaptcha') { window._ext_status = (d.type || '') + ':' + (d.result || ''); }
          if (d.type === 'workStatusChange' && d.result) { window._ext_status = 'work:' + d.result; }
          var r = (d.result || '').toLowerCase();
          if (r.indexOf('success') !== -1 || r.indexOf('solved') !== -1) { window._captcha_solved = true; }
        } catch(e) {}
      });
    }
  }

  // Universal DOM completion bridge (mirrors NOVA's nova-bridge.js). OmoCaptcha
  // emits NO programmatic solve signal — it only renders an Arkose victory screen
  // and a #captcha-message banner. This watches the DOM in every frame and
  // synthesizes the same 'challenge-completed' + captchaToken messages that
  // YesCaptcha posts natively, so the solve loop detects completion either way.
  if (!window.__novaBridgeInit) {
    window.__novaBridgeInit = true;
    var lastText = '';
    var lastToken = '';
    var verifiedSent = false;
    var failedSent = false;

    var RESTART_SELECTORS = [
      '[class*="restart-button"]',
      'a[aria-label="Start over with a different challenge" i]',
      'div[class*="tile-game-fail box screen"] button',
      'div[class*="match-game-fail box screen"] button',
      'div[class*="error box screen"] button',
      'button[id="wrong_children_button"]',
      'button[id="wrongTimeout_children_button"]',
      'button[data-theme="home.verifyButton"]',
      'button[id="home_children_button"]',
      'button[aria-describedby="descriptionVerify"]'
    ];

    function tryRestart() {
      for (var i = 0; i < RESTART_SELECTORS.length; i++) {
        try {
          var els = document.querySelectorAll(RESTART_SELECTORS[i]);
          for (var j = 0; j < els.length; j++) {
            var el = els[j];
            try { el.click(); } catch (e) {}
            try {
              ['pointerdown', 'mousedown', 'mouseup', 'click'].forEach(function (t) {
                el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window }));
              });
            } catch (e) {}
          }
          if (els.length) return true;
        } catch (e) {}
      }
      return false;
    }

    window.addEventListener('message', function (ev) {
      try {
        var d = (typeof ev.data === 'string') ? JSON.parse(ev.data) : ev.data;
        if (d && d.__nova_restart === true) {
          tryRestart();
          verifiedSent = false; failedSent = false; lastText = ''; lastToken = '';
        }
      } catch (e) {}
    });

    function postUp(msg) {
      try { window.top.postMessage(msg, '*'); } catch (e) {}
      try { if (window.parent && window.parent !== window) window.parent.postMessage(msg, '*'); } catch (e) {}
      try { window.postMessage(msg, '*'); } catch (e) {}
    }

    function hasVictory() {
      try {
        if (document.querySelector('[class*="victory box screen"]')) return true;
        if (document.querySelector('#victoryScreen')) return true;
      } catch (e) {}
      return false;
    }

    function hasFail() {
      try {
        if (document.querySelector('[class*="tile-game-fail box screen"]')) return true;
        if (document.querySelector('[class*="match-game-fail box screen"]')) return true;
      } catch (e) {}
      return false;
    }

    function readBanner() {
      try {
        var el = document.getElementById('captcha-message') || document.querySelector('.captcha-message');
        if (!el) return '';
        return (el.innerText || el.textContent || '').trim();
      } catch (e) { return ''; }
    }

    function captureFcToken() {
      try {
        var ins = document.querySelectorAll('input[name="fc-token"]');
        for (var i = 0; i < ins.length; i++) {
          var v = ins[i].value;
          if (v && v.length > 20) return v;
        }
      } catch (e) {}
      return '';
    }

    function scan() {
      var banner = readBanner();
      if (banner && banner !== lastText) {
        lastText = banner;
        postUp({ __nova_omo: true, text: banner });
      }

      var bannerLc = banner.toLowerCase();
      var bannerSolved = (bannerLc.indexOf('successfully solved') !== -1 || bannerLc.indexOf('solved successfully') !== -1);

      if (hasVictory() || bannerSolved) {
        var tok = captureFcToken();
        if (tok && tok !== lastToken) {
          lastToken = tok;
          postUp({ captchaToken: tok });
        }
        if (!verifiedSent) {
          verifiedSent = true;
          postUp({ __nova_omo: true, text: 'Successfully solved captcha (verification complete)' });
          postUp({ eventId: 'challenge-completed', type: 'challenge-completed', payload: tok || '' });
        }
      }

      if (hasFail() && !failedSent) {
        failedSent = true;
        postUp({ __nova_omo: true, text: 'Failed to solve captcha (game-fail screen)' });
      }
    }

    try { scan(); } catch (e) {}
    setInterval(scan, 250);

    try {
      var mo = new MutationObserver(function () { try { scan(); } catch (e) {} });
      var startObserve = function () {
        if (document.body) {
          try { mo.observe(document.body, { childList: true, subtree: true, characterData: true }); } catch (e) {}
        } else {
          setTimeout(startObserve, 50);
        }
      };
      startObserve();
    } catch (e) {}
  }
})();
`;

function buildChallengeUrl(challengeId, challengeMetadataB64) {
  let meta = {};
  try {
    meta = JSON.parse(
      Buffer.from(challengeMetadataB64, "base64").toString("utf8"),
    );
  } catch {}
  const newMeta = {
    captchaToken: "",
    unifiedCaptchaId: meta.unifiedCaptchaId,
    dataExchangeBlob: meta.dataExchangeBlob || "",
    actionType: meta.actionType || "Generic",
    requestPath: "/v1/join-game",
    requestMethod: "POST",
    sharedParameters: {
      shouldAnalyze: false,
      genericChallengeId: challengeId,
      useContinueMode: false,
      renderNativeChallenge: false,
      delayParameters: null,
    },
  };
  const params = new URLSearchParams([
    ["generic-challenge-type", "captcha"],
    ["app-type", "windows"],
    ["generic-challenge-id", challengeId],
    [
      "challenge-metadata-json",
      Buffer.from(JSON.stringify(newMeta)).toString("base64"),
    ],
    ["challenge-type", "generic"],
    ["dark-mode", "false"],
  ]);
  return `https://www.roblox.com/challenge/cdn/hybrid?${params.toString()}`;
}

async function solveViaChallengePage(
  { slotId, acc, challenge, proxy, dispatcher },
  provider,
) {
  if (!proxy)
    throw new Error(
      `[S${slotId}] solveViaChallengePage: proxy required — refusing to launch direct Chrome`,
    );

  const {
    "rblx-challenge-id": challengeId,
    "rblx-challenge-type": challengeType,
    "rblx-challenge-metadata": challengeMetadataB64,
  } = challenge.headers;

  let actionType = "Generic";
  try {
    const inner = JSON.parse(
      Buffer.from(challengeMetadataB64, "base64").toString("utf8"),
    );
    if (inner?.actionType) actionType = inner.actionType;
  } catch {}

  INFO(
    `[S${slotId}] challenge ${challengeId} type=${challengeType} action=${actionType}`,
  );

  // Cascade windows per slot so concurrent solvers don't stack on top of each other
  const posX = ((slotId - 1) * 60) % 720;
  const posY = ((slotId - 1) * 60) % 400;

  // Re-verify the extension copy right before launch — files can vanish from %TEMP%
  // between launches, and Chrome refuses to load an extension missing a referenced file.
  const ext = provider.acquire();

  const browserArgs = [
    `--disable-extensions-except=${ext.dir}`,
    `--load-extension=${ext.dir}`,
    "--no-sandbox",
    "--disable-setuid-sandbox",
    // Hide the automation surface anti-bots probe for
    "--disable-blink-features=AutomationControlled",
    // Stop WebRTC leaking the host IP past the proxy (real IP != exit IP = instant flag)
    "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
    `--window-size=${WINDOW_WIDTH},${WINDOW_HEIGHT}`,
    `--window-position=${posX},${posY}`,
    `--lang=${LOCALE}`,
    `--proxy-server=${proxy.scheme}://${proxy.proxy_address}:${proxy.port}`,
    "--ignore-certificate-errors",
  ];

  // Launch inside the try so a launch rejection still runs the finally (ephemeral
  // extension cleanup).
  let browser;
  try {
    browser = await puppeteer.launch({
      executablePath: CHROME_EXE,
      headless: false,
      // Drop puppeteer's --enable-automation (sets navigator.webdriver + a detectable switch)
      ignoreDefaultArgs: ["--enable-automation"],
      args: browserArgs,
      // null → CSS viewport follows the real window size, like a normal browser
      // (a fixed defaultViewport is a puppeteer fingerprint tell)
      defaultViewport: null,
    });

    const page = await browser.newPage();
    await page.authenticate({
      username: proxy.username,
      password: proxy.password,
    });

    // Align browser timezone / language / geolocation / hardware with the proxy exit
    // IP — every signal must agree with the residential IP (Arkose cross-checks these)
    const geo = await lookupGeo(dispatcher);
    await page.emulateTimezone(geo.timezone).catch(() => {});
    await page.setExtraHTTPHeaders({ "Accept-Language": ACCEPT_LANGUAGE });
    const cdp = await page.createCDPSession();
    await cdp
      .send("Emulation.setLocaleOverride", { locale: LOCALE })
      .catch(() => {});
    if (geo.lat != null && geo.lon != null) {
      await page
        .browserContext()
        .overridePermissions("https://www.roblox.com", ["geolocation"])
        .catch(() => {});
      await page
        .setGeolocation({ latitude: geo.lat, longitude: geo.lon })
        .catch(() => {});
    }
    await page.evaluateOnNewDocument(() => {
      try {
        Object.defineProperty(navigator, "hardwareConcurrency", {
          get: () => 8,
          configurable: true,
        });
      } catch {}
      try {
        Object.defineProperty(navigator, "deviceMemory", {
          get: () => 8,
          configurable: true,
        });
      } catch {}
    });
    INFO(
      `[S${slotId}] geo: tz=${geo.timezone} lang=${LOCALE} loc=${geo.lat != null ? `${geo.lat},${geo.lon}` : "n/a"}`,
    );

    await page.setCookie({
      name: ".ROBLOSECURITY",
      value: acc.cookie,
      domain: ".roblox.com",
      path: "/",
      httpOnly: true,
      secure: true,
    });
    await page.evaluateOnNewDocument(SOLVE_LISTENER_JS);

    const url = buildChallengeUrl(challengeId, challengeMetadataB64);
    INFO(`[S${slotId}] Navigating to challenge page...`);
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30_000 });

    WARN(`[S${slotId}] ${provider.name} solving...`);
    const start = Date.now();
    const deadline = start + SOLVE_TIMEOUT;
    let lastLogged = 0;

    while (Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 1_500));
      const elapsedSec = Math.floor((Date.now() - start) / 1_000);
      const bucket = Math.floor(elapsedSec / 15) * 15;
      if (bucket > lastLogged && bucket > 0) {
        lastLogged = bucket;
        INFO(`[S${slotId}] ${bucket}s elapsed...`);
      }

      let state;
      try {
        state = await page.evaluate(() => ({
          completed: !!window._challenge_completed,
          solved: !!window._captcha_solved,
        }));
      } catch {
        continue;
      }

      // The challenge page redeems the solve itself (POST /challenge/v1/continue)
      // the moment Arkose completes — we must NOT replay it, only let it finish
      // and re-probe to confirm the account is actually cleared.
      if (state?.completed || state?.solved) {
        const tookS = ((Date.now() - start) / 1000).toFixed(1);
        OK(`[S${slotId}] Captcha solved (${tookS}s) — confirming clear...`);
        await sleep(state.completed ? 2_000 : 5_000);
        return confirmClear(slotId, acc, dispatcher);
      }
    }

    throw new Error("solve timeout");
  } finally {
    if (browser) await browser.close().catch(() => {});
    // Guard cleanup so a failed rmSync can't replace the solve/launch result
    if (ext.ephemeral) {
      try {
        rmSync(ext.dir, { recursive: true, force: true });
      } catch {}
    }
  }
}

// ─── solve one account ─────────────────────────────────────────────────────

// Returns the label of whatever cleared the account, or null once every provider
// exhausted its retries — the caller reports it so an alert names the responsible solver.
async function solveAccount(acc, slotId) {
  const lastProvider = PROVIDERS[PROVIDERS.length - 1];

  for (const provider of PROVIDERS) {
    for (let attempt = 1; attempt <= provider.retries; attempt++) {
      // Fresh proxy/session each attempt — a new session sheds a bad exit IP
      const proxy = getProxy();
      if (!proxy)
        throw new Error(
          `[S${slotId}] no proxy available — refusing to leak machine IP to Roblox`,
        );
      const dispatcher = makeProxyAgent(proxy);
      const lastAttempt =
        provider === lastProvider && attempt === provider.retries;
      WARN(
        `[S${slotId}] ${provider.name} attempt ${attempt}/${provider.retries} — fetching fresh challenge... (proxy=${proxy.proxy_address} session=${proxy.sessionId})`,
      );

      let fresh;
      try {
        fresh = await probeJoin(acc.cookie, acc.placeId, dispatcher);
      } catch (e) {
        ERR(`[S${slotId}] probe error: ${describeErr(e)}`);
        if (!lastAttempt) await sleep(RETRY_DELAY);
        continue;
      }

      const kind = classify(fresh);
      if (kind === "clean") {
        OK(`[S${slotId}] Already clean`);
        return "already clean";
      }
      if (kind !== "captcha") {
        WARN(`[S${slotId}] Unexpected status=${fresh.status}`);
        if (!lastAttempt) await sleep(RETRY_DELAY);
        continue;
      }

      try {
        const ok = await provider.solve({
          slotId,
          acc,
          challenge: fresh,
          proxy,
          dispatcher,
        });
        if (ok) {
          OK(
            `[S${slotId}] ${acc.id}: SOLVED via ${provider.name} — Captcha cleared!`,
          );
          return provider.name;
        }
        WARN(
          `[S${slotId}] ${provider.name} solve failed (attempt ${attempt}/${provider.retries})`,
        );
      } catch (e) {
        ERR(`[S${slotId}] solve error: ${describeErr(e)}`);
      }

      if (!lastAttempt) await sleep(RETRY_DELAY);
    }

    if (provider !== lastProvider)
      WARN(
        `[S${slotId}] ${provider.name} exhausted — falling back to ${lastProvider.name}`,
      );
  }

  return null;
}

// ─── main loop ─────────────────────────────────────────────────────────────

async function checkAccounts(accounts) {
  return Promise.all(
    accounts.map(async (acc) => {
      try {
        const dispatcher = makeProxyAgent(getProxy());
        const r = await probeJoin(acc.cookie, acc.placeId, dispatcher);
        return { acc, kind: classify(r), result: r };
      } catch (e) {
        return { acc, kind: "failed", result: null, err: describeErr(e) };
      }
    }),
  );
}

(async () => {
  SYS("Bloxswaps Captcha Poller");
  SYS(`Chrome: ${CHROME_EXE} (${WINDOW_WIDTH}x${WINDOW_HEIGHT})`);
  SYS(`YesCaptcha ext: ${extLabel(YES_EXTENSION_SOURCE)}`);
  SYS(`OmoCaptcha ext: ${extLabel(OMO_EXTENSION_SOURCE)}`);
  SYS(
    `Providers: ${PROVIDERS.map((p) => `${p.name}(${p.retries})`).join(" -> ")}`,
  );
  if (!OMOCAPTCHA_KEY)
    WARN("OMOCAPTCHA_KEY not set — OmoCaptcha disabled, using YesCaptcha only");
  // Best-effort: a NegTVN outage at boot must not stop the browser providers from
  // running — a keyed-but-unreachable NegTVN just fails its attempts and falls back.
  if (NEGTVN_KEY)
    await initNegtvn().catch((e) =>
      WARN(`NegTVN startup check failed: ${e.message}`),
    );
  else WARN("NEGTVN_KEY not set — NegTVN disabled");
  SYS(
    `Proxy: ZenRows ${ZENROWS_HOST}:${ZENROWS_PORT} (${ZENROWS_COUNTRY}, fresh session/IP per try)`,
  );
  SYS(`Concurrency: up to ${MAX_CONCURRENT} solver(s) in parallel`);
  SYS("");

  const pending = new Map();
  let round = 0;

  while (true) {
    round++;
    DIV();
    SYS(`Round #${round}`);

    const accounts = await loadAccounts();
    SYS(`Loaded ${accounts.length} bots from database`);

    const checks = await checkAccounts(accounts);
    let checkClean = 0,
      checkCaptcha = 0,
      checkFailed = 0;

    for (const { acc, kind, err } of checks) {
      if (kind === "clean") {
        checkClean++;
        acc.status = "clean";
        pending.delete(acc.id);
      } else if (kind === "captcha") {
        checkCaptcha++;
        acc.status = "captcha";
        if (!pending.has(acc.id)) {
          WARN(`${acc.id}: CAPTCHA → waiting for slot`);
          pending.set(acc.id, { acc });
          sendDiscordAlert("🧩 Captcha detected", DISCORD_CAPTCHA, [
            { name: "Bot", value: acc.id, inline: true },
          ]);
        }
      } else {
        checkFailed++;
        acc.status = "failed";
        WARN(`${acc.id}: check failed — ${err || "unknown"}`);
      }
    }
    OK(
      `Check done: Clean=${checkClean} Captcha=${checkCaptcha} Failed=${checkFailed}`,
    );

    const toSolve = [...pending.values()];
    let solved = 0;
    if (toSolve.length > 0) {
      const slots = Math.min(MAX_CONCURRENT, toSolve.length);
      INFO(
        `Waiting for ${toSolve.length} solver(s) — up to ${slots} in parallel...`,
      );
      const queue = [...toSolve];
      // Each slot is an independent worker owning its own Chrome + proxy session/IP.
      // Workers pull from a shared queue until it drains, so N accounts solve at once.
      const runSlot = async (slotId) => {
        while (queue.length > 0) {
          const { acc } = queue.shift();
          INFO(`[S${slotId}] Solving -> ${acc.id}`);
          const solver = await solveAccount(acc, slotId);
          if (solver) {
            solved++;
            acc.status = "clean";
            pending.delete(acc.id);
            sendDiscordAlert("✅ Captcha cleared", DISCORD_SUCCESS, [
              { name: "Bot", value: acc.id, inline: true },
              { name: "Solver", value: solver, inline: true },
            ]);
          } else {
            sendDiscordAlert("❌ All attempts failed", DISCORD_FAILED, [
              { name: "Bot", value: acc.id, inline: true },
            ]);
          }
        }
      };
      await Promise.all(
        Array.from({ length: slots }, (_, k) => runSlot(k + 1)),
      );
    }

    OK(
      `Round #${round}: Clean=${checkClean} Solved=${solved} Captcha=${checkCaptcha - solved} Failed=${checkFailed}`,
    );
    // Re-check sooner while captchas are still unsolved, full interval once clear
    const waitMs = pending.size > 0 ? RETRY_POLL_INTERVAL : POLL_INTERVAL;
    if (pending.size > 0)
      INFO(`Waiting ${waitMs / 1000}s (${pending.size} still pending)...`);
    else INFO(`Waiting ${waitMs / 1000}s...`);
    await sleep(waitMs);
  }
})().catch((e) => {
  ERR(`fatal: ${e.message}`);
  process.exit(1);
});
