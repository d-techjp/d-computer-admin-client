"use client";

import { useEffect, useState } from "react";
import { Alert, Button, Input, InputNumber, Modal, Segmented, Select, Space } from "antd";
import { Banknote, CreditCard, Landmark } from "lucide-react";

import { FormItemLayout } from "@/components/form/FormItemLayout";
import { PaymentPanel } from "@/components/pos/PaymentPanel";
import { OrderSourceSelect } from "@/components/pos/OrderSourceSelect";
import { SalesStaffSelect } from "@/components/pos/SalesStaffSelect";
import type { PcBuildOrderPayload } from "@/lib/api/pcBuilds";
import { currencyInputFormatter, currencyInputParser, formatCurrency } from "@/lib/utils";
import type { OrderSource } from "@/types/order";
import type { PcBuild } from "@/types/pcBuild";

import { usePcBuildOrder } from "./usePcBuildOrder";

type PayMethod = PcBuildOrderPayload["paymentMethod"];

const PAY_METHOD_OPTIONS = [
  { value: "cash", label: "Tiền mặt", icon: <Banknote size={14} /> },
  {
    value: "bank_transfer",
    label: "Chuyển khoản",
    icon: <Landmark size={14} />,
  },
  {
    value: "stripe_terminal",
    label: "Máy POS",
    icon: <CreditCard size={14} />,
  },
];

const SUBMIT_LABEL: Record<PayMethod, string> = {
  cash: "Đã nhận tiền mặt — tạo đơn",
  bank_transfer: "Đã nhận chuyển khoản — tạo đơn",
  stripe_terminal: "Tạo đơn & gửi xuống máy POS",
};

interface CreateOrderModalProps {
  open: boolean;
  build: PcBuild;
  /** Tổng linh kiện theo giá HIỆN TẠI — giá đơn sẽ chốt */
  partsTotal: number;
  /** Có thì mở thẳng bước thu tiền của đơn máy POS đang chờ */
  resumeOrderId?: string;
  onClose: () => void;
  /** Đơn vừa tạo / đổi trạng thái — tải lại cấu hình để hiện liên kết đơn */
  onOrderChanged: () => void;
}

/** Chốt cấu hình thành đơn tại quầy: chọn cách thu tiền, rồi theo dõi thanh toán */
export function CreateOrderModal(props: CreateOrderModalProps) {
  const { open, build, partsTotal, resumeOrderId, onClose, onOrderChanged } = props;
  const order = usePcBuildOrder(build.id, open);
  const { resume, payment } = order;
  const [method, setMethod] = useState<PayMethod>("cash");
  const [discount, setDiscount] = useState(0);
  const [cashReceived, setCashReceived] = useState<number | null>(null);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  /** Nhân viên bán; `undefined` = người đang đăng nhập. Không xoá khi đóng: thường cùng người */
  const [salesStaffId, setSalesStaffId] = useState<string>();
  /** Nguồn đơn — theo từng khách nên xoá về "Tại cửa hàng" khi đóng */
  const [source, setSource] = useState<OrderSource>("store");

  useEffect(() => {
    if (open && resumeOrderId) void resume(resumeOrderId);
  }, [open, resumeOrderId, resume]);

  const total = Math.max(0, partsTotal + build.assemblyFee - discount);
  const change = method === "cash" && cashReceived ? cashReceived - total : 0;

  const submit = async () => {
    const created = await order.submit({
      paymentMethod: method,
      discount: discount || undefined,
      customerEmail: email.trim() || undefined,
      note: note.trim() || undefined,
      salesStaffId,
      source,
    });
    if (created) onOrderChanged();
  };

  // Một cấu hình lên được nhiều đơn: đóng là xoá số của đơn vừa rồi, lần "Tạo
  // thêm" sau bắt đầu sạch (state nằm ngoài nội dung Modal nên không tự huỷ)
  const close = () => {
    if (payment) onOrderChanged();
    order.reset();
    setMethod("cash");
    setDiscount(0);
    setCashReceived(null);
    setEmail("");
    setNote("");
    setSource("store");
    onClose();
  };

  return (
    <Modal
      open={open}
      title={payment ? `Thanh toán đơn ${payment.orderCode}` : `Tạo đơn từ ${build.code}`}
      footer={null}
      closable={!order.waitingForCard && !order.busy}
      maskClosable={false}
      onCancel={close}
      destroyOnHidden
    >
      {payment && order.paymentActions ? (
        <PaymentPanel
          payment={payment}
          cashReceived={method === "cash" ? (cashReceived ?? undefined) : undefined}
          successNote={change > 0 ? `Trả lại khách ${formatCurrency(change)}` : undefined}
          error={order.error}
          busy={order.busy}
          testMode={!!order.readers?.testMode}
          {...order.paymentActions}
          onDone={close}
          doneLabel="Đóng"
        />
      ) : (
        <div className="flex flex-col gap-4 pt-2">
          <CustomerLine build={build} />

          <FormItemLayout label="Thanh toán">
            <Segmented
              block
              value={method}
              options={PAY_METHOD_OPTIONS}
              onChange={(value) => setMethod(value as PayMethod)}
            />
          </FormItemLayout>

          {method === "stripe_terminal" && (
            <FormItemLayout label="Máy POS">
              <Select
                loading={!order.readers}
                value={order.readerId}
                onChange={order.setReaderId}
                placeholder="Chọn máy"
                options={order.readers?.readers.map((reader) => ({
                  value: reader.id,
                  label: `${reader.label ?? reader.id}${reader.simulated ? " (ảo)" : ""}`,
                }))}
              />
            </FormItemLayout>
          )}

          {/* Chỉ chia đôi khi có ô "Khách đưa"; không thì ô giảm giá trải hết hàng */}
          <div className={method === "cash" ? "grid grid-cols-2 gap-3" : "flex flex-col"}>
            <FormItemLayout label="Giảm giá">
              <YenInput value={discount} onChange={(value) => setDiscount(value ?? 0)} />
            </FormItemLayout>
            {method === "cash" && (
              <FormItemLayout label="Khách đưa">
                {/* Phần lớn khách đưa đúng số tiền: một bấm thay vì gõ lại cả con số */}
                <Space.Compact className="w-full">
                  <YenInput value={cashReceived} onChange={setCashReceived} />
                  <Button
                    type={cashReceived === total ? "primary" : "default"}
                    onClick={() => setCashReceived(total)}
                  >
                    Nhận đủ
                  </Button>
                </Space.Compact>
              </FormItemLayout>
            )}
          </div>

          <FormItemLayout label="Nhân viên bán">
            <SalesStaffSelect value={salesStaffId} onChange={setSalesStaffId} />
          </FormItemLayout>

          <FormItemLayout label="Nguồn đơn" helpText="Khách biết tới cửa hàng qua đâu">
            <OrderSourceSelect value={source} onChange={setSource} />
          </FormItemLayout>

          <FormItemLayout label="Email nhận biên nhận" helpText="Bỏ trống nếu khách không cần">
            <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          </FormItemLayout>
          <FormItemLayout label="Ghi chú đơn">
            <Input value={note} maxLength={300} onChange={(event) => setNote(event.target.value)} />
          </FormItemLayout>

          <OrderTotals
            partsTotal={partsTotal}
            assemblyFee={build.assemblyFee}
            discount={discount}
            total={total}
            change={change}
          />

          <Button
            type="primary"
            size="large"
            block
            loading={order.busy}
            disabled={discount > partsTotal || change < 0}
            onClick={() => void submit()}
          >
            {SUBMIT_LABEL[method]}
          </Button>
        </div>
      )}
    </Modal>
  );
}

