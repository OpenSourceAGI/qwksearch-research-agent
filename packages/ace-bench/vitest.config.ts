import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    name: "ace-bench",
    root: import.meta.dirname,
    environment: "node",
    include: ["test/**/*.test.ts"],
    testTimeout: process.env.ACE_BENCH_LIVE === "1" ? 120_000 : 30_000,
  },
});
