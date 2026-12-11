"use client";

import { Avatar, Button, Empty, InputNumber, Space } from "antd";
import {
  ChevronRight,
  Minus,
  Plus,
  Printer,
  ShoppingCart,
  Trash2,
  UserRound,
  X,
} from "lucide-react";

import { formatCurrency } from "@/lib/utils";

import { DiscountField } from "./DiscountField";
import { lineName, maxQuantity, type CartLine } from "./posTypes";
import { PosThumbnail } from "@/components/pos/PosThumbnail";
import type { PosCart } from "./usePosCart";
import type { PosCustomerState } from "./usePosCustomer";

interface CartPanelProps {
  cart: PosCart;
  customer: PosCustomerState;
  onEditCustomer: () => void;
  /** In 請求書 A4 từ giỏ đang có, trước khi thu tiền */
  onPrintInvoice: () => void;
  printingInvoice: boolean;
  onCheckout: () => void;
}

/** Cột phải: khách (một dòng) / món trong đơn (cuộn) / tổng tiền + nút thanh toán (ghim đáy). */
export function CartPanel({
  cart,
  customer,
  onEditCustomer,
  onPrintInvoice,
  printingInvoice,
  onCheckout,
}: CartPanelProps) {
  const empty = cart.lines.length === 0;

  return (
    <div className="bg-card border-line shadow-card flex min-h-0 flex-col overflow-hidden rounded-lg border">
      <CustomerRow customer={customer} onEdit={onEditCustomer} />

      {/* Món trong đơn — phần duy nhất co giãn và cuộn */}
      <section className="flex min-h-[160px] flex-1 flex-col">
        <div className="flex shrink-0 items-center justify-between px-4 pt-3 pb-1">
          <span className="font-semibold">
            Đơn hàng
            {cart.itemCount > 0 && (
              <span className="text-description ml-1 text-sm font-normal">
                ({cart.itemCount} sản phẩm)
              </span>
            )}
          </span>
          {!empty && (
            <Button
              type="link"
              size="small"
              danger
              className="p-0"
              onClick={cart.clear}
            >
              Xoá hết
            </Button>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-4">
          {empty ? (
            <Empty
              className="py-8"
              image={<ShoppingCart size={40} className="text-muted mx-auto" />}
              styles={{ image: { height: 40 } }}
              description="Quét mã hoặc chọn sản phẩm bên trái"
            />
          ) : (
            <div className="divide-line flex flex-col divide-y">
              {cart.lines.map((line) => (
                <CartRow
                  key={line.variantId}
                  line={line}
                  onChange={(quantity) =>
                    cart.setQuantity(line.variantId, quantity)
                  }
                />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Tổng tiền + thanh toán — luôn ghim ở đáy */}
      <section className="border-line flex shrink-0 flex-col gap-3 border-t p-4">
        {!empty && (
          <div className="flex flex-col gap-1 text-sm">
            <div className="text-content flex justify-between">
              <span>Tạm tính</span>
              <span>{formatCurrency(cart.subtotal)}</span>
            </div>
            <DiscountField
              mode={cart.discountMode}
              value={cart.discountValue}
              discount={cart.discount}
              capped={cart.discountCapped}
              onModeChange={cart.changeDiscountMode}
              onValueChange={cart.setDiscountValue}
              onPreset={cart.applyPreset}
            />
          </div>
        )}
        <div className="flex items-baseline justify-between">
          <span className="font-semibold">Tổng cộng</span>
          <span className="text-3xl font-bold">
            {formatCurrency(cart.total)}
          </span>
        </div>
        <div className="grid grid-cols-[auto_1fr] gap-2">
          <Button
            size="large"
            className="h-14"
            icon={<Printer size={18} />}
            disabled={empty}
            loading={printingInvoice}
            onClick={onPrintInvoice}
          >
            In 請求書
          </Button>
          <Button
            type="primary"
            size="large"
            className="h-14 text-lg font-semibold"
            disabled={empty}
            onClick={onCheckout}
          >
            Thanh toán
          </Button>
        </div>
      </section>
    </div>
  );
}

/** Khách của đơn thu gọn còn một dòng; bấm vào mới mở hộp thoại nhập/tìm khách. */
function CustomerRow({
  customer,
  onEdit,
}: {
  customer: PosCustomerState;
  onEdit: () => void;
}) {
  const { isWalkIn, selected, hasDetails } = customer;
  const typedName = customer.name.trim();
  const name = selected?.fullName ?? (typedName || "Khách mới");
  // Khách vãng lai nhưng đã nhập tên/địa chỉ cho 請求書: hiện tên, vẫn ghi là vãng lai
  const walkInNamed = isWalkIn && hasDetails;

  return (
    <div className="border-line flex shrink-0 items-center border-b">
      <button
        type="button"
        onClick={onEdit}
        className="hover:bg-row-hover flex min-w-0 flex-1 cursor-pointer items-center gap-3 px-4 py-3 text-left transition"
      >
        <Avatar
          size={32}
          className={
            isWalkIn ? "bg-subtle text-muted shrink-0" : "bg-brand shrink-0"
          }
          icon={isWalkIn ? <UserRound size={16} /> : undefined}
        >
          {isWalkIn ? undefined : name.charAt(0).toUpperCase()}
        </Avatar>
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">
            {isWalkIn ? typedName || "Khách vãng lai" : name}
          </div>
          {walkInNamed && (
            <div className="text-description truncate text-xs">
              Khách vãng lai
              {customer.address.trim() && ` · ${customer.address.trim()}`}
            </div>
          )}
          {!isWalkIn && (
            <div className="text-description truncate text-xs">
              {customer.phone}
              {!selected && " · khách mới"}
            </div>
          )}
        </div>
        {isWalkIn && !walkInNamed && (
          <span className="text-brand flex shrink-0 items-center text-sm">
            Thêm khách
            <ChevronRight size={16} />
          </span>
        )}
      </button>
      {hasDetails && (
        <Button
          type="text"
          className="mr-2"
          icon={<X size={16} />}
          onClick={customer.clear}
          aria-label="Bỏ khách khỏi đơn"
        />
      )}
    </div>
  );
}

function CartRow({
  line,
  onChange,
}: {
  line: CartLine;
  onChange: (quantity: number) => void;
}) {
  const last = line.quantity === 1;

  return (
    <div className="flex items-center gap-3 py-2.5">
      <PosThumbnail src={line.thumbnail} alt={lineName(line)} px={44} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{line.productName}</div>
        <div className="text-description truncate text-xs">
          {line.variantName ? `${line.variantName} · ` : ""}
          {formatCurrency(line.price)}
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className="font-semibold">
          {formatCurrency(line.price * line.quantity)}
        </span>
        <Space.Compact>
          <Button
            icon={last ? <Trash2 size={14} /> : <Minus size={14} />}
            danger={last}
            onClick={() => onChange(line.quantity - 1)}
            aria-label={last ? "Xoá dòng" : "Bớt"}
          />
          <InputNumber
            min={1}
            max={maxQuantity(line)}
            value={line.quantity}
            onChange={(value) => onChange(value ?? 1)}
            controls={false}
            className="[&_input]:text-center"
            style={{ width: 48 }}
          />
          <Button
            icon={<Plus size={14} />}
            disabled={line.quantity >= maxQuantity(line)}
            onClick={() => onChange(line.quantity + 1)}
            aria-label="Thêm"
          />
        </Space.Compact>
      </div>
    </div>
  );
}
