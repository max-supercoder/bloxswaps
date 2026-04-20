'use strict';

// Captcha poller — reads bots from the database instead of accounts.txt.
// Logic is identical to the working local poller.js.

require('node:fs').existsSync('.env') && require('node:fs').readFileSync('.env', 'utf8')
  .split(/\r?\n/).filter(l => l && !l.startsWith('#'))
  .forEach(l => { const i = l.indexOf('='); if (i > 0) process.env[l.slice(0, i).trim()] ??= l.slice(i + 1).trim().replace(/^"|"$/g, ''); });

const { PrismaClient }                = require('@bloxswaps/database');
const { ProxyAgent, fetch: undiciFetch } = require('undici');
const puppeteerExtra                  = require('puppeteer-extra');
const StealthPlugin                   = require('puppeteer-extra-plugin-stealth');
const { executablePath }              = require('puppeteer');
const { cpSync, mkdtempSync, readFileSync, writeFileSync } = require('node:fs');
const { tmpdir }                      = require('node:os');
const path                            = require('node:path');

puppeteerExtra.use(StealthPlugin());
const puppeteer = puppeteerExtra;

// ─── config ────────────────────────────────────────────────────────────────

const CHROME_EXE       = executablePath();
const EXTENSION_SOURCE = path.join(__dirname, '../captcha-extension');
const POLL_INTERVAL    = Number(process.env.POLL_INTERVAL) || 300_000;
const SOLVE_TIMEOUT    = Number(process.env.SOLVE_TIMEOUT) || 180_000;
const WEBSHARE_API_KEY = process.env.WEBSHARE_API_KEY;
const YESCAPTCHA_KEY   = process.env.YESCAPTCHA_KEY;

if (!WEBSHARE_API_KEY) { console.error('WEBSHARE_API_KEY required'); process.exit(1); }
if (!YESCAPTCHA_KEY)   { console.error('YESCAPTCHA_KEY required');   process.exit(1); }

// Inject YesCaptcha key into a temp copy of the extension
function buildExtension(key) {
  const dir = mkdtempSync(path.join(tmpdir(), 'yescaptcha-'));
  cpSync(EXTENSION_SOURCE, dir, { recursive: true });
  const configPath = path.join(dir, 'config.js');
  writeFileSync(configPath, readFileSync(configPath, 'utf8').replace(/clientKey:\s*'[^']*'/, `clientKey: '${key}'`));
  return dir;
}

const EXTENSION_DIR = buildExtension(YESCAPTCHA_KEY);

const prisma = new PrismaClient();

// ─── logging ───────────────────────────────────────────────────────────────

const pad = (s, w) => String(s).padEnd(w);
const ts  = () => {
  const d = new Date();
  return [d.getHours(), d.getMinutes(), d.getSeconds()].map(n => String(n).padStart(2, '0')).join(':');
};

const SYS  = (m) => console.log(`  ${ts()}   ${pad('SYS',  6)} ${m}`);
const INFO = (m) => console.log(`  ${ts()}   ${pad('INFO', 6)} ${m}`);
const OK   = (m) => console.log(`  ${ts()}    ${pad('OK',   5)} ${m}`);
const WARN = (m) => console.log(`  ${ts()}   ${pad('WARN', 6)} ${m}`);
const ERR  = (m) => console.log(`  ${ts()}   ${pad('ERR',  6)} ${m}`);
const DIV  = ()  => console.log(`  ${ts()}   SYS    ──────────────────────────────────────────────────`);

// ─── webshare proxies ──────────────────────────────────────────────────────

let _proxies = [];

async function loadWebshareProxies() {
  const url = new URL('https://proxy.webshare.io/api/v2/proxy/list/');
  url.searchParams.set('mode', 'direct');
  url.searchParams.set('page', '1');
  url.searchParams.set('page_size', '100');
  const res  = await fetch(url.href, { headers: { Authorization: `Token ${WEBSHARE_API_KEY}` } });
  const data = await res.json();
  _proxies = (data.results || []).filter(p => p.valid);
  SYS(`Webshare proxies loaded: ${_proxies.length}`);
  return _proxies;
}

function getProxy(index) {
  if (!_proxies.length) return null;
  return _proxies[index % _proxies.length];
}

function makeProxyAgent(proxy) {
  return new ProxyAgent(`http://${proxy.username}:${proxy.password}@${proxy.proxy_address}:${proxy.port}`);
}

// ─── database ──────────────────────────────────────────────────────────────

async function loadAccounts() {
  const bots = await prisma.bot.findMany({ where: { enabled: true } });
  const accounts = [];
  for (const bot of bots) {
    const [cookieRow] = await prisma.botCookie.findMany({ where: { botId: bot.id }, take: 1 });
    if (cookieRow?.cookie) {
      accounts.push({ id: bot.name, botId: bot.id, cookie: cookieRow.cookie, placeId: bot.placeId, status: 'unknown' });
    }
  }
  return accounts;
}

// ─── roblox probe ──────────────────────────────────────────────────────────

async function getCsrf(cookie, dispatcher = null) {
  const init = { method: 'POST', headers: { Cookie: `.ROBLOSECURITY=${cookie}`, 'User-Agent': 'Roblox/WinInet' } };
  if (dispatcher) init.dispatcher = dispatcher;
  const res = await undiciFetch('https://auth.roblox.com/v2/logout', init);
  return res.headers.get('x-csrf-token') || '';
}

async function probeJoin(cookie, placeId, dispatcher = null) {
  const csrf = await getCsrf(cookie, dispatcher);
  const init = {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: `.ROBLOSECURITY=${cookie}`,
      'X-CSRF-TOKEN': csrf,
      'User-Agent': 'Roblox/WinInet',
      Accept: 'application/json',
    },
    body: JSON.stringify({ placeId: Number(placeId), isTeleport: false }),
    redirect: 'manual',
  };
  if (dispatcher) init.dispatcher = dispatcher;
  const res = await undiciFetch('https://gamejoin.roblox.com/v1/join-game', init);
  const text = await res.text();
  const headers = Object.fromEntries(res.headers.entries());
  return { status: res.status, headers, text };
}

