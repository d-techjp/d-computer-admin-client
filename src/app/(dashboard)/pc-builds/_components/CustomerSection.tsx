"use client";

import { useEffect, useState } from "react";
import { AutoComplete, Button, Input, Spin, Tag } from "antd";
import { MapPin, Phone, UserRound, X } from "lucide-react";

import { FormItemLayout } from "@/components/form/FormItemLayout";
import { searchPcBuildCustomers } from "@/lib/api/pcBuilds";
import type { PcBuildCustomerFields, PcBuildCustomerSuggestion } from "@/types/pcBuild";

const MIN_PHONE_DIGITS = 3;
const SEARCH_DEBOUNCE_MS = 300;

const phoneDigits = (value: string) => value.replace(/\D/g, "");

interface CustomerSectionProps {
  value: PcBuildCustomerFields;
  onChange: (patch: Partial<PcBuildCustomerFields>) => void;
}

/**
 * Giống ô khách ở màn Bán tại quầy: gõ SĐT để gợi ý khách cũ (gắn tài khoản),
 * khách vãng lai thì nhập tay tên + SĐT. Báo giá KHÔNG tự tạo tài khoản như POS.
 */
export function CustomerSection({ value, onChange }: CustomerSectionProps) {
  const [suggestions, setSuggestions] = useState<PcBuildCustomerSuggestion[]>([]);
  const [lookingUp, setLookingUp] = useState(false);
  const digits = phoneDigits(value.customerPhone);
  const lookupEnabled = !value.customerId && digits.length >= MIN_PHONE_DIGITS;

  useEffect(() => {
    if (!lookupEnabled) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLookingUp(true);
      try {
        const found = await searchPcBuildCustomers(digits);
        if (!cancelled) setSuggestions(found);
      } catch {
        // Gợi ý hỏng không chặn việc soạn cấu hình — vẫn nhập tay được
        if (!cancelled) setSuggestions([]);
      } finally {
        if (!cancelled) setLookingUp(false);
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [digits, lookupEnabled]);

  const select = (customer: PcBuildCustomerSuggestion) =>
    onChange({
      customerId: customer.id,
      customerPhone: customer.phone ?? "",
      customerName: customer.fullName,
    });

  return (
    <div className="grid gap-3 md:grid-cols-2">
      <FormItemLayout
        label="Số điện thoại"
        helpText="Để trống nếu khách vãng lai. Nhập số để tìm khách cũ."
      >
        <AutoComplete
          value={value.customerPhone}
          options={(lookupEnabled ? suggestions : []).map((item) => ({
            value: item.id,
            label: (
              <div className="min-w-0">
                <div className="truncate font-medium">{item.fullName}</div>
                <div className="text-muted truncate text-xs">{item.phone}</div>
              </div>
            ),
          }))}
          notFoundContent={lookupEnabled && lookingUp ? <Spin size="small" /> : undefined}
          onSelect={(id: string) => {
            const picked = suggestions.find((item) => item.id === id);
            if (picked) select(picked);
          }}
          onChange={(text: string) => onChange({ customerPhone: text, customerId: undefined })}
        >
          <Input
            inputMode="tel"
            prefix={<Phone size={16} className="text-muted" />}
            placeholder="090-1234-5678"
          />
        </AutoComplete>
      </FormItemLayout>

      <FormItemLayout label="Tên khách (in trên 請求書)">
        <Input
          prefix={<UserRound size={16} className="text-muted" />}
          placeholder="SCOTT LA"
          value={value.customerName}
          onChange={(event) => onChange({ customerName: event.target.value })}
          suffix={
            value.customerId ? (
              <span className="flex items-center gap-1">
                <Tag color="green" className="m-0">
                  Khách cũ
                </Tag>
                <Button
                  type="text"
                  size="small"
                  aria-label="Bỏ liên kết tài khoản"
                  icon={<X size={14} />}
                  onClick={() => onChange({ customerId: undefined })}
                />
              </span>
            ) : undefined
          }
        />
      </FormItemLayout>

      <FormItemLayout label="Địa chỉ khách (tuỳ chọn)" className="md:col-span-2">
        <Input
          prefix={<MapPin size={16} className="text-muted" />}
          placeholder="HYOGO-AKASHI"
          value={value.customerAddress}
          onChange={(event) => onChange({ customerAddress: event.target.value })}
        />
      </FormItemLayout>
    </div>
  );
}
