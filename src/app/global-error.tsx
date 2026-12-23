"use client";

import { useEffect } from "react";

/**
 * Chốt cuối: bắt lỗi của chính layout gốc (provider, theme), nơi `error.tsx` không với
 * tới. Thay cả tài liệu nên tự mang `<html>`; không dùng antd vì provider của nó nằm
 * trong layout vừa hỏng.
 */
export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[global error]", error.digest, error);
  }, [error]);

  return (
    <html lang="vi">
      <body style={{ fontFamily: "system-ui, sans-serif", textAlign: "center", padding: "20vh 24px" }}>
        <h1 style={{ fontSize: 22 }}>Trang quản trị gặp lỗi</h1>
        <p style={{ color: "#667085" }}>Tải lại trang. Nếu vẫn lỗi, báo cho người phụ trách kỹ thuật.</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{ marginTop: 16, padding: "8px 20px", fontSize: 15, cursor: "pointer" }}
        >
          Tải lại trang
        </button>
      </body>
    </html>
  );
}