function classify(result) {
  if (result.status === 200) return 'clean';
  if (result.status === 403 &&
      (result.headers['rblx-challenge-type'] ||
       result.headers['rblx-challenge-id']   ||
       result.text.includes('unifiedCaptchaId'))) return 'captcha';
  return 'failed';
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

          if (d.eventId === 'challenge-completed' || d.type === 'challenge-completed') { window._challenge_completed = true; window._captcha_solved = true; window._captcha_token = d.payload || d.data || d; }
          if (d.captchaToken) { window._captcha_solved = true; window._captcha_token = d.captchaToken; }
          if (d.crx === 'yesCaptcha') { window._ext_status = (d.type || '') + ':' + (d.result || ''); }
          if (d.type === 'workStatusChange' && d.result) { window._ext_status = 'work:' + d.result; }
          var r = (d.result || '').toLowerCase();
          if (r.indexOf('success') !== -1 || r.indexOf('solved') !== -1) { window._captcha_solved = true; }
        } catch(e) {}
      });
    }
  }

  if (!window._nova_omo_watch) {
    window._nova_omo_watch = true;
    var lastText = '';
    function send(t) { try { var msg = { __nova_omo: true, text: t }; if (isTop) { window.postMessage(msg, '*'); } else { try { window.top.postMessage(msg, '*'); } catch(e) {} try { window.parent.postMessage(msg, '*'); } catch(e) {} } } catch(e) {} }
    function tick() { try { var n = document.getElementById('captcha-message'); if (!n) return; var t = (n.innerText || n.textContent || '').trim(); if (!t || t === lastText) return; lastText = t; send(t); } catch(e) {} }
    setInterval(tick, 200);
  }
})();
`;

function buildChallengeUrl(challengeId, challengeMetadataB64) {
  let meta = {};
  try { meta = JSON.parse(Buffer.from(challengeMetadataB64, 'base64').toString('utf8')); } catch {}
  const newMeta = {
    captchaToken: '',
    unifiedCaptchaId: meta.unifiedCaptchaId,
    dataExchangeBlob: meta.dataExchangeBlob || '',
    actionType: meta.actionType || 'Generic',
    requestPath: '/v1/join-game',
    requestMethod: 'POST',
    sharedParameters: { shouldAnalyze: false, genericChallengeId: challengeId, useContinueMode: false, renderNativeChallenge: false, delayParameters: null },
  };
  const params = new URLSearchParams([
    ['generic-challenge-type', 'captcha'],
    ['app-type', 'windows'],
    ['generic-challenge-id', challengeId],
    ['challenge-metadata-json', Buffer.from(JSON.stringify(newMeta)).toString('base64')],
    ['challenge-type', 'generic'],
    ['dark-mode', 'false'],
  ]);
  return `https://www.roblox.com/challenge/cdn/hybrid?${params.toString()}`;
}

