/**
 * Project configuration for the Cloudflare CLI (`cf`).
 * https://developers.cloudflare.com/cf/projects/cloudflare-config/
 */
import { defineConfig } from "cf/config";

// Importing the module (instead of naming its path) lets `cf` type
// `exports` and `ctx.exports` from what src/index.ts really exports.
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
  worker: {
    name: "notion-to-discord-relay",
    compatibilityDate: "2026-02-28",
    entrypoint,
    observability: {
      enabled: true,
    },
    // The generator page (index.html + src/client.tsx) is built by Vite and
    // served for every GET path, so a generated URL opens the form pre-filled.
    assets: {
      notFoundHandling: "single-page-application",
    },
    // Run close to Discord's API rather than close to Notion's sender.
    placement: { mode: "smart" },
  },
});
