"use client";

import { useEffect, useRef, useState } from "react";

const MIN_HEIGHT = 240;

/**
 * Chiều cao còn lại từ mép trên của phần tử tới đáy màn hình, trừ `reserve` px cho
 * những thứ nằm bên dưới nó (phân trang, padding thẻ). Dùng để bảng cuộn dọc chạy
 * sát đáy cửa sổ thay vì một chiều cao cứng — màn lớn không còn khoảng trống thừa.
 */
export function useFillViewportHeight<T extends HTMLElement>(reserve: number) {
  const ref = useRef<T>(null);
  const [height, setHeight] = useState(MIN_HEIGHT);

  useEffect(() => {
    const element = ref.current;
    if (!element) return;

    const measure = () => {
      const top = element.getBoundingClientRect().top;
      setHeight(Math.max(MIN_HEIGHT, Math.floor(window.innerHeight - top - reserve)));
    };

    measure();
    window.addEventListener("resize", measure);
    // Thanh lọc phía trên xuống dòng (hẹp màn, mở sidebar) cũng đẩy bảng xuống
    const observer = new ResizeObserver(measure);
    if (element.parentElement) observer.observe(element.parentElement);
    return () => {
      window.removeEventListener("resize", measure);
      observer.disconnect();
    };
  }, [reserve]);

  return [ref, height] as const;
}
