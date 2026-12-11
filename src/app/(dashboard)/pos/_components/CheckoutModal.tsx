"use client";

import { Button, Modal, Select, Typography } from "antd";
import { Banknote, CreditCard, Landmark } from "lucide-react";

import { PaymentPanel } from "@/components/pos/PaymentPanel";
import { OrderSourceSelect } from "@/components/pos/OrderSourceSelect";
import { SalesStaffSelect } from "@/components/pos/SalesStaffSelect";
import type { PosPaymentMethod, PosReaders } from "@/lib/api/pos";
import { cn, formatCurrency } from "@/lib/utils";

import { CashField } from "./CashField";
import { PAY_METHOD_LABEL } from "./posTypes";
import type { PosCheckout } from "./usePosCheckout";

const METHODS: Array<{ value: PosPaymentMethod; icon: React.ReactNode }> = [
  { value: "stripe_terminal", icon: <CreditCard size={22} /> },
  { value: "cash", icon: <Banknote size={22} /> },
  { value: "bank_transfer", icon: <Landmark size={22} /> },
];

interface CheckoutModalProps {
  checkout: PosCheckout;
  total: number;
  /** Dòng tóm tắt dưới số tiền, vd "3 sản phẩm · Khách vãng lai" */
  summary: string;
}

/**
 * Hộp thoại thanh toán: chọn phương thức + nhập phần riêng của phương thức đó,
 * xác nhận xong thì chính hộp thoại này chuyển sang bảng kết quả (`PaymentPanel`).
 */
export function CheckoutModal({
  checkout,
  total,
  summary,
}: CheckoutModalProps) {
  const { payment } = checkout;

  return (
    <Modal
      open={checkout.open}
      title={payment ? `Thanh toán đơn ${payment.orderCode}` : "Thanh toán"}
      width={480}
      centered
      footer={null}
      closable={!checkout.locked}
      maskClosable={false}
      keyboard={!checkout.locked && !payment}
      onCancel={checkout.close}
      destroyOnHidden
    >
      {payment ? (
        <PaymentPanel
          payment={payment}
          successNote={checkout.successNote}
          cashReceived={checkout.successCash}
          error={checkout.error}
          busy={checkout.busy}
          testMode={!!checkout.readers?.testMode}
          onRetry={checkout.retry}
          onStopReader={checkout.stopReader}
          onCancelOrder={checkout.cancelOrder}
          onSimulate={checkout.simulate}
          onDone={checkout.close}
        />
      ) : (
        <CheckoutForm checkout={checkout} total={total} summary={summary} />
      )}
    </Modal>
  );
}

function CheckoutForm({ checkout, total, summary }: CheckoutModalProps) {
  const { method } = checkout;

  return (
    <div className="flex flex-col gap-4 pt-2">
      <div className="text-center">
        <div className="text-content text-sm">Cần thu</div>
        <div className="text-4xl leading-tight font-bold">
          {formatCurrency(total)}
        </div>
        <div className="text-description text-xs">{summary}</div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {METHODS.map((option) => {
          const selected = option.value === method;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={selected}
              onClick={() => checkout.setMethod(option.value)}
              className={cn(
                "flex cursor-pointer flex-col items-center gap-1.5 rounded-lg border px-1 py-3 text-sm transition",
                selected
                  ? "border-brand bg-brand-soft/40 text-brand font-semibold"
                  : "border-line text-content hover:border-brand",
              )}
            >
              {option.icon}
              {PAY_METHOD_LABEL[option.value]}
            </button>
          );
        })}
      </div>

      <div className="min-h-[176px]">
        {method === "stripe_terminal" && (
          <ReaderField
            readers={checkout.readers}
            readerId={checkout.readerId}
            onChange={checkout.setReaderId}
          />
        )}
        {method === "cash" && (
          <CashField
            total={total}
            received={checkout.cashReceived}
            changeDue={checkout.changeDue}
            onChange={checkout.setCashReceived}
            onEnter={() => void checkout.submit()}
          />
        )}
        {method === "bank_transfer" && (
          <div className="bg-subtle text-content rounded-lg p-4 text-sm">
            Khách chuyển <b className="text-fg">{formatCurrency(total)}</b> vào
            tài khoản cửa hàng. Kiểm tra tiền{" "}
            <b className="text-fg">đã vào đủ</b> rồi mới xác nhận — đơn sẽ hoàn
            tất và trừ kho ngay.
          </div>
        )}
      </div>

      {/* Nhãn chung một cột để hai select thẳng hàng nhau */}
      <div className="grid grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2">
        <span className="text-content text-sm">Nhân viên bán</span>
        <SalesStaffSelect
          value={checkout.salesStaffId}
          onChange={checkout.setSalesStaffId}
        />
        <span className="text-content text-sm">Nguồn đơn</span>
        <OrderSourceSelect
          value={checkout.source}
          onChange={checkout.setSource}
        />
      </div>

      <div className="grid grid-cols-[auto_1fr] gap-2">
        <Button size="large" className="h-12" onClick={checkout.close}>
          Quay lại
        </Button>
        <Button
          type="primary"
          size="large"
          className="h-12 text-base font-semibold"
          disabled={!checkout.canSubmit}
          loading={checkout.busy}
          onClick={() => void checkout.submit()}
        >
          {method === "stripe_terminal"
            ? "Gửi xuống máy POS"
            : method === "cash"
              ? "Đã nhận tiền mặt"
              : "Đã nhận đủ chuyển khoản"}
        </Button>
      </div>
    </div>
  );
}

function ReaderField({
  readers,
  readerId,
  onChange,
}: {
  readers?: PosReaders;
  readerId?: string;
  onChange: (id: string) => void;
}) {
  const selected = readers?.readers.find((reader) => reader.id === readerId);

  return (
    <div className="flex flex-col gap-2">
      <div className="text-content text-sm">Máy thu tiền</div>
      <Select
        size="large"
        placeholder="Chọn máy POS"
        value={readerId}
        onChange={onChange}
        loading={!readers}
        notFoundContent="Chưa có máy POS nào"
        options={readers?.readers.map((reader) => ({
          value: reader.id,
          label: `${reader.label ?? reader.id}${reader.simulated ? " (ảo)" : ""}${
            reader.status === "offline" ? " — offline" : ""
          }`,
        }))}
      />
      {selected?.status === "offline" ? (
        <Typography.Text type="warning" className="text-xs">
          Máy đang offline — kiểm tra nguồn và mạng trước khi thu tiền
        </Typography.Text>
      ) : (
        <div className="text-description text-xs">
          Số tiền sẽ hiện trên máy, mời khách chạm / quẹt / cắm thẻ.
        </div>
      )}
    </div>
  );
}
