"use client";

import { useState } from "react";
import { App, Tag } from "antd";

import { OrderSourceSelect } from "@/components/pos/OrderSourceSelect";
import { updateOrderSource } from "@/lib/api/orders";
import {
  ORDER_SOURCE_LABEL,
  type Order,
  type OrderSource,
} from "@/types/order";

interface OrderSourceFieldProps {
  order: Order;
  onUpdated: (order: Order) => void;
}

/**
 * Nguồn đơn trên trang chi tiết (DT-7). Đơn khách tự đặt trên web chỉ hiện nhãn —
 * backend khoá; đơn nhân viên lên thì sửa tại chỗ để chữa lần chọn nhầm ở POS.
 */
export function OrderSourceField({ order, onUpdated }: OrderSourceFieldProps) {
  const { message } = App.useApp();
  const [saving, setSaving] = useState(false);

  if (order.source === "website") {
    return <Tag color="blue">{ORDER_SOURCE_LABEL.website}</Tag>;
  }

  const change = async (source: OrderSource) => {
    setSaving(true);
    try {
      onUpdated(await updateOrderSource(order.id, source));
      message.success(`Đã đổi nguồn đơn sang "${ORDER_SOURCE_LABEL[source]}"`);
    } catch (error) {
      message.error(
        error instanceof Error ? error.message : "Không đổi được nguồn đơn",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <OrderSourceSelect
      size="small"
      value={order.source}
      onChange={(source) => void change(source)}
      disabled={saving}
      loading={saving}
    />
  );
}