function buildVerifyJS({ challengeId, actionType, placeId, unifiedCaptchaId }) {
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

async function solveViaChallengePage(slotId, acc, challenge, proxy = null) {
  const { 'rblx-challenge-id': challengeId, 'rblx-challenge-type': challengeType, 'rblx-challenge-metadata': challengeMetadataB64 } = challenge.headers;

  let actionType = 'Generic';
  let unifiedCaptchaId = challengeId;
  try {
    const inner = JSON.parse(Buffer.from(challengeMetadataB64, 'base64').toString('utf8'));
    if (inner?.actionType) actionType = inner.actionType;
    unifiedCaptchaId = inner?.unifiedCaptchaId || challengeId;
  } catch {}

  INFO(`[S${slotId}] challenge ${challengeId} type=${challengeType} action=${actionType}`);

  const browserArgs = [
    `--disable-extensions-except=${EXTENSION_DIR}`,
    `--load-extension=${EXTENSION_DIR}`,
    '--no-sandbox', '--disable-setuid-sandbox', '--window-size=900,700',
  ];
  if (proxy) browserArgs.push(`--proxy-server=${proxy.proxy_address}:${proxy.port}`);

  const browser = await puppeteer.launch({
    executablePath: CHROME_EXE,
    headless: false,
    args: browserArgs,
    defaultViewport: { width: 900, height: 700 },
  });

  try {
    const page = await browser.newPage();
    if (proxy) await page.authenticate({ username: proxy.username, password: proxy.password });

    await page.setCookie({ name: '.ROBLOSECURITY', value: acc.cookie, domain: '.roblox.com', path: '/', httpOnly: true, secure: true });
    await page.evaluateOnNewDocument(SOLVE_LISTENER_JS);

    const url = buildChallengeUrl(challengeId, challengeMetadataB64);
    INFO(`[S${slotId}] Navigating to challenge page...`);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 });

    WARN(`[S${slotId}] Extension solving...`);
    const start = Date.now();
    const deadline = start + SOLVE_TIMEOUT;
    let lastLogged = 0;

    while (Date.now() < deadline) {
      await new Promise(r => setTimeout(r, 1_500));
      const elapsedSec = Math.floor((Date.now() - start) / 1_000);
      const bucket = Math.floor(elapsedSec / 15) * 15;
      if (bucket > lastLogged && bucket > 0) { lastLogged = bucket; INFO(`[S${slotId}] ${bucket}s elapsed...`); }

      let state;
      try { state = await page.evaluate(() => ({ solved: !!window._captcha_solved, token: window._captcha_token || null })); } catch { continue; }

      if (state?.token || state?.solved) {
        const tookS = ((Date.now() - start) / 1000).toFixed(1);
        OK(`[S${slotId}] Token received ${tookS}s`);
        WARN(`[S${slotId}] Force submit...`);
        try {
          const verify = await page.evaluate(buildVerifyJS({ challengeId, challengeType, actionType, placeId: acc.placeId, unifiedCaptchaId }));
          INFO(`[S${slotId}] continue=${verify.continueStatus} join=${verify.joinStatus}`);
          return verify.joinStatus === 200;
        } catch (e) {
          WARN(`[S${slotId}] verify JS error: ${e.message}`);
          return false;
        }
      }
    }

    throw new Error('solve timeout');
  } finally {
    await browser.close().catch(() => {});
  }
}

