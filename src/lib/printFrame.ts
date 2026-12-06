/**
 * In một trang HTML tự dựng bằng hộp thoại in của trình duyệt (bill, tem mã).
 *
 * Dựng HTML riêng trong một iframe ẩn rồi gọi `print()` trên iframe đó: không
 * dính layout/CSS của admin (sidebar, antd), không cần mở tab mới (tab mới
 * không có token đăng nhập).
 */

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Thời gian tối đa giữ iframe nếu trình duyệt không bắn `afterprint` */
const CLEANUP_TIMEOUT_MS = 60_000;

export function printHtml(html: string) {
  const iframe = document.createElement("iframe");
  iframe.setAttribute("aria-hidden", "true");
  Object.assign(iframe.style, {
    position: "fixed",
    right: "0",
    bottom: "0",
    width: "0",
    height: "0",
    border: "0",
    visibility: "hidden",
  });
  document.body.appendChild(iframe);

  const frameWindow = iframe.contentWindow;
  const doc = iframe.contentDocument;
  if (!frameWindow || !doc) {
    iframe.remove();
    throw new Error("Trình duyệt không cho mở khung in");
  }

  doc.open();
  doc.write(html);
  doc.close();

  const cleanup = () => iframe.remove();
  frameWindow.addEventListener("afterprint", cleanup, { once: true });
  setTimeout(cleanup, CLEANUP_TIMEOUT_MS);

  // Chờ font tiếng Nhật sẵn sàng, không thì bản in đầu tiên có thể dùng font dự phòng
  void doc.fonts.ready.then(() => {
    frameWindow.focus();
    frameWindow.print();
  });
}
