"use client";

import { useEffect, useState } from "react";

import { searchPosCustomers, type PosCustomer } from "@/lib/api/pos";

import { phoneDigits, SEARCH_DEBOUNCE_MS } from "./posTypes";

export const MIN_PHONE_DIGITS = 3;

/**
 * Khách của đơn tại quầy: để trống = khách vãng lai; nhập số điện thoại thì gợi
 * ý khách cũ, không chọn ai thì backend tự tìm/tạo khách theo số khi lên đơn.
 */
export function usePosCustomer() {
  const [selected, setSelected] = useState<PosCustomer>();
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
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
  };

  return {
    selected,
    phone,
    name,
    email,
    digits,
    suggestions,
    exactMatch,
    lookingUp,
    /** Chưa nhập gì — đơn sẽ là của khách vãng lai */
    isWalkIn: !selected && phone.trim() === "",
    setPhone,
    setName,
    setEmail,
    select,
    clear,
    /** Phần thông tin khách gửi kèm khi tạo đơn */
    orderFields: () => ({
      customerId: selected?.id,
      customerName: name.trim() || undefined,
      customerPhone: phone.trim() || undefined,
      customerEmail: email.trim() || undefined,
    }),
  };
}

export type PosCustomerState = ReturnType<typeof usePosCustomer>;
