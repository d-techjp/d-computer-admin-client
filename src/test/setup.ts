import { afterEach } from "vitest";

// Testing Library chỉ tự gỡ component sau mỗi test khi bật `globals`. Không gỡ thì hook của
// test trước vẫn nghe phím trên `window` và làm sai test sau.
afterEach(async () => {
  if (typeof document === "undefined") return;
  const { cleanup } = await import("@testing-library/react");
  cleanup();
});
