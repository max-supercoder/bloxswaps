import { PrismaClient } from "@bloxswaps/database";
import { type Dispatcher, fetch as undiciFetch } from "undici";
import {
  CHROME_EXE,
  EXTENSION_DIR,
  getProxy,
  makeProxyAgent,
  type ProxyDescriptor,
  puppeteer,
  SOLVE_LISTENER_JS,
} from "./browser";
import { startServer } from "./server";

const POLL_INTERVAL = Number(process.env.POLL_INTERVAL) || 300_000;
const SOLVE_TIMEOUT = Number(process.env.SOLVE_TIMEOUT) || 180_000;

const prisma = new PrismaClient();

// ─── logging ───────────────────────────────────────────────────────────────

const pad = (s: string, w: number) => s.padEnd(w);
const ts = () => {
  const d = new Date();
  return [d.getHours(), d.getMinutes(), d.getSeconds()]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
};

const SYS = (m: string) => console.log(`  ${ts()}   ${pad("SYS", 6)} ${m}`);
const INFO = (m: string) => console.log(`  ${ts()}   ${pad("INFO", 6)} ${m}`);
const OK = (m: string) => console.log(`  ${ts()}    ${pad("OK", 5)} ${m}`);
const WARN = (m: string) => console.log(`  ${ts()}   ${pad("WARN", 6)} ${m}`);
const ERR = (m: string) => console.log(`  ${ts()}   ${pad("ERR", 6)} ${m}`);
const DIV = () =>
  console.log(
    `  ${ts()}   SYS    ──────────────────────────────────────────────────`,
  );

function describeErr(e: unknown): string {
  if (!(e instanceof Error)) return String(e);
  const parts = [e.message];
  const cause = e.cause as { code?: string; message?: string } | undefined;
  if (cause?.code) parts.push(`cause.code=${cause.code}`);
  if (cause?.message) parts.push(`cause.message=${cause.message}`);
  return parts.join(" | ");
}

// ─── database ──────────────────────────────────────────────────────────────

interface Account {
  id: string;
  botId: string;
  cookie: string;
  placeId: string | null;
  status: string;
}

