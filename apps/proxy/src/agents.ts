import http from "node:http";
import https from "node:https";

// Chrome 120 TLS 1.2 cipher list — fixed order to match Chrome's JA3 fingerprint.
// Node.js always prepends TLS 1.3 ciphers (TLS_AES_*) to this list automatically.
const CHROME_CIPHER_LIST = [
  "ECDHE-ECDSA-AES128-GCM-SHA256",
  "ECDHE-RSA-AES128-GCM-SHA256",
  "ECDHE-ECDSA-AES256-GCM-SHA384",
  "ECDHE-RSA-AES256-GCM-SHA384",
  "ECDHE-ECDSA-CHACHA20-POLY1305",
  "ECDHE-RSA-CHACHA20-POLY1305",
  "ECDHE-RSA-AES128-SHA",
  "ECDHE-RSA-AES256-SHA",
  "AES128-GCM-SHA256",
  "AES256-GCM-SHA384",
  "AES128-SHA",
  "AES256-SHA",
].join(":");

export const httpAgent = new http.Agent({
  keepAlive: true,
  timeout: 120000,
  maxSockets: 50,
  maxFreeSockets: 10,
  keepAliveMsecs: 30000,
  scheduling: "fifo",
});

export let httpsAgent: https.Agent;
let lastAgentRecreation = 0;
const AGENT_RECREATION_THROTTLE = 5000;

export function createHttpsAgent() {
  return new https.Agent({
    keepAlive: true,
    rejectUnauthorized: false,
    ciphers: CHROME_CIPHER_LIST,
    minVersion: "TLSv1.2",
    maxVersion: "TLSv1.3",
    maxSockets: 50,
    maxFreeSockets: 10,
    keepAliveMsecs: 30000,
    scheduling: "fifo",
  });
}

export function getOrCreateHttpsAgent() {
  if (!httpsAgent) httpsAgent = createHttpsAgent();
  return httpsAgent;
}

export function cleanIdleSockets() {
  const h = httpAgent as http.Agent & { destroyIdleSockets?: () => void };
  if (h?.destroyIdleSockets) h.destroyIdleSockets();
  const s = httpsAgent as https.Agent & { destroyIdleSockets?: () => void };
  if (s?.destroyIdleSockets) s.destroyIdleSockets();
}

/**
 * Recreates the HTTPS agent with a fresh connection on IP rotation.
 */
export function recreateHttpsAgentIfNeeded(): boolean {
  const now = Date.now();
  if (now - lastAgentRecreation > AGENT_RECREATION_THROTTLE) {
    if (httpsAgent) httpsAgent.destroy();
    httpsAgent = createHttpsAgent();
    lastAgentRecreation = now;
    return true;
  }
  return false;
}

export function destroyAgents() {
  if (httpAgent) httpAgent.destroy();
  if (httpsAgent) httpsAgent.destroy();
}

// Periodic cleanup of idle sockets
setInterval(cleanIdleSockets, 120000);
