"use client";

import { useCallback, useEffect, useRef } from "react";
import { App } from "antd";

import { ApiError } from "@/lib/api/client";
import { lookupVariant } from "@/lib/api/variantLookup";
import type { ScannedVariant } from "@/types/label";

/**
 * Quét mã ở quầy: tra khớp chính xác SKU/JAN, thấy thì thêm thẳng vào giỏ (quét
 * lại cùng món = +1).
 *
 * Các lần quét được XẾP HÀNG, xử lý lần lượt: quét nhanh 2 lần cùng một món phải
 * ra +2 theo đúng thứ tự, không để lần sau chạy song song/chen ngang lần trước.
 *
 * Trả `true` khi mã khớp (đã xử lý), `false` khi không khớp mã nào (404, im lặng —
 * người dùng có thể đang gõ tên rồi Enter).
 */
export function usePosScan(onFound: (variant: ScannedVariant) => void) {
  const { message } = App.useApp();
  const queueRef = useRef<Promise<unknown>>(Promise.resolve());
  // Luôn gọi `onFound` mới nhất (giỏ đổi sau mỗi lần render)
  const onFoundRef = useRef(onFound);
  useEffect(() => {
    onFoundRef.current = onFound;
  }, [onFound]);

  const lookup = useCallback(
    async (code: string) => {
      try {
        const variant = await lookupVariant(code);
        if (!variant.sellable) {
          message.warning(`${variant.sku} đang ngừng bán, không thêm vào giỏ`);
        } else if (variant.trackInventory && variant.stock <= 0) {
          message.warning(`${variant.sku} đã hết hàng`);
        } else {
          onFoundRef.current(variant);
        }
        return true;
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) return false;
        message.error(error instanceof Error ? error.message : "Không tra được mã sản phẩm");
        return false;
      }
    },
    [message],
  );

  const scan = useCallback(
    (raw: string): Promise<boolean> => {
      const code = raw.trim();
      if (!code) return Promise.resolve(false);
      const result = queueRef.current.then(() => lookup(code));
      queueRef.current = result;
      return result;
    },
    [lookup],
  );

  return { scan };
}
