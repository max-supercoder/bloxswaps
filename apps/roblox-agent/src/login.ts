import {
  CHROME_EXE,
  EXTENSION_DIR,
  getProxy,
  puppeteer,
  SOLVE_LISTENER_JS,
} from "./browser";

// 5 min — covers a worst-case captcha solve during login.
const LOGIN_TOTAL_TIMEOUT = 300_000;

export interface RobloxLoginResult {
  cookie: string;
  userId: number | null;
}

type LoginLogger = (message: string) => void;

interface LoginSelectors {
  user: string;
  pw: string;
  btn: string;
}

type FormDiscovery =
  | { ok: true; selectors: LoginSelectors; submitText: string }
  | { ok: false; reason: string };

/**
 * Log into Roblox in a stealth Chrome — the YesCaptcha extension auto-solves
 * the login captcha — routed through a fresh ZenRows session. Returns a
 * fully-settled .ROBLOSECURITY cookie. Credentials are used only in-memory.
 */
export async function loginToRoblox(
  username: string,
  password: string,
  log: LoginLogger = () => {},
): Promise<RobloxLoginResult> {
  const proxy = getProxy();
  log(`Opening browser login (zr session=${proxy.sessionId})...`);

  const browser = await puppeteer.launch({
    executablePath: CHROME_EXE,
    headless: false,
    args: [
      `--disable-extensions-except=${EXTENSION_DIR}`,
      `--load-extension=${EXTENSION_DIR}`,
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--window-size=1100,800",
      `--proxy-server=${proxy.scheme}://${proxy.proxy_address}:${proxy.port}`,
      "--ignore-certificate-errors",
    ],
    defaultViewport: { width: 1100, height: 800 },
  });

  try {
    const page = await browser.newPage();
    await page.authenticate({
      username: proxy.username,
      password: proxy.password,
    });
    await page.evaluateOnNewDocument(SOLVE_LISTENER_JS);

    log("Loading login page...");
    await page.goto("https://www.roblox.com/login", {
      waitUntil: "networkidle2",
      timeout: 60_000,
    });
    // A visible password input proves the React login form has mounted.
    await page.waitForSelector("input[type=password]", {
      visible: true,
      timeout: 30_000,
    });
    await new Promise((r) => setTimeout(r, 1500));

    // A/B-resistant field discovery: Roblox rotates login UI variants, so derive
    // CSS selectors from each element's most distinctive attribute at runtime —
    // puppeteer re-resolves them on every call, surviving React re-renders.
    const discovered = (await page.evaluate(() => {
      const cssEscape = (s: string) => CSS.escape(s);

      const pwInputs = [
        ...document.querySelectorAll<HTMLInputElement>("input[type=password]"),
      ].filter((el) => el.offsetParent !== null);
      if (pwInputs.length === 0)
        return { ok: false, reason: "no visible password input" };
      const pw =
        pwInputs.find((el) =>
          /current-password/i.test(el.getAttribute("autocomplete") || ""),
        ) || pwInputs[0];
      const form = pw.closest("form");
      if (!form)
        return { ok: false, reason: "password input not inside a form" };

      const candidates = [
        ...form.querySelectorAll<HTMLInputElement>("input"),
      ].filter(
        (el) =>
          el !== pw &&
          el.offsetParent !== null &&
          /^(text|email|tel)$/i.test(el.type || ""),
      );
      const userScore = (el: HTMLInputElement) => {
        let s = 0;
        const ac = (el.getAttribute("autocomplete") || "").toLowerCase();
        if (/username/.test(ac)) s += 10;
        if (/email/.test(ac)) s += 5;
        if (/username|email|phone/i.test(el.name || "")) s += 5;
        if (/username|email|phone/i.test(el.id || "")) s += 5;
        if (/username|email|phone/i.test(el.placeholder || "")) s += 3;
        return s;
      };
      const user = candidates.sort((a, b) => userScore(b) - userScore(a))[0];
      if (!user)
        return { ok: false, reason: "no username input in login form" };

      let btn = form.querySelector<HTMLButtonElement>("button[type=submit]");
      if (!btn || btn.disabled) {
        const labels = /^(sign in|log in|login|continue|submit)$/i;
        btn =
          [...form.querySelectorAll<HTMLButtonElement>("button")].find(
            (b) => !b.disabled && labels.test((b.innerText || "").trim()),
          ) || null;
      }
      if (!btn) return { ok: false, reason: "no submit button in login form" };

      if (!form.id)
        form.id = `bot-login-form-${Math.random().toString(36).slice(2, 8)}`;
      const formSel = `#${cssEscape(form.id)}`;

      // Per-element selector: prefer id → name → form-scoped fallback.
      const inputSel = (el: HTMLInputElement, typeFallback: string) =>
        el.id
          ? `#${cssEscape(el.id)}`
          : el.name
            ? `${el.tagName.toLowerCase()}[name="${cssEscape(el.name)}"]`
            : `${formSel} ${typeFallback}`;
      const btnSel = btn.id
        ? `#${cssEscape(btn.id)}`
        : `${formSel} button[type="submit"]`;

      return {
        ok: true,
        selectors: {
          user: inputSel(
            user,
            "input[type=text],input[type=email],input[type=tel]",
          ),
          pw: inputSel(pw, "input[type=password]"),
          btn: btnSel,
        },
        submitText: (btn.innerText || "").trim().slice(0, 40),
      };
    })) as FormDiscovery;
    if (!discovered.ok)
      throw new Error(`Could not locate login form: ${discovered.reason}`);
    const { selectors, submitText } = discovered;
    log(`Login UI variant: submit="${submitText}"`);

    await page.waitForSelector(selectors.user, {
      visible: true,
      timeout: 10_000,
    });
    await page.click(selectors.user, { clickCount: 3 });
    await page.type(selectors.user, username, { delay: 60 });
    await new Promise((r) => setTimeout(r, 400));

    await page.waitForSelector(selectors.pw, {
      visible: true,
      timeout: 10_000,
    });
    await page.click(selectors.pw, { clickCount: 3 });
    await page.type(selectors.pw, password, { delay: 60 });
    await new Promise((r) => setTimeout(r, 600));

    log("Submitting login form...");
    await page.waitForSelector(selectors.btn, {
      visible: true,
      timeout: 10_000,
    });
    await page.click(selectors.btn);

    // Two-phase post-submit wait: (1) .ROBLOSECURITY appears in the cookie jar,
    // (2) the browser navigates off /login and the homepage settles. Returning
    // at phase 1 closes Chrome mid-login (paired cookies, HBA, device trust),
    // leaving a half-cooked session Roblox invalidates on first cross-device use.
    const start = Date.now();
    let lastBucket = 0;
    let cookieValue: string | null = null;

    while (Date.now() - start < LOGIN_TOTAL_TIMEOUT) {
      await new Promise((r) => setTimeout(r, 1500));
      const elapsed = Math.floor((Date.now() - start) / 1000);
      const bucket = Math.floor(elapsed / 15) * 15;
      if (bucket > lastBucket && bucket > 0) {
        lastBucket = bucket;
        log(`Login waiting ${bucket}s...`);
      }

      if (!cookieValue) {
        const cookies = await browser.cookies().catch(() => []);
        const rblxsec = cookies.find(
          (c) => c.name === ".ROBLOSECURITY" && /\.roblox\.com$/.test(c.domain),
        );
        if (rblxsec?.value) {
          cookieValue = rblxsec.value;
          log(
            `Got .ROBLOSECURITY at ${((Date.now() - start) / 1000).toFixed(1)}s — waiting for homepage redirect to settle...`,
          );
        } else {
          const errMsg = await page
            .evaluate(() => {
              const sel = [
                ".form-control-label.text-error",
                ".alert-warning",
                "[data-testid='login-error']",
                ".login-error",
              ].join(",");
              const el = document.querySelector(sel);
              const text = el instanceof HTMLElement ? el.innerText.trim() : "";
              return text.length > 0 ? text : null;
            })
            .catch(() => null);
          if (errMsg) throw new Error(`Login form error: ${errMsg}`);
          continue;
        }
      }

      // Cookie obtained — wait for navigation off /login.
      if (/\/login(\/|\?|$|#)/.test(page.url())) continue;

      log(
        `Navigated to ${page.url()} at ${((Date.now() - start) / 1000).toFixed(1)}s — waiting for networkidle...`,
      );
      try {
        await page.waitForNetworkIdle({ idleTime: 1000, timeout: 30_000 });
      } catch {
        log("networkidle timeout — proceeding anyway");
      }
      await new Promise((r) => setTimeout(r, 2000));

      // Re-pull in case Roblox rotated the cookie during the post-login settle.
      const finalCookies = await browser.cookies().catch(() => []);
      const finalRblxsec = finalCookies.find(
        (c) => c.name === ".ROBLOSECURITY" && /\.roblox\.com$/.test(c.domain),
      );
      const finalCookie = finalRblxsec?.value || cookieValue;
      if (finalRblxsec?.value && finalRblxsec.value !== cookieValue) {
        log(
          "Cookie was rotated during post-login settle — using the newer value",
        );
      }

      let userId: number | null = null;
      for (let attempt = 0; attempt < 4 && userId == null; attempt++) {
        if (attempt > 0) await new Promise((r) => setTimeout(r, 1000));
        userId = await page
          .evaluate(async () => {
            try {
              const r = await fetch(
                "https://users.roblox.com/v1/users/authenticated",
                { credentials: "include" },
              );
              if (!r.ok) return null;
              const j = await r.json();
              return (j?.id ?? null) as number | null;
            } catch {
              return null;
            }
          })
          .catch(() => null);
      }
      log(
        `Login fully settled at ${((Date.now() - start) / 1000).toFixed(1)}s — userId=${userId}`,
      );
      return { cookie: finalCookie, userId };
    }

    throw new Error(
      `loginToRoblox timed out after ${LOGIN_TOTAL_TIMEOUT / 1000}s${cookieValue ? " (got cookie but never navigated off /login)" : ""}`,
    );
  } finally {
    await browser.close().catch(() => {});
  }
}
