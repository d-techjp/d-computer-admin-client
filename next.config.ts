import type { NextConfig } from "next";

/**
 * Gửi kèm mọi response. Trang quản trị không có lý do gì để nằm trong khung của site
 * khác (chống clickjacking) hay xuất hiện trên công cụ tìm kiếm. Chưa giới hạn nguồn
 * script (`script-src`): antd và script chống nháy theme cần được thử kỹ trước.
 */
const SECURITY_HEADERS = [
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // `'self'` chứ không phải `'none'`: xem trước bản in và tem nhãn dùng iframe cùng origin
  { key: "Content-Security-Policy", value: "frame-ancestors 'self'" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: SECURITY_HEADERS }];
  },
};

export default nextConfig;
