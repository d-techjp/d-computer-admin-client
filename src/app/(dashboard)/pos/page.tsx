"use client";

import { useRef, useState } from "react";
import { App, type InputRef } from "antd";

import { PageHeader } from "@/components/common/PageHeader";

import { CartPanel } from "./_components/CartPanel";
import { CheckoutModal } from "./_components/CheckoutModal";
import { CustomerModal } from "./_components/CustomerModal";
import { ProductPanel } from "./_components/ProductPanel";
import { useFitHeight } from "./_components/useFitHeight";
import { usePosCart } from "./_components/usePosCart";
import { usePosCheckout } from "./_components/usePosCheckout";
import { usePosCustomer } from "./_components/usePosCustomer";
import { usePosInvoice } from "./_components/usePosInvoice";
import { usePosProducts } from "./_components/usePosProducts";
import { usePosScan } from "./_components/usePosScan";
import { normalizeScannedCode, useScanInput } from "./_components/useScanInput";
import { useScannerKeys } from "./_components/useScannerKeys";

/**
 * Bán tại quầy. Màn chính chỉ làm hai việc: chọn hàng (trái) và xem đơn (phải).
 * Khách hàng và thanh toán nằm trong hộp thoại riêng để màn bán hàng luôn gọn.
 */
export default function PosPage() {
  const { message } = App.useApp();
  const products = usePosProducts();
  const cart = usePosCart();
  const customer = usePosCustomer();
  const [customerOpen, setCustomerOpen] = useState(false);
  const searchRef = useRef<InputRef>(null);

  const checkout = usePosCheckout({
    total: cart.total,
    buildOrder: () => ({
      ...customer.orderFields(),
      items: cart.lines.map((line) => ({
        variantId: line.variantId,
        quantity: line.quantity,
      })),
      discount: cart.discount || undefined,
    }),
    onPaid: () => {
      cart.reset();
      customer.clear();
      products.refresh(); // tồn kho vừa đổi
      searchRef.current?.focus(); // sẵn sàng quét món của đơn kế tiếp
    },
  });

  // Quét mã: khớp đúng SKU/JAN thì vào giỏ luôn, quét lại cùng món = +1
  const { scan } = usePosScan((variant) => {
    const quantity = cart.add(variant);
    // `key` theo món: quét liên tục cùng món thì cập nhật một toast, không chồng nhiều cái
    if (quantity !== null)
      message.success({
        key: `pos-scan-${variant.variantId}`,
        content: `Đã thêm ${variant.sku} vào giỏ (SL: ${quantity})`,
      });
  });
  const submitSearch = (value: string, scanned: boolean) => {
    const code = normalizeScannedCode(value);
    // Xoá ô tìm NGAY (không đợi API) để lần quét kế tiếp không dính vào mã trước
    products.setKeyword("");
    void scan(code).then((found) => {
      if (found) return;
      // Máy quét: báo rõ mã đọc được để biết sai ở đâu (IME, tem in sai…).
      // Gõ tay rồi Enter: trả chữ lại ô tìm, có thể là tên đang gõ dở
      if (scanned) message.warning(`Không tìm thấy sản phẩm có mã "${code}"`);
      else products.setKeyword((current) => current || value);
    });
  };
  const scanInput = useScanInput(
    () => searchRef.current?.input?.value ?? "",
    submitSearch,
  );
  // Con trỏ không nằm trong ô nhập nào (vừa bấm nút trong giỏ…) vẫn quét được
  useScannerKeys(
    (code) => {
      searchRef.current?.focus();
      submitSearch(code, true);
    },
    !customerOpen && !checkout.open,
  );

  const invoice = usePosInvoice();
  const printInvoice = () =>
    void invoice.print({
      customerName: customer.selected?.fullName ?? customer.name.trim(),
      customerAddress: customer.address.trim(),
      lines: cart.lines,
      discount: cart.discount,
      total: cart.total,
    });

  const layoutRef = useRef<HTMLDivElement>(null);
  const fitHeight = useFitHeight(layoutRef);

  const customerLabel = customer.isWalkIn
    ? customer.name.trim() || "Khách vãng lai"
    : (customer.selected?.fullName ?? (customer.name.trim() || customer.phone));

  return (
    <div>
      <PageHeader title="Bán tại quầy" />

      <div
        ref={layoutRef}
        style={fitHeight ? { height: fitHeight } : undefined}
        className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_420px]"
      >
        <ProductPanel
          keyword={products.keyword}
          onKeywordChange={products.setKeyword}
          onSearchKeyDown={scanInput.onKeyDown}
          searchRef={searchRef}
          results={products.results}
          searching={products.searching}
          quantityById={cart.quantityById}
          onAdd={cart.add}
        />
        <CartPanel
          cart={cart}
          customer={customer}
          onEditCustomer={() => setCustomerOpen(true)}
          onPrintInvoice={printInvoice}
          printingInvoice={invoice.printing}
          onCheckout={checkout.start}
        />
      </div>

      <CustomerModal
        open={customerOpen}
        customer={customer}
        onClose={() => setCustomerOpen(false)}
      />
      <CheckoutModal
        checkout={checkout}
        total={cart.total}
        summary={`${cart.itemCount} sản phẩm · ${customerLabel}`}
      />
    </div>
  );
}
