import "dotenv/config";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { executablePath } from "puppeteer";
import puppeteerExtra from "puppeteer-extra";
import StealthPlugin from "puppeteer-extra-plugin-stealth";
import { ProxyAgent } from "undici";

// ZenRows' superproxy presents a non-public-CA cert on its TLS endpoint, so
// cert validation has to be off for that connection. NOTE: this is
// process-wide — it disables TLS verification for every connection this agent
// makes. Accepted because the agent only talks to Roblox (through the proxy)
// and serves its own local HTTP API.
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";

puppeteerExtra.use(StealthPlugin());
export const puppeteer = puppeteerExtra;

export const CHROME_EXE = executablePath();

const EXTENSION_SOURCE = path.join(__dirname, "../captcha-extension");

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`${name} required`);
    process.exit(1);
  }
  return value;
}

const YESCAPTCHA_KEY = requireEnv("YESCAPTCHA_KEY");
const ZENROWS_USER = requireEnv("ZENROWS_USER");
const ZENROWS_PASS = requireEnv("ZENROWS_PASS");
const ZENROWS_HOST = process.env.ZENROWS_HOST || "superproxy.zenrows.com";
const ZENROWS_PORT = Number(process.env.ZENROWS_PORT) || 1338;
const ZENROWS_COUNTRY = process.env.ZENROWS_COUNTRY || "ca";
const ZENROWS_TTL = process.env.ZENROWS_TTL || "10m";

// Inject the YesCaptcha client key into a temp copy of the extension.
function buildExtension(key: string): string {
  const dir = mkdtempSync(path.join(tmpdir(), "yescaptcha-"));
  cpSync(EXTENSION_SOURCE, dir, { recursive: true });
  const configPath = path.join(dir, "config.js");
  const original = readFileSync(configPath, "utf8");
  const patched = original.replace(
    /clientKey:\s*'[^']*'/,
    `clientKey: '${key}'`,
  );
  if (patched === original) {
    throw new Error(`clientKey pattern not found in ${configPath}`);
  }
  writeFileSync(configPath, patched);
  return dir;
}

export const EXTENSION_DIR = buildExtension(YESCAPTCHA_KEY);

export interface ProxyDescriptor {
  scheme: string;
  proxy_address: string;
  port: number;
  username: string;
  password: string;
  sessionId: string;
}

// A fresh ZenRows session per call → a different exit IP, sidestepping per-IP 429s.
export function getProxy(): ProxyDescriptor {
  const sessionId = Math.random().toString(36).slice(2, 14);
  const password = `${ZENROWS_PASS}_country-${ZENROWS_COUNTRY}_ttl-${ZENROWS_TTL}_session-${sessionId}`;
  return {
    scheme: "https",
    proxy_address: ZENROWS_HOST,
    port: ZENROWS_PORT,
    username: ZENROWS_USER,
    password,
    sessionId,
  };
}

export function makeProxyAgent(proxy: ProxyDescriptor): ProxyAgent {
  const user = encodeURIComponent(proxy.username);
  const pass = encodeURIComponent(proxy.password);
  return new ProxyAgent(
    `${proxy.scheme}://${user}:${pass}@${proxy.proxy_address}:${proxy.port}`,
  );
}

// Injected into every page: bridges the YesCaptcha extension's solve messages
// onto window._captcha_solved / window._captcha_token for the caller to poll.
export const SOLVE_LISTENER_JS = `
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

declare global {
  interface Window {
    _captcha_solved?: boolean;
    _captcha_token?: unknown;
  }
}
