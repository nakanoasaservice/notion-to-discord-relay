import { cloudflare } from "@cloudflare/vite-plugin";
import { cloudflareTest } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vite-plus";

export default defineConfig({
  plugins: [cloudflareTest({ config: true }), cloudflare()],
  // Oxlint, with type-aware rules and type checking (replaces tsc --noEmit).
  lint: {
    plugins: ["typescript", "unicorn", "oxc", "import"],
    categories: {
      correctness: "error",
      suspicious: "warn",
    },
    ignorePatterns: [".cloudflare/**"],
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
    rules: { "vite-plus/prefer-vite-plus-imports": "error" },
    overrides: [
      {
        // Test fixtures are partial Notion payloads cast to the full types.
        files: ["test/**"],
        rules: { "typescript/no-unsafe-type-assertion": "off" },
      },
    ],
    options: { typeAware: true, typeCheck: true },
  },
});
