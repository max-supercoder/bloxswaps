import crypto from 'crypto';
import http from 'http';
import https from 'https';

const nodeOrderedCipherList = crypto.constants.defaultCipherList.split(':');
const fixedCipherList = nodeOrderedCipherList.slice(0, 3);

export const httpAgent = new http.Agent({
  keepAlive: true,
  timeout: 120000,
  maxSockets: 50,
  maxFreeSockets: 10,
  keepAliveMsecs: 30000,
  scheduling: 'fifo',
});

export let httpsAgent: https.Agent;
let lastAgentRecreation = 0;
const AGENT_RECREATION_THROTTLE = 30000;

function shuffleCipherList() {
  const shuffledCipherList = nodeOrderedCipherList
    .slice(3)
    .map((cipher) => ({ cipher, sort: Math.random() }))
    .sort((a, b) => a.sort - b.sort)
    .map(({ cipher }) => cipher);

  return [...fixedCipherList, ...shuffledCipherList].join(':');
}

export function createHttpsAgent() {
  return new https.Agent({
    keepAlive: true,
    rejectUnauthorized: false,
    ciphers: shuffleCipherList(),
    honorCipherOrder: true,
    minVersion: 'TLSv1.2',
    maxVersion: 'TLSv1.3',
    maxSockets: 50,
    maxFreeSockets: 10,
    keepAliveMsecs: 30000,
    scheduling: 'fifo',
  });
}

export function getOrCreateHttpsAgent() {
  if (!httpsAgent) {
    httpsAgent = createHttpsAgent();
  }
  return httpsAgent;
}

export function cleanIdleSockets() {
  if (httpAgent && typeof (httpAgent as any).destroyIdleSockets === 'function') {
    (httpAgent as any).destroyIdleSockets();
  }
  if (httpsAgent && typeof (httpsAgent as any).destroyIdleSockets === 'function') {
    (httpsAgent as any).destroyIdleSockets();
  }
}

/**
 * Recreates the HTTPS agent with a shuffled cipher list if the throttle has elapsed.
 * Returns true if the agent was recreated.
 */
export function recreateHttpsAgentIfNeeded(): boolean {
  const now = Date.now();
  if (now - lastAgentRecreation > AGENT_RECREATION_THROTTLE) {
    if (httpsAgent && typeof (httpsAgent as any).destroyIdleSockets === 'function') {
      (httpsAgent as any).destroyIdleSockets();
    } else if (httpsAgent) {
      httpsAgent.destroy();
    }

    httpsAgent = createHttpsAgent();
    lastAgentRecreation = now;
    return true;
  }
  return false;
}

export function destroyAgents() {
  if (httpAgent) {
    if (typeof (httpAgent as any).destroyIdleSockets === 'function') {
      (httpAgent as any).destroyIdleSockets();
    } else {
      httpAgent.destroy();
    }
  }
  if (httpsAgent) {
    if (typeof (httpsAgent as any).destroyIdleSockets === 'function') {
      (httpsAgent as any).destroyIdleSockets();
    } else {
      httpsAgent.destroy();
    }
  }
}

// Periodic cleanup of idle sockets
setInterval(cleanIdleSockets, 120000);
