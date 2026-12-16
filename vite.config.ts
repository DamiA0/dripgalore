import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { cloudflare } from "@cloudflare/vite-plugin";

// The Playwright tests set DG_E2E=1 so the dev server stays fully local and never needs a
// Cloudflare login (Workers AI is remote-only, so /api/ask just falls back to scripted answers).
const e2e = process.env.DG_E2E === "1";

export default defineConfig({
  plugins: [
    react(),
    cloudflare({ viteEnvironment: { name: "worker" }, remoteBindings: !e2e, inspectorPort: e2e ? false : undefined }),
  ],
  environments: {
    worker: { build: { sourcemap: true } },
  },
});