async function loadAccounts(): Promise<Account[]> {
  const bots = await prisma.bot.findMany();
  const accounts: Account[] = [];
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

interface ProbeResult {
  status: number;
  headers: Record<string, string>;
  text: string;
}

async function getCsrf(
  cookie: string,
  dispatcher: Dispatcher,
): Promise<string> {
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

async function probeJoin(
  cookie: string,
  placeId: string | null,
  dispatcher: Dispatcher,
): Promise<ProbeResult> {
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
  const headers: Record<string, string> = Object.fromEntries(
    res.headers.entries(),
  );
  return { status: res.status, headers, text };
}

type ProbeKind = "clean" | "captcha" | "failed";

function classify(result: ProbeResult): ProbeKind {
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

// ─── browser solve (NOVA-style) ────────────────────────────────────────────

function buildChallengeUrl(
  challengeId: string,
  challengeMetadataB64: string,
): string {
  let meta: {
    unifiedCaptchaId?: string;
    dataExchangeBlob?: string;
    actionType?: string;
  } = {};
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

function buildVerifyJS(opts: {
  challengeId: string;
  actionType: string;
  placeId: string | null;
  unifiedCaptchaId: string;
}): string {
  const { challengeId, actionType, placeId, unifiedCaptchaId } = opts;
  return `
    (async function(){
      var c = '';
      try {
        var r = await fetch('https://auth.roblox.com/v2/logout', {method:'POST', credentials:'include'});
        c = r.headers.get('x-csrf-token') || '';
      } catch(e) {}

      var t = window._captcha_token || '';
      if (typeof t === 'object') t = t.token || t.captchaToken || JSON.stringify(t);

      var m = JSON.stringify({ unifiedCaptchaId: ${JSON.stringify(unifiedCaptchaId)}, captchaToken: t, actionType: ${JSON.stringify(actionType)} });
      var b = btoa(m);

      var r1Status = 0;
      try {
        var r1 = await fetch('https://apis.roblox.com/challenge/v1/continue', {
          method: 'POST', credentials: 'include',
          headers: {'Content-Type':'application/json', 'x-csrf-token': c},
          body: JSON.stringify({ challengeId: ${JSON.stringify(challengeId)}, challengeType: "captcha", challengeMetadata: m })
        });
        r1Status = r1.status;
        if (r1.status === 403) { var nc = r1.headers.get('x-csrf-token'); if (nc) c = nc; }
      } catch(e) {}

      var r2Status = 0; var r2Body = '';
      try {
        var r2 = await fetch('https://gamejoin.roblox.com/v1/join-game', {
          method: 'POST', credentials: 'include',
          headers: { 'Content-Type': 'application/json', 'x-csrf-token': c, 'rblx-challenge-id': ${JSON.stringify(challengeId)}, 'rblx-challenge-type': 'captcha', 'rblx-challenge-metadata': b },
          body: JSON.stringify({ placeId: ${Number(placeId)}, isTeleport: false })
        });
        r2Status = r2.status;
        r2Body   = await r2.text();
      } catch(e) { r2Body = String(e); }

      return { continueStatus: r1Status, joinStatus: r2Status, joinBody: r2Body };
    })()
  `;
}

interface VerifyResult {
  continueStatus: number;
  joinStatus: number;
  joinBody: string;
}

async function solveViaChallengePage(
  slotId: number,
  acc: Account,
  challenge: ProbeResult,
  proxy: ProxyDescriptor,
): Promise<boolean> {
  const challengeId = challenge.headers["rblx-challenge-id"];
  const challengeType = challenge.headers["rblx-challenge-type"];
  const challengeMetadataB64 = challenge.headers["rblx-challenge-metadata"];
  if (!challengeId || !challengeMetadataB64)
    throw new Error(`[S${slotId}] challenge headers missing id/metadata`);

  let actionType = "Generic";
  let unifiedCaptchaId = challengeId;
  try {
    const inner = JSON.parse(
      Buffer.from(challengeMetadataB64, "base64").toString("utf8"),
    );
    if (inner?.actionType) actionType = inner.actionType;
    unifiedCaptchaId = inner?.unifiedCaptchaId || challengeId;
  } catch {}

  INFO(
    `[S${slotId}] challenge ${challengeId} type=${challengeType} action=${actionType}`,
  );

  const browser = await puppeteer.launch({
    executablePath: CHROME_EXE,
    headless: false,
    args: [
      `--disable-extensions-except=${EXTENSION_DIR}`,
      `--load-extension=${EXTENSION_DIR}`,
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--window-size=900,700",
      `--proxy-server=${proxy.scheme}://${proxy.proxy_address}:${proxy.port}`,
      "--ignore-certificate-errors",
    ],
    defaultViewport: { width: 900, height: 700 },
  });

  try {
    const page = await browser.newPage();
    await page.authenticate({
      username: proxy.username,
      password: proxy.password,
    });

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

    WARN(`[S${slotId}] Extension solving...`);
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

      let state: { solved: boolean; hasToken: boolean };
      try {
        state = await page.evaluate(() => ({
          solved: !!window._captcha_solved,
          hasToken: !!window._captcha_token,
        }));
      } catch {
        continue;
      }

      if (state.hasToken || state.solved) {
        const tookS = ((Date.now() - start) / 1000).toFixed(1);
        OK(`[S${slotId}] Token received ${tookS}s`);
        WARN(`[S${slotId}] Force submit...`);
        try {
          const verify = (await page.evaluate(
            buildVerifyJS({
              challengeId,
              actionType,
              placeId: acc.placeId,
              unifiedCaptchaId,
            }),
          )) as VerifyResult;
          INFO(
            `[S${slotId}] continue=${verify.continueStatus} join=${verify.joinStatus}`,
          );
          return verify.joinStatus === 200;
        } catch (e) {
          WARN(`[S${slotId}] verify JS error: ${describeErr(e)}`);
          return false;
        }
      }
    }

    throw new Error("solve timeout");
  } finally {
    await browser.close().catch(() => {});
  }
}

// ─── solve one account ─────────────────────────────────────────────────────

async function solveAccount(acc: Account, slotId: number): Promise<boolean> {
  const proxy = getProxy();
  const dispatcher = makeProxyAgent(proxy);
  WARN(
    `[S${slotId}] Fetching fresh challenge... (proxy=${proxy.proxy_address} session=${proxy.sessionId})`,
  );

  let fresh: ProbeResult;
  try {
    fresh = await probeJoin(acc.cookie, acc.placeId, dispatcher);
  } catch (e) {
    ERR(`[S${slotId}] probe error: ${describeErr(e)}`);
    return false;
  }

  const kind = classify(fresh);
  if (kind === "clean") {
    OK(`[S${slotId}] Already clean`);
    return true;
  }
  if (kind !== "captcha") {
    WARN(`[S${slotId}] Unexpected status=${fresh.status}`);
    return false;
  }

  try {
    const ok = await solveViaChallengePage(slotId, acc, fresh, proxy);
    if (ok) OK(`[S${slotId}] ${acc.id}: SOLVED — Captcha cleared!`);
    else WARN(`[S${slotId}] Solve failed`);
    return ok;
  } catch (e) {
    ERR(`[S${slotId}] solve error: ${describeErr(e)}`);
    return false;
  }
}

// ─── main loop ─────────────────────────────────────────────────────────────

interface CheckOutcome {
  acc: Account;
  kind: ProbeKind;
  err?: string;
}

async function checkAccounts(accounts: Account[]): Promise<CheckOutcome[]> {
  return Promise.all(
    accounts.map(async (acc): Promise<CheckOutcome> => {
      try {
        const dispatcher = makeProxyAgent(getProxy());
        const r = await probeJoin(acc.cookie, acc.placeId, dispatcher);
        return { acc, kind: classify(r) };
      } catch (e) {
        return { acc, kind: "failed", err: describeErr(e) };
      }
    }),
  );
}

async function main(): Promise<void> {
  SYS("Bloxswaps Roblox Agent");
  SYS(`Chrome: ${CHROME_EXE}`);
  SYS(`Extension: ${EXTENSION_DIR}`);
  startServer();
  SYS("");

  const pending = new Map<string, { acc: Account }>();
  let round = 0;

  while (true) {
    round++;
    DIV();
    SYS(`Round #${round}`);

    const accounts = await loadAccounts();
    SYS(`Loaded ${accounts.length} bots from database`);

    const checks = await checkAccounts(accounts);
    let checkClean = 0;
    let checkCaptcha = 0;
    let checkFailed = 0;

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
      INFO(`Waiting for ${toSolve.length} solver(s)...`);
      let i = 0;
      for (const { acc } of toSolve) {
        i++;
        INFO(`[S${i}] Chrome -> ${acc.id}`);
        const ok = await solveAccount(acc, i);
        if (ok) {
          solved++;
          acc.status = "clean";
          pending.delete(acc.id);
        }
      }
    }

    OK(
      `Round #${round}: Clean=${checkClean} Solved=${solved} Captcha=${checkCaptcha - solved} Failed=${checkFailed}`,
    );
    INFO(`Waiting ${POLL_INTERVAL / 1000}s...`);
    await new Promise((r) => setTimeout(r, POLL_INTERVAL));
  }
}

main().catch((e) => {
  ERR(`fatal: ${describeErr(e)}`);
  process.exit(1);
});
