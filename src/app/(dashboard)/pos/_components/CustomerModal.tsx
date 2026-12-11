"use client";

import { useRef } from "react";
import {
  AutoComplete,
  Avatar,
  Button,
  Input,
  Modal,
  Spin,
  Tag,
  type InputRef,
} from "antd";
import { Mail, MapPin, Phone, UserRound } from "lucide-react";

import { MIN_PHONE_DIGITS, type PosCustomerState } from "./usePosCustomer";

interface CustomerModalProps {
  open: boolean;
  customer: PosCustomerState;
  onClose: () => void;
}

/**
 * Gắn khách vào đơn. Đa số đơn tại quầy là khách vãng lai nên phần này nằm
 * trong hộp thoại riêng, không chiếm chỗ trên màn bán hàng.
 */
export function CustomerModal({ open, customer, onClose }: CustomerModalProps) {
  const { selected } = customer;
  const phoneRef = useRef<InputRef>(null);

  return (
    <Modal
      open={open}
      title="Khách hàng"
      width={440}
      centered
      onCancel={onClose}
      // Modal tự giành focus khi mở nên `autoFocus` trên ô nhập không ăn
      afterOpenChange={(visible) => visible && phoneRef.current?.focus()}
      destroyOnHidden
      footer={
        <div className="flex justify-between">
          <Button
            danger
            type="text"
            disabled={!customer.hasDetails}
            onClick={() => {
              customer.clear();
              onClose();
            }}
          >
            Bỏ khách khỏi đơn
          </Button>
          <Button type="primary" onClick={onClose}>
            Xong
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-3 py-2">
        {selected ? (
          <div className="border-line flex h-[84px] items-center gap-3 rounded-lg border p-3">
            <Avatar size={40} className="bg-brand shrink-0">
              {selected.fullName.charAt(0).toUpperCase()}
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="truncate font-semibold">{selected.fullName}</div>
              <div className="text-description text-xs">{selected.phone}</div>
            </div>
            <Button size="small" onClick={customer.clear}>
              Đổi khách
            </Button>
          </div>
        ) : (
          <PhoneLookup
            customer={customer}
            inputRef={phoneRef}
            onEnter={onClose}
          />
        )}

        {/* Khách vãng lai (không số) vẫn nhập được tên + địa chỉ để in 請求書 */}
        <Input
          size="large"
          disabled={!!selected}
          prefix={<UserRound size={16} className="text-muted" />}
          placeholder="Tên khách"
          value={customer.name}
          onChange={(event) => customer.setName(event.target.value)}
          onPressEnter={onClose}
        />
        <Input
          size="large"
          prefix={<MapPin size={16} className="text-muted" />}
          placeholder="Địa chỉ in lên 請求書 (tuỳ chọn)"
          maxLength={255}
          value={customer.address}
          onChange={(event) => customer.setAddress(event.target.value)}
          onPressEnter={onClose}
        />
        <Input
          size="large"
          type="email"
          prefix={<Mail size={16} className="text-muted" />}
          placeholder="Email nhận biên nhận (tuỳ chọn)"
          value={customer.email}
          onChange={(event) => customer.setEmail(event.target.value)}
          onPressEnter={onClose}
        />
      </div>
    </Modal>
  );
}

function PhoneLookup({
  customer,
  inputRef,
  onEnter,
}: {
  customer: PosCustomerState;
  inputRef: React.Ref<InputRef>;
  onEnter: () => void;
}) {
  const { suggestions, exactMatch, digits, lookingUp } = customer;
  const searched = digits.length >= MIN_PHONE_DIGITS && !lookingUp;

  return (
    <>
      <AutoComplete
        value={customer.phone}
        onChange={(value: string) => customer.setPhone(value)}
        onSelect={(_, option) => {
          const picked = suggestions.find((item) => item.id === option.key);
          if (picked) customer.select(picked);
        }}
        options={suggestions.map((item) => ({
          key: item.id,
          value: item.phone ?? item.id,
          label: (
            <div className="flex items-center gap-2 py-1">
              <Avatar size={28} className="bg-brand shrink-0">
                {item.fullName.charAt(0).toUpperCase()}
              </Avatar>
              <div className="min-w-0">
                <div className="truncate font-medium">{item.fullName}</div>
                <div className="text-description truncate text-xs">
                  {item.phone}
                  {item.email ? ` · ${item.email}` : ""}
                </div>
              </div>
            </div>
          ),
        }))}
        notFoundContent={lookingUp ? <Spin size="small" /> : undefined}
      >
        <Input
          ref={inputRef}
          allowClear
          size="large"
          inputMode="tel"
          prefix={<Phone size={16} className="text-muted" />}
          placeholder="Số điện thoại của khách"
          onPressEnter={onEnter}
        />
      </AutoComplete>

      {/* Cao cố định 2 dòng để nội dung gợi ý đổi không đẩy các ô bên dưới */}
      <div className="text-description h-8 text-xs">
        {digits.length === 0 ? (
          "Nhập số để tìm khách cũ hoặc tạo khách mới. Khách vãng lai thì bỏ trống số, chỉ nhập tên và địa chỉ."
        ) : !searched ? null : exactMatch ? (
          <>
            Số này thuộc khách <b className="text-fg">{exactMatch.fullName}</b>{" "}
            —{" "}
            <Button
              type="link"
              size="small"
              className="h-auto p-0 text-xs"
              onClick={() => customer.select(exactMatch)}
            >
              chọn khách này
            </Button>
          </>
        ) : suggestions.length > 0 ? (
          "Chọn khách trong gợi ý, hoặc nhập đủ số để tạo khách mới khi lên đơn."
        ) : (
          <>
            <Tag color="blue" className="mr-1">
              Khách mới
            </Tag>
            sẽ được lưu vào danh sách khách hàng khi lên đơn.
          </>
        )}
      </div>
    </>
  );
}
