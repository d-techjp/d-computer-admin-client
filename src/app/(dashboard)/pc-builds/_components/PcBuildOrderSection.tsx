"use client";

import { useState } from "react";
import Link from "next/link";
import { Button, Tooltip, Typography } from "antd";
import dayjs from "dayjs";
import { CreditCard, ShoppingCart } from "lucide-react";

import { PermissionGate } from "@/components/auth/PermissionGate";
import { OrderStatusTag } from "@/components/common/StatusTag";
import routes from "@/config/routes";
import { formatCurrency } from "@/lib/utils";
import type { PcBuildOrderSummary } from "@/types/pcBuild";

import { CreateOrderModal } from "./CreateOrderModal";
import { isShortage } from "./editorLines";
import type { PcBuildEditorState } from "./usePcBuildEditor";

/** Số đơn hiện sẵn; còn lại gập vào "Xem thêm" để cột tổng tiền không dài ra */
const VISIBLE_ORDERS = 3;

/**
 * Lý do chưa tạo đơn được — chặn ngay trên màn hình, khỏi đợi backend trả lỗi.
 * Rỗng = tạo được.
 */
function blockedReason({ build, dirty, lines }: PcBuildEditorState): string {
  if (!build) return "Lưu cấu hình trước khi tạo đơn";
  if (dirty) return "Có thay đổi chưa lưu — lưu lại để đơn khớp với cấu hình";
  if (lines.length === 0) return "Cấu hình chưa có linh kiện";
  if (lines.some((line) => line.missing)) return "Có linh kiện đã bị xoá khỏi hệ thống";
  if (lines.some((line) => !line.sellable)) return "Có linh kiện đang ngừng bán / nháp";
  if (lines.some(isShortage)) return "Có linh kiện không đủ tồn kho";
  return "";
}

function isAwaitingTerminal(order: PcBuildOrderSummary) {
  return order.status === "awaiting_payment" && order.paymentMethod === "stripe_terminal";
}

/**
 * Khối "Đơn hàng" trong cột tổng tiền. Một cấu hình lên được nhiều đơn (bán lại
 * cùng cấu hình), nên nút tạo đơn luôn có, kèm danh sách các đơn đã tạo.
 */
export function PcBuildOrderSection({ editor }: { editor: PcBuildEditorState }) {
  const [open, setOpen] = useState(false);
  const [resumeOrderId, setResumeOrderId] = useState<string>();
  const [showAll, setShowAll] = useState(false);
  const { build, totals } = editor;
  const orders = build?.orders ?? [];
  const visible = showAll ? orders : orders.slice(0, VISIBLE_ORDERS);
  const reason = blockedReason(editor);

  const openModal = (resumeId?: string) => {
    setResumeOrderId(resumeId);
    setOpen(true);
  };

  return (
    <PermissionGate permission="orders.manage">
      <Tooltip title={reason}>
        <Button
          size="large"
          block
          icon={<ShoppingCart size={18} />}
          disabled={!!reason}
          onClick={() => openModal()}
        >
          {orders.length > 0 ? "Tạo thêm đơn hàng" : "Tạo đơn hàng"}
        </Button>
      </Tooltip>

      {orders.length > 0 && (
        <div className="border-line mt-3 flex flex-col gap-2 rounded border p-3">
          <Typography.Text type="secondary" className="text-xs">
            {orders.length} đơn đã tạo từ cấu hình này
          </Typography.Text>
          {visible.map((order) => (
            <OrderRow key={order.id} order={order} onResume={() => openModal(order.id)} />
          ))}
          {orders.length > VISIBLE_ORDERS && (
            <Button type="link" size="small" onClick={() => setShowAll((prev) => !prev)}>
              {showAll ? "Thu gọn" : `Xem thêm ${orders.length - VISIBLE_ORDERS} đơn`}
            </Button>
          )}
        </div>
      )}

      {build && (
        <CreateOrderModal
          open={open}
          build={build}
          partsTotal={totals.partsTotal}
          resumeOrderId={resumeOrderId}
          onClose={() => setOpen(false)}
          onOrderChanged={() => void editor.reload()}
        />
      )}
    </PermissionGate>
  );
}

function OrderRow({ order, onResume }: { order: PcBuildOrderSummary; onResume: () => void }) {
  return (
    <div className="flex flex-col gap-1 text-sm">
      <div className="flex items-center justify-between gap-2">
        <Link href={routes.orders.detail(order.id)} className="font-semibold">
          {order.code}
        </Link>
        <OrderStatusTag status={order.status} />
      </div>
      <div className="text-muted flex justify-between text-xs">
        <span>{dayjs(order.createdAt).format("DD/MM/YYYY HH:mm")}</span>
        <span>{formatCurrency(order.total)}</span>
      </div>
      {isAwaitingTerminal(order) && (
        <Button size="small" icon={<CreditCard size={14} />} onClick={onResume}>
          Tiếp tục thu tiền trên máy POS
        </Button>
      )}
    </div>
  );
}
