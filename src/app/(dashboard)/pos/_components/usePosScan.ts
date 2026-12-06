"use client";

import { useCallback, useState } from "react";
import { App } from "antd";

import { ApiError } from "@/lib/api/client";
import { lookupVariant } from "@/lib/api/variantLookup";
import type { ScannedVariant } from "@/types/label";

/**
 * Quét mã ở quầy. Máy quét USB "gõ" mã vào ô tìm kiếm rồi bấm Enter, nên Enter
 * được hiểu là "tra khớp chính xác": thấy thì thêm thẳng vào giỏ, khỏi phải
 * chọn trong danh sách kết quả.
 *
 * Trả `true` khi mã đã được xử lý (ô tìm kiếm nên xoá để quét món tiếp theo).
 * Không khớp mã nào (404) thì trả `false` và im lặng — người dùng có thể đang
 * gõ tên rồi Enter, kết quả tìm gần đúng bên dưới vẫn giữ nguyên.
 */
export function usePosScan(onFound: (variant: ScannedVariant) => void) {
  const { message } = App.useApp();
  const [scanning, setScanning] = useState(false);

  const scan = useCallback(
    async (raw: string) => {
      const code = raw.trim();
      if (!code) return false;

      setScanning(true);
      try {
        const variant = await lookupVariant(code);
        if (!variant.sellable) {
          message.warning(`${variant.sku} đang ngừng bán, không thêm vào giỏ`);
        } else if (variant.trackInventory && variant.stock <= 0) {
          message.warning(`${variant.sku} đã hết hàng`);
        } else {
          onFound(variant);
        }
        return true;
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return false;
        message.error(error instanceof Error ? error.message : "Không tra được mã sản phẩm");
        return false;
      } finally {
        setScanning(false);
      }
    },
    [message, onFound],
  );

  return { scan, scanning };
}
