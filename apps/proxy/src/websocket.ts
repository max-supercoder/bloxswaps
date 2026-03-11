import type http from "node:http";
import net from "node:net";

import { isValidHostname } from "./constants/hostnames.js";
import { getNextProxy } from "./proxy-pool.js";

/**
 * Handles HTTP CONNECT requests (used by HttpsProxyAgent) by tunneling
 * through a Webshare proxy to the target host.
 *
 * Flow: HttpsProxyAgent → CONNECT proxy-app → Webshare CONNECT → target host
 *
 * Once the tunnel is established, the client handles TLS and WebSocket
 * negotiation directly with the target through the raw TCP pipe.
 */
export function handleUpgrade(server: http.Server): void {
  server.on(
    "connect",
    (req: http.IncomingMessage, clientSocket: net.Socket, head: Buffer) => {
      // CONNECT target is in req.url as "hostname:port"
      const [targetHost, targetPortStr] = (req.url || "").split(":");
      const targetPort = Number.parseInt(targetPortStr, 10) || 443;

      console.log(`[WS CONNECT] ${req.url}`);

      // Validate proxykey from headers
      const proxyKey = req.headers.proxykey as string | undefined;
      const key = process.env.PROXY_KEY;
      if (key && proxyKey !== key) {
        clientSocket.end("HTTP/1.1 407 Proxy Authentication Required\r\n\r\n");
        return;
      }

      // For CONNECT, the hostname is the target itself
      if (!targetHost || !isValidHostname(targetHost)) {
        console.error(`[WS CONNECT] Invalid hostname: ${targetHost}`);
        clientSocket.end("HTTP/1.1 400 Bad Request\r\n\r\n");
        return;
      }

      let proxy: ReturnType<typeof getNextProxy>;
      try {
        proxy = getNextProxy();
      } catch {
        console.error("[WS CONNECT] No proxies available");
        clientSocket.end("HTTP/1.1 502 Bad Gateway\r\n\r\n");
        return;
      }

      console.log(
        `[WS CONNECT] Tunneling ${targetHost}:${targetPort} via ${proxy.host}:${proxy.port}`,
      );

      // Connect to the Webshare HTTP proxy
      const proxySocket = net.connect(proxy.port, proxy.host, () => {
        // Send CONNECT request to Webshare to establish tunnel to target
        const authString = Buffer.from(
          `${proxy.auth.username}:${proxy.auth.password}`,
        ).toString("base64");
        const connectReq = [
          `CONNECT ${targetHost}:${targetPort} HTTP/1.1`,
          `Host: ${targetHost}:${targetPort}`,
          `Proxy-Authorization: Basic ${authString}`,
          "",
          "",
        ].join("\r\n");

        proxySocket.write(connectReq);
      });

      // Wait for the Webshare proxy to confirm the tunnel
      let tunnelEstablished = false;
      let responseBuffer = "";

      proxySocket.once("data", (chunk: Buffer) => {
        responseBuffer += chunk.toString();

        if (!responseBuffer.includes("\r\n\r\n")) {
          proxySocket.once("data", handleTunnelResponse);
          return;
        }

        handleTunnelResponse();
      });

      function handleTunnelResponse(extraChunk?: Buffer) {
        if (extraChunk) responseBuffer += extraChunk.toString();

        const statusLine = responseBuffer.split("\r\n")[0];
        const statusCode = Number.parseInt(statusLine.split(" ")[1], 10);

        if (statusCode !== 200) {
          console.error(`[WS CONNECT] Webshare CONNECT failed: ${statusLine}`);
          clientSocket.end("HTTP/1.1 502 Bad Gateway\r\n\r\n");
          proxySocket.destroy();
          return;
        }

        tunnelEstablished = true;
        console.log(
          `[WS CONNECT] Tunnel established to ${targetHost}:${targetPort}`,
        );

        // Tell the client the tunnel is ready — client will do TLS + WS handshake itself
        clientSocket.write("HTTP/1.1 200 Connection Established\r\n\r\n");

        // Forward any buffered head data
        if (head.length > 0) {
          proxySocket.write(head);
        }

        // Check if Webshare sent extra data after the 200 response headers
        const headerEnd = responseBuffer.indexOf("\r\n\r\n");
        const extra = responseBuffer.slice(headerEnd + 4);
        if (extra.length > 0) {
          clientSocket.write(extra);
        }

        // Pipe raw TCP in both directions
        proxySocket.pipe(clientSocket);
        clientSocket.pipe(proxySocket);
      }

      proxySocket.on("error", (err) => {
        console.error(`[WS CONNECT] Proxy socket error: ${err.message}`);
        if (!tunnelEstablished) {
          clientSocket.end("HTTP/1.1 502 Bad Gateway\r\n\r\n");
        } else {
          clientSocket.end();
        }
      });

      clientSocket.on("error", (err) => {
        console.error(`[WS CONNECT] Client socket error: ${err.message}`);
        proxySocket.destroy();
      });

      clientSocket.on("close", () => {
        proxySocket.destroy();
      });

      proxySocket.on("close", () => {
        clientSocket.destroy();
      });

      // Timeout for tunnel establishment
      const timeout = setTimeout(() => {
        if (!tunnelEstablished) {
          console.error("[WS CONNECT] Tunnel establishment timed out");
          clientSocket.end("HTTP/1.1 504 Gateway Timeout\r\n\r\n");
          proxySocket.destroy();
        }
      }, 30000);

      proxySocket.once("connect", () => clearTimeout(timeout));
    },
  );
}
