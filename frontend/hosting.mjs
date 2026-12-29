// Static by default. Add the API proxy only after the Spring service is ready.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
const origin = (process.env.BUDGETBUDDY_API_ORIGIN || "").trim();
if (origin && !/^https:\/\/[a-z0-9][a-z0-9-]*\.onrender\.com$/.test(origin))
  throw new Error("Use the HTTPS Render origin without a trailing slash.");
execFileSync("npm", ["run", "build"], {
  stdio: "inherit",
  env: { ...process.env, VITE_SHOWCASE: origin ? "false" : "true" },
});
const config = {
  headers: [
    {
      source: "/(.*)",
      headers: [
        {
          key: "Content-Security-Policy",
          value:
            "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'",
        },
        { key: "Referrer-Policy", value: "no-referrer" },
        { key: "X-Content-Type-Options", value: "nosniff" },
      ],
    },
    {
      source: "/sw.js",
      headers: [{ key: "Cache-Control", value: "no-cache" }],
    },
  ],
};
if (origin) {
  config.rewrites = [
    { source: "/api/:path*", destination: origin + "/api/:path*" },
  ];
  config.headers.push({
    source: "/api/(.*)",
    headers: [{ key: "Cache-Control", value: "private, no-store" }],
  });
}
writeFileSync("dist/vercel.json", JSON.stringify(config, null, 2));
