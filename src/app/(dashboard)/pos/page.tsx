"use client";

import { useRef, useState } from "react";
import type { InputRef } from "antd";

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

/**
 * Bán tại quầy. Màn chính chỉ làm hai việc: chọn hàng (trái) và xem đơn (phải).
 * Khách hàng và thanh toán nằm trong hộp thoại riêng để màn bán hàng luôn gọn.
 */
export default function PosPage() {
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

  // Máy quét gõ mã + Enter: khớp đúng SKU/JAN thì vào giỏ luôn
  const { scan } = usePosScan(cart.add);
  const onSearchEnter = () =>
    void scan(products.keyword).then(
      (handled) => handled && products.setKeyword(""),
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
          onEnter={onSearchEnter}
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
