import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

// Test logic không cần trình duyệt chạy ở môi trường node. File test hook React tự khai
// `// @vitest-environment jsdom` ở dòng đầu.
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["src/test/setup.ts"],
    restoreMocks: true,
  },
});
