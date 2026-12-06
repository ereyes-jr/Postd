import type { NextConfig } from "next";
import os from "node:os";

/**
 * Detects a non-internal IPv4 address on the host so the iPad QR pairing dialog
 * can point to the local network dev server automatically.
 */
const VIRTUAL_INTERFACE_PATTERN =
  /vethernet|wsl|loopback|virtualbox|vmware|tailscale|docker|hyper-v/i;

/**
 * Detects a non-internal physical IPv4 address on the host so the iPad QR
 * pairing dialog points to the local network dev server automatically.
 */
function detectLanIp(): string {
  const interfaces = os.networkInterfaces();
  const physicalCandidates: string[] = [];
  const fallbackCandidates: string[] = [];

  for (const [name, entries] of Object.entries(interfaces)) {
    if (!entries) continue;
    const isVirtual = VIRTUAL_INTERFACE_PATTERN.test(name);
    for (const entry of entries) {
      if (entry.family !== "IPv4" || entry.internal) continue;
      if (entry.address.startsWith("169.254.")) continue;

      if (isVirtual) {
        fallbackCandidates.push(entry.address);
        continue;
      }

      const lowerName = name.toLowerCase();
      if (lowerName.includes("wi-fi") || lowerName.includes("wifi") || lowerName.includes("ethernet")) {
        return entry.address;
      }
      physicalCandidates.push(entry.address);
    }
  }

  return physicalCandidates[0] ?? fallbackCandidates[0] ?? "127.0.0.1";
}

const detectedLanIp = detectLanIp();

const nextConfig: NextConfig = {
  ...(process.env.STATIC_EXPORT === "true" ? { output: "export" } : {}),
  ...(detectedLanIp !== "127.0.0.1" ? { allowedDevOrigins: [detectedLanIp] } : {}),
  images: {
    unoptimized: true,
  },
  env: {
    NEXT_PUBLIC_LAN_IP: detectedLanIp,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
