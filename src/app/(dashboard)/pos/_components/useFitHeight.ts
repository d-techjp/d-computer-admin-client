"use client";

import { useEffect, useState } from "react";

const FIT_BREAKPOINT = "(min-width: 1280px)";
/** Chừa đáy trang (padding của `main`) */
const FIT_BOTTOM_GAP = 24;
/** Màn hình quá thấp thì thôi ép, để trang cuộn như bình thường */
const FIT_MIN_HEIGHT = 560;

/**
 * Chiều cao để khối bán hàng vừa khít phần còn lại của màn hình (chỉ trên màn
 * rộng) — nút thanh toán luôn nằm trong tầm mắt, không phải cuộn trang tìm.
 */
export function useFitHeight(ref: React.RefObject<HTMLElement | null>) {
  const [height, setHeight] = useState<number>();

  useEffect(() => {
    const media = window.matchMedia(FIT_BREAKPOINT);
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const element = ref.current;
        if (!element || !media.matches) {
          setHeight(undefined);
          return;
        }
        const top = element.getBoundingClientRect().top + window.scrollY;
        setHeight(
          Math.max(FIT_MIN_HEIGHT, window.innerHeight - top - FIT_BOTTOM_GAP),
        );
      });
    };

    update();
    window.addEventListener("resize", update);
    media.addEventListener("change", update);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", update);
      media.removeEventListener("change", update);
    };
  }, [ref]);

  return height;
}