function CustomerLine({ build }: { build: PcBuild }) {
  const name = build.customerName || "Khách vãng lai";
  const phone = build.customerPhone;
  return (
    <Alert
      type="info"
      showIcon
      message={`Khách: ${name}${phone ? ` · ${phone}` : ""}`}
      description={
        build.customerId
          ? "Đơn gắn với tài khoản khách đã chọn."
          : phone
            ? "Có số điện thoại: đơn gắn vào khách trùng số, chưa có thì tạo khách mới (như POS)."
            : "Không có số điện thoại: đơn không gắn tài khoản nào."
      }
    />
  );
}

function YenInput({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
}) {
  return (
    <InputNumber<number>
      min={0}
      precision={0}
      step={1000}
      prefix="¥"
      formatter={currencyInputFormatter}
      parser={(raw) => Number(currencyInputParser(raw)) || 0}
      value={value}
      onChange={onChange}
      // style thay vì class `w-full`: có prefix thì antd bọc thêm một lớp ngoài,
      // class không phải lúc nào cũng ăn vào lớp đó nên ô bị co lại
      style={{ width: "100%" }}
    />
  );
}

function OrderTotals(props: {
  partsTotal: number;
  assemblyFee: number;
  discount: number;
  total: number;
  change: number;
}) {
  const { partsTotal, assemblyFee, discount, total, change } = props;
  return (
    <div className="border-line flex flex-col gap-1.5 border-t pt-3 text-sm">
      <Row label="Linh kiện (giá hiện tại)" value={formatCurrency(partsTotal)} />
      <Row label="Phí lắp ráp" value={formatCurrency(assemblyFee)} />
      {discount > 0 && <Row label="Giảm giá" value={`-${formatCurrency(discount)}`} />}
      <div className="flex items-baseline justify-between pt-1">
        <span className="font-semibold">Khách trả (税込)</span>
        <span className="text-brand text-xl font-bold">{formatCurrency(total)}</span>
      </div>
      {change > 0 && <Row label="Tiền thối" value={formatCurrency(change)} />}
      {change < 0 && <Row label="Còn thiếu" value={formatCurrency(-change)} />}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted">{label}</span>
      <span>{value}</span>
    </div>
  );
}
