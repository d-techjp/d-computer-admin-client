"use client";

import { useRef, useState } from "react";
import { App } from "antd";

import { fetchPosShop, type PosShop } from "@/lib/api/pos";
import { printPosInvoice, type PosInvoiceInput } from "@/lib/posInvoice";

import { errorMessage } from "./posTypes";

/** In 請求書 từ giỏ đang có — không tạo đơn, không trừ kho. */
export function usePosInvoice() {
  const { message } = App.useApp();
  const [printing, setPrinting] = useState(false);
  // Thông tin cửa hàng hiếm khi đổi — lấy một lần cho cả phiên bán hàng
  const shop = useRef<PosShop>(undefined);

  const print = async (input: Omit<PosInvoiceInput, "shop">) => {
    setPrinting(true);
    try {
      shop.current ??= await fetchPosShop();
      printPosInvoice({ ...input, shop: shop.current });
    } catch (error) {
      message.error(errorMessage(error, "Không in được 請求書"));
    } finally {
      setPrinting(false);
    }
  };

  return { print, printing };
}
