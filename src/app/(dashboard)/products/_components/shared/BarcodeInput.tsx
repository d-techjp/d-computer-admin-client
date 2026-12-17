"use client";

import { Input, type InputProps } from "antd";

/** Khớp `@MaxLength` của `CreateVariantDto.barcode` */
const BARCODE_MAX_LENGTH = 64;

/**
 * Ô mã vạch JAN/EAN trên hộp. Máy quét gõ mã rồi tự bấm Enter — phải chặn, nếu
 * không quét xong là form tạo sản phẩm bị gửi đi khi chưa điền xong.
 */
export function BarcodeInput(props: InputProps) {
  return (
    <Input
      placeholder="Quét hoặc nhập mã vạch"
      maxLength={BARCODE_MAX_LENGTH}
      allowClear
      {...props}
      onPressEnter={(event) => event.preventDefault()}
    />
  );
}

export default BarcodeInput;
