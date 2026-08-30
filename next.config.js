/** @type {import('next').NextConfig} */

// Next.js's Server Actions have built-in CSRF protection: it compares the
// request's Origin header against the Host it's actually running on, and
// aborts with "Invalid Server Actions request" if they don't match. That's
// correct and should stay on — but it also fires for a *legitimate* local
// dev workflow: testing on a phone through a dev tunnel (VS Code Dev
// Tunnels, ngrok, Cloudflare Tunnel, etc.), where the browser's Origin is
// the tunnel's public hostname while the Next dev server only knows itself
// as localhost:3000.
//
// DEV_TUNNEL_ORIGINS lets you opt a specific tunnel hostname into the
// allow-list for local development, without weakening this protection for
// anyone else / in production. Leave it unset and nothing changes.
//
//   DEV_TUNNEL_ORIGINS=vfpkjz34-3000.asse.devtunnels.ms
//
// Comma-separate multiple hostnames if you use more than one. Include the
// port only if the tunnel forwards a non-default port; devtunnels.ms/ngrok
// URLs are plain https hostnames, so usually no port suffix is needed.
const devTunnelOrigins = (process.env.DEV_TUNNEL_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.supabase.co",
      },
    ],
  },
  experimental: {
    serverActions: {
      // Excel import sends the file to a Server Action as a base64 string
      // (~600 rows of plain employee data is only a few hundred KB, but
      // this gives headroom above the 1MB default without going overboard).
      bodySizeLimit: "5mb",
      ...(devTunnelOrigins.length > 0 && {
        allowedOrigins: ["localhost:3000", "127.0.0.1:3000", ...devTunnelOrigins],
      }),
    },
  },
};

module.exports = nextConfig;
