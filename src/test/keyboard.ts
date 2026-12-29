/**
 * Phím giả cho test máy quét. Các hook nhận ra máy quét bằng khoảng cách giữa hai phím
 * (`event.timeStamp`), nên test phải tự đặt thời điểm của từng phím.
 */
export function pressKey(
  key: string,
  at: number,
  target: EventTarget = document.body,
  init: KeyboardEventInit = {},
) {
  const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });
  Object.defineProperty(event, "timeStamp", { value: at });
  target.dispatchEvent(event);
  return event;
}

/** Máy quét: mỗi ký tự cách nhau `gap` ms, rồi Enter (trừ khi `enter: false`). Trả về sự kiện Enter. */
export function scan(
  code: string,
  startAt: number,
  options: { gap?: number; enter?: boolean; target?: EventTarget } = {},
) {
  const { gap = 10, enter = true, target } = options;
  let at = startAt;
  for (const char of code) {
    pressKey(char, at, target);
    at += gap;
  }
  return enter ? pressKey("Enter", at, target) : undefined;
}
