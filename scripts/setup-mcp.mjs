#!/usr/bin/env node

/**
 * Registers local MCP servers for Claude Code.
 * Run once per machine: `node scripts/setup-mcp.mjs`
 *
 * On Windows, stdio servers need a cmd /c wrapper.
 * This script detects the OS and registers them correctly.
 */

import { execSync } from "node:child_process";
import { platform } from "node:os";

const isWindows = platform() === "win32";

const servers = [
  {
    name: "heroui-react",
    command: isWindows ? "cmd" : "npx",
    args: isWindows
      ? ["/c", "npx", "-y", "@heroui/react-mcp@latest"]
      : ["-y", "@heroui/react-mcp@latest"],
  },
  {
    name: "next-devtools",
    command: isWindows ? "cmd" : "npx",
    args: isWindows
      ? ["/c", "npx", "-y", "next-devtools-mcp@latest"]
      : ["-y", "next-devtools-mcp@latest"],
  },
];

for (const server of servers) {
  const argsStr = server.args.map((a) => `"${a}"`).join(" ");
  const cmd = `claude mcp add ${server.name} -s user -- ${server.command} ${argsStr}`;

  console.log(`Adding ${server.name}...`);
  try {
    execSync(cmd, { stdio: "inherit" });
    console.log(`  ✓ ${server.name} registered\n`);
  } catch {
    console.error(`  ✗ Failed to register ${server.name}\n`);
  }
}

console.log("Done! Restart Claude Code to pick up the new servers.");
