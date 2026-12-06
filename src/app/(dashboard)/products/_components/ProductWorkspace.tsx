"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { App, Alert, Button, Skeleton, Tabs } from "antd";
import { ArrowLeft, Trash2 } from "lucide-react";

import { ProductStatusTag, ProductTypeTag } from "@/components/common/StatusTag";
import routes from "@/config/routes";
import { confirmDeleteProduct } from "@/lib/confirmDeleteProduct";
import { fetchProduct } from "@/lib/api/products";
import type { Product } from "@/types/product";
import type { ProductVariant } from "@/types/variant";

import { BundleTab } from "./bundle/BundleTab";
import { AttributesTab } from "./tabs/AttributesTab";
import { DescriptionTab } from "./tabs/DescriptionTab";
import { GeneralTab } from "./tabs/GeneralTab";
import { OptionsTab } from "./options/OptionsTab";
import { VariantsTab } from "./variants/VariantsTab";

type TabKey = "general" | "description" | "variants" | "options" | "bundle";

const DEFAULT_TAB: TabKey = "general";

/**
 * Màn sửa sản phẩm.
 *
 * Chia tab thay vì một form dài vì master / biến thể / option / combo là bốn
 * API riêng, hai permission riêng (`product.manage` và `inventory.manage`) và
 * không có transaction chung — gom vào một nút "Lưu" sẽ phải bắn N request rồi
 * không có cách nào rollback tử tế khi request thứ k thất bại. Mỗi tab tự lưu,
 * tự giữ trạng thái "chưa lưu" của riêng nó.
 *
 * Tab lưu ở query param để giữ nguyên một lần `GET /products/:id` (đã kèm
 * `variants` + `options`) khi chuyển qua lại.
 */
export function ProductWorkspace({ productId }: { productId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { message, modal } = App.useApp();

  const [product, setProduct] = useState<Product>();
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [actionsSlot, setActionsSlot] = useState<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    try {
      const next = await fetchProduct(productId);
      setProduct(next);
      setNotFound(false);
    } catch (error) {
      setNotFound(true);
      message.error(error instanceof Error ? error.message : "Không tải được sản phẩm");
    } finally {
      setLoading(false);
    }
  }, [message, productId]);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  const activeTab = (searchParams.get("tab") as TabKey | null) ?? DEFAULT_TAB;

  const setTab = (key: string) => {
    // `replace` để nút Back của trình duyệt không phải đi ngược qua từng tab
    router.replace(`${routes.products.detail(productId)}?tab=${key}`, { scroll: false });
  };

  /** Biến thể vừa đổi ở tab con — cập nhật tại chỗ để các tab khác thấy ngay */
  const applyVariants = useCallback((variants: ProductVariant[]) => {
    setProduct((current) =>
      current
        ? {
            ...current,
            variants,
            hasVariants: variants.length > 1,
            totalStock: variants.reduce((sum, variant) => sum + variant.stock, 0),
            minPrice: variants.length
              ? Math.min(...variants.map((variant) => variant.price))
              : undefined,
            maxPrice: variants.length
              ? Math.max(...variants.map((variant) => variant.price))
              : undefined,
          }
        : current,
    );
  }, []);

  const handleDelete = () => {
    if (!product) return;
    void confirmDeleteProduct({
      modal,
      message,
      product: { id: product.id, name: product.name },
      onDeleted: () => router.push(routes.products.index),
    });
  };

  const tabItems = useMemo(() => {
    if (!product) return [];

    const items = [
      {
        key: "general",
        label: "Thông tin chung",
        children: (
          <GeneralTab
            product={product}
            onSaved={setProduct}
            // Tab ẩn vẫn được giữ trong DOM (`destroyOnHidden={false}`), nên chỉ
            // tab đang mở mới được mượn chỗ trên header.
            actionsSlot={activeTab === "general" ? actionsSlot : null}
          />
        ),
      },
      {
        key: "description",
        label: "Mô tả chi tiết",
        children: <DescriptionTab productId={product.id} />,
      },
      {
        key: "variants",
        // Sản phẩm một phiên bản thì admin không cần biết chữ "phiên bản"
        label: product.hasVariants ? "Phiên bản & kho" : "Giá & kho",
        children: (
          <VariantsTab product={product} onVariantsChange={applyVariants} onReload={load} />
        ),
      },
    ];

    if (product.productType === "standard") {
      items.push({
        key: "options",
        label: "Biến thể",
        children: <OptionsTab product={product} onReload={load} />,
      });
      // Thuộc tính lọc chỉ phục vụ màn chọn linh kiện Build PC — chỉ hàng thường
      items.push({
        key: "attributes",
        label: "Thuộc tính lọc",
        children: <AttributesTab product={product} />,
      });
    }

    if (product.productType === "bundle") {
      items.push({
        key: "bundle",
        label: "Thành phần combo",
        children: <BundleTab product={product} onVariantsChange={applyVariants} />,
      });
    }

    return items;
  }, [actionsSlot, activeTab, applyVariants, load, product]);

  if (loading) {
    return (
      <div className="bg-card border-line shadow-card rounded-lg border p-6">
        <Skeleton active paragraph={{ rows: 8 }} />
      </div>
    );
  }

  if (notFound || !product) {
    return (
      <Alert
        type="error"
        showIcon
        message="Không tìm thấy sản phẩm"
        description="Sản phẩm có thể đã bị xoá hoặc bạn không có quyền truy cập."
        action={
          <Button onClick={() => router.push(routes.products.index)}>Về danh sách</Button>
        }
      />
    );
  }

  return (
    <>
      <div className="mb-3">
        <Link
          href={routes.products.index}
          className="text-muted hover:text-fg mb-1.5 inline-flex items-center gap-1 text-sm transition-colors"
        >
          <ArrowLeft size={14} />
          Danh sách sản phẩm
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-fg truncate text-xl font-semibold">{product.name}</h1>
              <ProductTypeTag type={product.productType} />
              <ProductStatusTag status={product.status} />
            </div>
            <p className="text-muted mt-0.5 text-sm">
              {product.categoryName || "Chưa có danh mục"}
              {product.brandName ? ` · ${product.brandName}` : ""}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* `contents` để nút của tab nằm thẳng hàng với nút xoá, không đội
                thêm một lớp box rỗng khi tab không có nút nào */}
            <div ref={setActionsSlot} className="contents" />

            <Button danger icon={<Trash2 size={16} />} onClick={handleDelete}>
              Xoá sản phẩm
            </Button>
          </div>
        </div>
      </div>

      <Tabs activeKey={activeTab} onChange={setTab} items={tabItems} destroyOnHidden={false} />
    </>
  );
}

export default ProductWorkspace;
