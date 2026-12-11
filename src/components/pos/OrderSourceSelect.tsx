"use client";

import { Select } from "antd";

import {
  ORDER_SOURCE_LABEL,
  STAFF_ORDER_SOURCES,
  type OrderSource,
} from "@/types/order";

const OPTIONS = STAFF_ORDER_SOURCES.map((source) => ({
  value: source,
  label: ORDER_SOURCE_LABEL[source],
}));

interface OrderSourceSelectProps {
  value: OrderSource;
  onChange: (source: OrderSource) => void;
  size?: "small" | "middle" | "large";
  disabled?: boolean;
  loading?: boolean;
}

/**
 * Khách đến từ đâu (DT-7) cho đơn nhân viên lên — POS, Build PC, sửa trên trang
 * đơn. Không có "Website": nhãn đó backend tự gán cho đơn khách tự đặt.
 */
export function OrderSourceSelect({
  value,
  onChange,
  size,
  disabled,
  loading,
}: OrderSourceSelectProps) {
  return (
    <Select
      size={size}
      value={value}
      options={OPTIONS}
      onChange={onChange}
      disabled={disabled}
      loading={loading}
      style={{ width: "100%" }}
    />
  );
}
