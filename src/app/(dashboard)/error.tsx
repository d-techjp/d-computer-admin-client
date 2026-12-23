"use client";

import { useEffect } from "react";
import { Button, Result } from "antd";

/**
 * Một màn hình lỗi cho cả khu quản trị. Không có file này thì một lỗi lúc render (dữ
 * liệu API lệch kiểu, một component hỏng) thay cả trang bằng màn hình lỗi trống của
 * Next, mất luôn menu — ở quầy POS là thu ngân không còn chỗ nào để bấm.
 *
 * Nằm trong layout của `(dashboard)` nên menu và thanh trên vẫn còn; "Thử lại" dựng
 * lại riêng phần nội dung, không tải lại cả trang.
 */
export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[dashboard error]", error.digest, error);
  }, [error]);

  return (
    <Result
      status="error"
      title="Trang này gặp lỗi"
      subTitle="Thử lại, hoặc chuyển sang mục khác trên menu. Nếu vẫn lỗi, báo cho người phụ trách kỹ thuật."
      extra={[
        <Button key="retry" type="primary" onClick={reset}>
          Thử lại
        </Button>,
        <Button key="reload" onClick={() => window.location.reload()}>
          Tải lại trang
        </Button>,
      ]}
    />
  );
}
