import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";
// Pure/auth-boundary unit tests must not pass through TanStack's server-function transform.
export default defineConfig({ resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } }, test: { maxWorkers: 2 } });
