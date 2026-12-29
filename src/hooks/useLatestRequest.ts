"use client";

import { useCallback, useRef } from "react";

/**
 * Chỉ cho kết quả của lần gọi MỚI NHẤT được ghi vào state.
 *
 * Gõ "ryzen" rồi sửa thành "intel": hai request cùng bay, cái nào về sau thì thắng. Nếu
 * request của "ryzen" về chậm hơn, màn hình hiện kết quả "ryzen" dưới ô tìm đang ghi "intel"
 * (ở quầy là quét nhầm hàng, ở danh sách đơn là bộ lọc một đằng, bảng một nẻo).
 *
 * ```ts
 * const begin = useLatestRequest();
 * const load = async () => {
 *   const isLatest = begin();
 *   const data = await fetchSomething();
 *   if (isLatest()) setData(data);
 * };
 * ```
 */
export function useLatestRequest() {
  const sequence = useRef(0);

  return useCallback(() => {
    sequence.current += 1;
    const id = sequence.current;
    return () => id === sequence.current;
  }, []);
}

export default useLatestRequest;