// ─── solve one account ─────────────────────────────────────────────────────

async function solveAccount(acc, slotId) {
  const proxy      = getProxy(slotId - 1);
  const dispatcher = proxy ? makeProxyAgent(proxy) : null;
  WARN(`[S${slotId}] Fetching fresh challenge... (proxy=${proxy ? proxy.proxy_address : 'none'})`);
  const fresh = await probeJoin(acc.cookie, acc.placeId, dispatcher);
  const kind  = classify(fresh);
  if (kind === 'clean')   { OK(`[S${slotId}] Already clean`); return true; }
  if (kind !== 'captcha') { WARN(`[S${slotId}] Unexpected status=${fresh.status}`); return false; }

  try {
    const ok = await solveViaChallengePage(slotId, acc, fresh, proxy);
    if (ok) OK(`[S${slotId}] ${acc.id}: SOLVED — Captcha cleared!`);
    else    WARN(`[S${slotId}] Solve failed`);
    return ok;
  } catch (e) {
    ERR(`[S${slotId}] solve error: ${e.message}`);
    return false;
  }
}

// ─── main loop ─────────────────────────────────────────────────────────────

async function checkAccounts(accounts) {
  return Promise.all(accounts.map(async acc => {
    try {
      const proxy = getProxy(Math.floor(Math.random() * _proxies.length));
      const dispatcher = proxy ? makeProxyAgent(proxy) : null;
      const r = await probeJoin(acc.cookie, acc.placeId, dispatcher);
      return { acc, kind: classify(r), result: r };
    } catch (e) {
      return { acc, kind: 'failed', result: null, err: e.message };
    }
  }));
}

(async () => {
  SYS('Bloxswaps Captcha Poller');
  SYS(`Chrome: ${CHROME_EXE}`);
  SYS(`Extension: ${EXTENSION_DIR}`);
  SYS('');

  await loadWebshareProxies();
  if (!_proxies.length) { ERR('No proxies loaded — check WEBSHARE_API_KEY'); process.exit(1); }

  await new Promise(r => setTimeout(r, 1_000));

  const pending = new Map();
  let round = 0;

  while (true) {
    round++;
    DIV();
    SYS(`Round #${round}`);

    const accounts = await loadAccounts();
    SYS(`Loaded ${accounts.length} bots from database`);

    const checks = await checkAccounts(accounts);
    let checkClean = 0, checkCaptcha = 0, checkFailed = 0;

    for (const { acc, kind } of checks) {
      if (kind === 'clean')        { checkClean++;   acc.status = 'clean';   pending.delete(acc.id); }
      else if (kind === 'captcha') { checkCaptcha++; acc.status = 'captcha'; if (!pending.has(acc.id)) { WARN(`${acc.id}: CAPTCHA → waiting for slot`); pending.set(acc.id, { acc }); } }
      else                         { checkFailed++;  acc.status = 'failed'; }
    }
    OK(`Check done: Clean=${checkClean} Captcha=${checkCaptcha} Failed=${checkFailed}`);

    const toSolve = [...pending.values()];
    let solved = 0;
    if (toSolve.length > 0) {
      INFO(`Waiting for ${toSolve.length} solver(s)...`);
      let i = 0;
      for (const { acc } of toSolve) {
        i++;
        INFO(`[S${i}] Chrome -> ${acc.id}`);
        const ok = await solveAccount(acc, i);
        if (ok) { solved++; acc.status = 'clean'; pending.delete(acc.id); }
      }
    }

    OK(`Round #${round}: Clean=${checkClean} Solved=${solved} Captcha=${checkCaptcha - solved} Failed=${checkFailed}`);
    INFO(`Waiting ${POLL_INTERVAL / 1000}s...`);
    await new Promise(r => setTimeout(r, POLL_INTERVAL));
  }
})().catch(e => { ERR(`fatal: ${e.message}`); process.exit(1); });
