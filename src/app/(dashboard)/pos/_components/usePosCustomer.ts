"use client";

import { useEffect, useState } from "react";

import { searchPosCustomers, type PosCustomer } from "@/lib/api/pos";

import { phoneDigits, SEARCH_DEBOUNCE_MS } from "./posTypes";

export const MIN_PHONE_DIGITS = 3;

/**
 * Khách của đơn tại quầy: không có số điện thoại = khách vãng lai (đơn không gắn
 * tài khoản, nhưng vẫn nhập được tên + địa chỉ để in 請求書); nhập số thì gợi ý
 * khách cũ, không chọn ai thì backend tự tìm/tạo khách theo số khi lên đơn.
 */
export function usePosCustomer() {
  const [selected, setSelected] = useState<PosCustomer>();
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [fetched, setFetched] = useState<PosCustomer[]>([]);
  const [lookingUp, setLookingUp] = useState(false);

  const digits = phoneDigits(phone);
  const lookupEnabled = !selected && digits.length >= MIN_PHONE_DIGITS;
  const suggestions = lookupEnabled ? fetched : [];
  const exactMatch = suggestions.find(
    (item) => phoneDigits(item.phone ?? "") === digits,
  );

  useEffect(() => {
    if (!lookupEnabled) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setLookingUp(true);
      try {
        const found = await searchPosCustomers(digits);
        if (!cancelled) setFetched(found);
      } catch {
        // Gợi ý hỏng không chặn bán hàng — vẫn lên đơn theo số điện thoại được
        if (!cancelled) setFetched([]);
      } finally {
        if (!cancelled) setLookingUp(false);
      }
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [digits, lookupEnabled]);

  const select = (customer: PosCustomer) => {
    setSelected(customer);
    setPhone(customer.phone ?? "");
    setName(customer.fullName);
    setEmail(customer.email ?? "");
  };

  const clear = () => {
    setSelected(undefined);
    setPhone("");
    setName("");
    setEmail("");
    setAddress("");
  };

  return {
    selected,
    phone,
    name,
    email,
    address,
    digits,
    suggestions,
    exactMatch,
    lookingUp,
    /** Không có số điện thoại — đơn của khách vãng lai, không gắn tài khoản */
    isWalkIn: !selected && phone.trim() === "",
    /** Đã nhập gì đó (số, tên, email hoặc địa chỉ) — còn thứ để "bỏ khỏi đơn" */
    hasDetails: [phone, name, email, address].some(
      (value) => value.trim() !== "",
    ),
    setPhone,
    setName,
    setEmail,
    setAddress,
    select,
    clear,
    /** Phần thông tin khách gửi kèm khi tạo đơn */
    orderFields: () => ({
      customerId: selected?.id,
      customerName: name.trim() || undefined,
      customerPhone: phone.trim() || undefined,
      customerEmail: email.trim() || undefined,
      customerAddress: address.trim() || undefined,
    }),
  };
}

export type PosCustomerState = ReturnType<typeof usePosCustomer>;
