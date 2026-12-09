"use client";

import { Button, Input } from "antd";

import { cn, formatCurrency } from "@/lib/utils";

import { cashSuggestions } from "./posTypes";

interface CashFieldProps {
  total: number;
  received: number | null;
  changeDue: number;
  onChange: (value: number | null) => void;
  /** Enter trong ô nhập — xác nhận luôn khi đã đủ tiền */
  onEnter: () => void;
}

/**
 * Nhập tiền khách đưa và báo tiền thối. Dùng `Input` thường thay cho
 * `InputNumber` — tự định dạng `18,262,000` và để trống được (ô rỗng của
 * InputNumber lại hiện 0).
 */
export function CashField({
  total,
  received,
  changeDue,
  onChange,
  onEnter,
}: CashFieldProps) {
  const entered = received !== null;
  const short = entered && changeDue < 0;

  return (
    <div className="flex flex-col gap-3">
      <div>
        <div className="text-content mb-1 text-sm">Khách đưa</div>
        <Input
          autoFocus
          size="large"
          inputMode="numeric"
          prefix={<span className="text-muted">¥</span>}
          placeholder="0"
          value={entered ? received.toLocaleString("ja-JP") : ""}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, "");
            onChange(digits ? Number(digits) : null);
          }}
          onPressEnter={onEnter}
          allowClear
          className="[&_input]:text-right [&_input]:text-lg [&_input]:font-semibold"
        />
      </div>

      <div className="grid grid-cols-3 gap-2">
        {cashSuggestions(total).map((amount) => (
          <Button
            key={amount}
            block
            size="large"
            type={received === amount ? "primary" : "default"}
            onClick={() => onChange(amount)}
            className="px-1"
          >
            {amount === total ? "Vừa đủ" : formatCurrency(amount)}
          </Button>
        ))}
      </div>

      <div className="bg-subtle flex items-baseline justify-between rounded-lg px-4 py-3">
        <span className="text-content">
          {short ? "Còn thiếu" : "Tiền thối lại"}
        </span>
        <span
          className={cn(
            "text-2xl font-bold",
            !entered ? "text-muted" : short ? "text-danger" : "text-success",
          )}
        >
          {entered ? formatCurrency(Math.abs(changeDue)) : "—"}
        </span>
      </div>
    </div>
  );
}
