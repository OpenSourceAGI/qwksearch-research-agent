import { defineConfig } from "vite-plus";

export default defineConfig({
  test: {
    name: "scholar-rank",
    root: import.meta.dirname,
    environment: "node",
    include: ["test/**/*.test.ts"],
  },
});
