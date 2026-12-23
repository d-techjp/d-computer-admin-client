"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { App, Button, Input, Select, Space, Table, Tooltip } from "antd";
import type { ColumnsType } from "antd/es/table";
import { ExternalLink, ImageOff, Layers, Pencil, Plus, Trash2, Warehouse } from "lucide-react";

import { PermissionGate } from "@/components/auth/PermissionGate";
import { CopyableText } from "@/components/common/CopyableText";
import { CategoryTreeSelect } from "@/components/common/CategoryTreeSelect";
import { DataTable } from "@/components/common/DataTable";
import { PageHeader } from "@/components/common/PageHeader";
import {
  ProductConditionTag,
  ProductStatusTag,
  ProductTypeTag,
} from "@/components/common/StatusTag";
import { FormItemLayout } from "@/components/form/FormItemLayout";
import {
  DEFAULT_PRICE_RANGE,
  PriceRangePresetFilter,
  resolvePricePreset,
  type PriceRangeSearchValue,
} from "@/components/form/PriceRangePresetFilter";
import { SearchFilterBar } from "@/components/form/SearchFilterBar";
import routes from "@/config/routes";
import { useUrlSearchParams } from "@/hooks/useUrlSearchParams";
import { brandOptionsFrom, listBrands } from "@/lib/api/catalog";
import { listProducts } from "@/lib/api/products";
import { listProductVariants } from "@/lib/api/variants";
import { confirmDeleteProduct } from "@/lib/confirmDeleteProduct";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { DEFAULT_PAGE_SIZE, type SelectOption } from "@/types/common";
import {
  defaultVariantOf,
  PRODUCT_CONDITION_OPTIONS,
  PRODUCT_STATUS_LABEL,
  PRODUCT_TYPE_LABEL,
  type Product,
  type ProductCondition,
  type ProductStatus,
  type ProductType,
} from "@/types/product";
import { optionLabelOf, type ProductVariant } from "@/types/variant";

import { AdjustStockModal } from "./_components/variants/AdjustStockModal";
import { PriceRangeText } from "./_components/shared/PriceRangeText";

interface ProductFilters {
  keyword: string;
  productType?: ProductType;
  /** Rỗng = mọi danh mục */
  categoryIds: string[];
  brandId?: string;
  status?: ProductStatus;
  condition?: ProductCondition;
  priceRange: PriceRangeSearchValue;
}

const DEFAULT_FILTERS: ProductFilters = {
  keyword: "",
  categoryIds: [],
  priceRange: DEFAULT_PRICE_RANGE,
};

/** Đọc filter/page/pageSize đang áp dụng từ URL — nguồn sự thật cho `appliedFilters` */
function filtersFromSearchParams(params: URLSearchParams) {
  const preset = (params.get("price") as PriceRangeSearchValue["preset"] | null) ?? DEFAULT_PRICE_RANGE.preset;
  const priceRange: PriceRangeSearchValue =
    preset === "custom"
      ? {
          preset,
          min: params.has("min") ? Number(params.get("min")) : undefined,
          max: params.has("max") ? Number(params.get("max")) : undefined,
        }
      : resolvePricePreset(preset);

  const filters: ProductFilters = {
    keyword: params.get("q") ?? DEFAULT_FILTERS.keyword,
    productType: (params.get("type") as ProductType | null) ?? undefined,
    // Nhiều danh mục nối bằng dấu phẩy; link cũ chỉ có một id vẫn đọc được
    categoryIds: params.get("category")?.split(",").filter(Boolean) ?? [],
    brandId: params.get("brand") ?? undefined,
    status: (params.get("status") as ProductStatus | null) ?? undefined,
    condition: (params.get("condition") as ProductCondition | null) ?? undefined,
    priceRange,
  };

  return {
    filters,
    page: Number(params.get("page")) || 1,
    pageSize: Number(params.get("pageSize")) || DEFAULT_PAGE_SIZE,
  };
}

/** Chiều ngược lại — bỏ qua giá trị bằng default để URL gọn, dễ share */
function searchParamsFromFilters(
  filters: ProductFilters,
  page: number,
  pageSize: number,
): Record<string, string | undefined> {
  return {
    q: filters.keyword || undefined,
    type: filters.productType,
    category: filters.categoryIds.join(",") || undefined,
    brand: filters.brandId,
    status: filters.status,
    condition: filters.condition,
    price: filters.priceRange.preset !== "all" ? filters.priceRange.preset : undefined,
    min: filters.priceRange.preset === "custom" && filters.priceRange.min !== undefined
      ? String(filters.priceRange.min)
      : undefined,
    max: filters.priceRange.preset === "custom" && filters.priceRange.max !== undefined
      ? String(filters.priceRange.max)
      : undefined,
    page: page > 1 ? String(page) : undefined,
    pageSize: pageSize !== DEFAULT_PAGE_SIZE ? String(pageSize) : undefined,
  };
}

const STATUS_OPTIONS = Object.entries(PRODUCT_STATUS_LABEL).map(([value, label]) => ({
  label,
  value,
}));

const TYPE_OPTIONS = Object.entries(PRODUCT_TYPE_LABEL).map(([value, label]) => ({
  label,
  value,
}));

const CLIENT_SITE_URL = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") ?? "";

function clientProductDetailUrl(product: Product) {
  const identifier = product.slug || product.id;
  const path = `/products/${encodeURIComponent(identifier)}`;
  return CLIENT_SITE_URL ? `${CLIENT_SITE_URL}${path}` : path;
}

export default function ProductsPage() {
  const { message, modal } = App.useApp();
  const { searchParams, write } = useUrlSearchParams();
  const { filters: appliedFilters, page, pageSize } = useMemo(
    () => filtersFromSearchParams(searchParams),
    [searchParams],
  );

  const [rows, setRows] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<ProductFilters>(appliedFilters);
  // Khớp lại filter bar với `appliedFilters` khi nó đổi từ bên ngoài (Back/
  // Forward, dán URL khác, link filter sẵn từ trang khác) — setState ngay
  // trong render thay vì effect, theo pattern "Adjusting state when a prop
  // changes" của React để tránh render thừa.
  const [syncedFilters, setSyncedFilters] = useState(appliedFilters);
  if (syncedFilters !== appliedFilters) {
    setSyncedFilters(appliedFilters);
    setFilters(appliedFilters);
  }
  const [brandOptions, setBrandOptions] = useState<SelectOption[]>([]);
  const [adjustingVariant, setAdjustingVariant] = useState<ProductVariant>();

  /**
   * Biến thể của từng sản phẩm, nạp lười khi người dùng bung dòng: response
   * danh sách chỉ trả biến thể mặc định (1 phần tử), muốn đủ phải gọi riêng.
   */
  const [variantsByProduct, setVariantsByProduct] = useState<Record<string, ProductVariant[]>>({});
  const [loadingVariants, setLoadingVariants] = useState<Record<string, boolean>>({});

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      const response = await listProducts({
        page,
        limit: pageSize,
        search: appliedFilters.keyword,
        productType: appliedFilters.productType,
        categoryIds: appliedFilters.categoryIds,
        brandId: appliedFilters.brandId,
        status: appliedFilters.status,
        condition: appliedFilters.condition,
        minPrice: appliedFilters.priceRange.min,
        maxPrice: appliedFilters.priceRange.max,
        sortBy: "createdAt",
        sortOrder: "DESC",
      });
      setRows(response.data);
      setTotal(response.total);
      // Dữ liệu vừa đổi thì cache biến thể cũ không còn đúng
      setVariantsByProduct({});
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Không tải được danh sách sản phẩm");
    } finally {
      setLoading(false);
    }
  }, [appliedFilters, message, page, pageSize]);

  useEffect(() => {
    queueMicrotask(() => void loadRows());
  }, [loadRows]);

  useEffect(() => {
    // Danh mục do `CategoryTreeSelect` tự nạp; ở đây chỉ còn thương hiệu
    listBrands({ page: 1, limit: 100, sortBy: "name", sortOrder: "ASC", isActive: true })
      .then((brands) => setBrandOptions(brandOptionsFrom(brands.data)))
      .catch(() => setBrandOptions([]));
  }, []);

  const patchFilters = (patch: Partial<ProductFilters>) => {
    setFilters((current) => ({ ...current, ...patch }));
  };

  const search = () => {
    write(searchParamsFromFilters(filters, 1, pageSize));
  };

  const reset = () => {
    setFilters(DEFAULT_FILTERS);
    write(searchParamsFromFilters(DEFAULT_FILTERS, 1, DEFAULT_PAGE_SIZE));
  };

  const handleDelete = useCallback(
    (record: Product) => {
      void confirmDeleteProduct({
        modal,
        message,
        product: { id: record.id, name: record.name },
        onDeleted: loadRows,
      });
    },
    [loadRows, message, modal],
  );

  const loadVariants = useCallback(
    async (productId: string) => {
      if (variantsByProduct[productId] || loadingVariants[productId]) return;

      setLoadingVariants((current) => ({ ...current, [productId]: true }));
      try {
        const variants = await listProductVariants(productId);
        setVariantsByProduct((current) => ({ ...current, [productId]: variants }));
      } catch (error) {
        message.error(error instanceof Error ? error.message : "Không tải được danh sách phiên bản");
      } finally {
        setLoadingVariants((current) => ({ ...current, [productId]: false }));
      }
    },
    [loadingVariants, message, variantsByProduct],
  );

  /**
   * Đồng bộ lại số tồn hiển thị sau khi điều chỉnh kho, không cần tải lại cả trang.
   *
   * Chỉ tin `stock` từ response của `PATCH /variants/:id/stock` — đây là giá
   * trị server tính, FE không biết trước. Không dùng cả object `updated` để
   * ghi đè variant hiện có: OpenAPI không khai response schema cho endpoint
   * này, và ít nhất một trường (`costPrice`) đã xác nhận không bao giờ xuất
   * hiện trong response — ghi đè cả object có thể vô tình xoá trắng những
   * trường không liên quan tới lần điều chỉnh kho này.
   */
  const applyVariantUpdate = (updated: ProductVariant) => {
    setVariantsByProduct((current) => {
      const variants = current[updated.productId];
      if (!variants) return current;
      return {
        ...current,
        [updated.productId]: variants.map((item) =>
          item.id === updated.id ? { ...item, stock: updated.stock } : item,
        ),
      };
    });

    setRows((current) =>
      current.map((product) =>
        product.id === updated.productId
          ? {
              ...product,
              variants: product.variants.map((item) =>
                item.id === updated.id ? { ...item, stock: updated.stock } : item,
              ),
              totalStock: product.hasVariants ? product.totalStock : updated.stock,
            }
          : product,
      ),
    );
  };

  /**
   * Cột của bảng biến thể hiện khi bung một dòng sản phẩm.
   *
   * Bề rộng khớp chính xác với cột cùng vị trí ở bảng sản phẩm (Sản phẩm 320 /
   * Danh mục 140 / Thương hiệu 120 / Giá bán 200 / Tồn kho 110 / Trạng thái 120 /
   * Thao tác 160) và ẩn header riêng (`showHeader={false}` ở nơi dùng) — nhờ
   * dùng lại đúng antd `Table` với cùng bộ `width`, antd tự tính toán cột theo
   * cách giống hệt bảng cha nên các dòng biến thể luôn thẳng hàng với header
   * phía trên, không phải tự canh tay bằng div/flex (dễ lệch vài px so với
   * padding cell thật của antd).
   */
  const variantColumns = useMemo<ColumnsType<ProductVariant>>(
    () => [
      {
        key: "name",
        width: 320,
        render: (_, variant) => {
          const label = optionLabelOf(variant) || variant.name;
          return (
            <div className="flex min-w-0 items-center gap-3">
              <div className="bg-card border-line relative h-8 w-8 shrink-0 overflow-hidden rounded border">
                {variant.thumbnail ? (
                  <Image
                    src={variant.thumbnail}
                    alt={label}
                    fill
                    unoptimized
                    sizes="32px"
                    className="object-cover"
                  />
                ) : (
                  <span className="text-muted flex h-full items-center justify-center">
                    <ImageOff size={12} />
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm">
                  {label}
                  {/* Gộp thẳng vào tên thay vì một cột riêng — mặc định là
                      thuộc tính của chính phiên bản này, không cần tách cột */}
                  {variant.isDefault && (
                    <span className="text-muted ml-1 text-xs font-normal">(mặc định)</span>
                  )}
                </div>
                <div className="text-muted text-xs">
                  <CopyableText text={variant.sku} />
                </div>
              </div>
            </div>
          );
        },
      },
      // Danh mục & thương hiệu giống hệt dòng sản phẩm cha ngay phía trên — để trống cho đỡ rối mắt
      { key: "category", width: 140 },
      { key: "brand", width: 120 },
      {
        key: "price",
        width: 200,
        align: "right",
        render: (_, variant) => formatCurrency(variant.price),
      },
      {
        key: "stock",
        width: 110,
        align: "right",
        render: (_, variant) =>
          variant.trackInventory ? (
            <span className={variant.stock <= 0 ? "text-danger font-semibold" : ""}>
              {formatNumber(variant.stock)}
            </span>
          ) : (
            <Tooltip title="Không quản lý tồn kho">
              <span className="text-muted">—</span>
            </Tooltip>
          ),
      },
      {
        key: "status",
        width: 120,
        align: "center",
        render: (_, variant) =>
          !variant.isActive ? <span className="text-danger text-xs">Đã tắt</span> : null,
      },
      {
        key: "actions",
        width: 160,
        align: "center",
        render: (_, variant) => {
          const canAdjustStock =
            variant.trackInventory && variant.bundleInventoryPolicy !== "derived_from_components";
          if (!canAdjustStock) return null;

          return (
            <PermissionGate permission="inventory.manage">
              <Tooltip title="Điều chỉnh tồn kho">
                <Button
                  type="text"
                  size="small"
                  icon={<Warehouse size={16} />}
                  onClick={() => setAdjustingVariant(variant)}
                />
              </Tooltip>
            </PermissionGate>
          );
        },
      },
    ],
    [],
  );

  const columns = useMemo<ColumnsType<Product>>(
    () => [
      {
        title: "Sản phẩm",
        dataIndex: "name",
        fixed: "left",
        width: 320,
        render: (_, record) => {
          const thumbnail = record.thumbnail ?? record.images[0];
          const defaultVariant = defaultVariantOf(record);

          return (
            <div className="flex min-w-0 items-center gap-3">
              <div className="bg-subtle border-line relative h-11 w-11 shrink-0 overflow-hidden rounded border">
                {thumbnail ? (
                  <Image
                    src={thumbnail}
                    alt={record.name}
                    fill
                    unoptimized
                    sizes="44px"
                    className="object-cover"
                  />
                ) : (
                  <span className="text-muted flex h-full items-center justify-center">
                    <ImageOff size={16} />
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <div className="flex min-w-0 items-center gap-2">
                  {/* Mở tab mới: tab danh sách giữ nguyên bộ lọc, trang và dòng đang bung */}
                  <Link
                    href={routes.products.detail(record.id)}
                    target="_blank"
                    rel="noopener"
                    className="line-clamp-1 font-semibold"
                  >
                    {record.name}
                  </Link>
                  <ProductTypeTag type={record.productType} />
                  <ProductConditionTag condition={record.condition} />
                </div>
                {/* Trạng thái nằm trong cột ghim bên trái chứ không ở cột riêng:
                    màn hình hẹp bảng phải cuộn ngang, cột riêng bị đẩy khuất nên
                    không nhìn ra sản phẩm đang bán hay chưa.
                    Master không còn SKU — một phiên bản thì hiện SKU của nó,
                    nhiều phiên bản thì hiện số lượng để khỏi chọn bừa một cái */}
                <div className="text-muted mt-0.5 flex min-w-0 items-center gap-1.5 text-xs [&_.ant-tag]:me-0">
                  <ProductStatusTag status={record.status} />
                  {record.hasVariants ? (
                    <span className="inline-flex items-center gap-1">
                      <Layers size={12} />
                      {formatNumber(record.variantCount || 0)} phiên bản
                    </span>
                  ) : (
                    defaultVariant?.sku ? (
                      <CopyableText text={defaultVariant.sku} className="truncate" />
                    ) : (
                      <span>—</span>
                    )
                  )}
                </div>
              </div>
            </div>
          );
        },
      },
      {
        title: "Danh mục",
        dataIndex: "categoryName",
        width: 140,
        render: (value?: string) => value || "—",
      },
      {
        title: "Thương hiệu",
        dataIndex: "brandName",
        width: 120,
        render: (value?: string) => value || "—",
      },
      {
        title: "Giá bán",
        key: "price",
        width: 200,
        align: "right",
        render: (_, record) => <PriceRangeText product={record} />,
      },
      {
        title: "Tồn kho",
        dataIndex: "totalStock",
        width: 110,
        align: "right",
        render: (value: number, record) => {
          if (record.productType === "service") {
            return (
              <Tooltip title="Dịch vụ không quản lý tồn kho">
                <span className="text-muted">—</span>
              </Tooltip>
            );
          }
          return (
            <span className={value === 0 ? "text-danger font-semibold" : ""}>
              {formatNumber(value)}
            </span>
          );
        },
      },
      {
        title: "Thao tác",
        key: "actions",
        width: 160,
        align: "center",
        fixed: "right",
        render: (_, record) => {
          const defaultVariant = defaultVariantOf(record);
          // Sản phẩm nhiều phiên bản không biết chỉnh kho cho phiên bản nào,
          // nên phải vào tab Phiên bản chọn đúng dòng.
          const canQuickAdjust =
            !record.hasVariants &&
            !!defaultVariant &&
            defaultVariant.trackInventory &&
            defaultVariant.bundleInventoryPolicy !== "derived_from_components";

          return (
            <Space size="small">
              {canQuickAdjust && (
                <PermissionGate permission="inventory.manage">
                  <Tooltip title="Điều chỉnh tồn kho">
                    <Button
                      type="text"
                      size="small"
                      icon={<Warehouse size={16} />}
                      onClick={() => setAdjustingVariant(defaultVariant)}
                    />
                  </Tooltip>
                </PermissionGate>
              )}
              <Tooltip title="Preview">
                <a
                  href={clientProductDetailUrl(record)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Button type="text" size="small" icon={<ExternalLink size={16} />} />
                </a>
              </Tooltip>
              <Tooltip title="Sửa">
                <Link href={routes.products.detail(record.id)} target="_blank" rel="noopener">
                  <Button type="text" size="small" icon={<Pencil size={16} />} />
                </Link>
              </Tooltip>
              <Tooltip title="Xoá">
                <Button
                  type="text"
                  size="small"
                  danger
                  icon={<Trash2 size={16} />}
                  onClick={() => handleDelete(record)}
                />
              </Tooltip>
            </Space>
          );
        },
      },
    ],
    // `handleDelete` đổi theo bộ lọc/trang hiện tại — phải nằm trong deps,
    // nếu không nút xoá sẽ tải lại danh sách theo bộ lọc của lần render đầu.
    [handleDelete],
  );

  return (
    <>
      <PageHeader
        title="Danh sách sản phẩm"
        description="Quản lý sản phẩm điện tử và linh kiện máy tính đang kinh doanh"
        extra={
          <Link href={routes.products.new}>
            <Button type="primary" icon={<Plus size={16} />}>
              Thêm sản phẩm
            </Button>
          </Link>
        }
      />

      <SearchFilterBar onSearch={search} onReset={reset} loading={loading}>
        <FormItemLayout label="Tên hoặc mã SKU">
          <Input
            allowClear
            placeholder="Nhập tên sản phẩm hoặc SKU"
            value={filters.keyword}
            onChange={(event) => patchFilters({ keyword: event.target.value })}
          />
        </FormItemLayout>

        <FormItemLayout label="Loại sản phẩm">
          <Select
            allowClear
            placeholder="Tất cả loại"
            options={TYPE_OPTIONS}
            value={filters.productType}
            onChange={(productType) => patchFilters({ productType })}
            className="w-full"
          />
        </FormItemLayout>

        <FormItemLayout label="Trạng thái">
          <Select
            allowClear
            placeholder="Tất cả trạng thái"
            options={STATUS_OPTIONS}
            value={filters.status}
            onChange={(status) => patchFilters({ status })}
            className="w-full"
          />
        </FormItemLayout>

        <FormItemLayout label="Tình trạng">
          <Select
            allowClear
            placeholder="Mới và cũ"
            options={PRODUCT_CONDITION_OPTIONS}
            value={filters.condition}
            onChange={(condition) => patchFilters({ condition })}
            className="w-full"
          />
        </FormItemLayout>

        <FormItemLayout label="Thương hiệu">
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Tất cả thương hiệu"
            options={brandOptions}
            value={filters.brandId}
            onChange={(brandId) => patchFilters({ brandId })}
            className="w-full"
          />
        </FormItemLayout>

        <FormItemLayout label="Danh mục">
          <CategoryTreeSelect
            value={filters.categoryIds}
            onChange={(categoryIds) => patchFilters({ categoryIds })}
          />
        </FormItemLayout>

        <PriceRangePresetFilter
          value={filters.priceRange}
          onChange={(priceRange) => patchFilters({ priceRange })}
          className="sm:col-span-2"
        />
      </SearchFilterBar>

      <DataTable<Product>
        rowKey="id"
        columns={columns}
        dataSource={rows}
        loading={loading}
        expandable={{
          // Chỉ sản phẩm nhiều phiên bản mới có gì để bung
          rowExpandable: (record) => record.hasVariants,
          onExpand: (expanded, record) => {
            if (expanded) void loadVariants(record.id);
          },
          expandedRowRender: (record) => (
            <Table<ProductVariant>
              rowKey="id"
              size="middle"
              showHeader={false}
              columns={variantColumns}
              dataSource={variantsByProduct[record.id] ?? []}
              loading={loadingVariants[record.id]}
              pagination={false}
              rowClassName="!bg-subtle hover:!bg-row-hover"
              locale={{ emptyText: "Chưa có phiên bản" }}
            />
          ),
        }}
        pagination={{
          current: page,
          pageSize,
          total,
          onChange: (nextPage, nextPageSize) => {
            write({
              page: nextPage > 1 ? String(nextPage) : undefined,
              pageSize: nextPageSize !== DEFAULT_PAGE_SIZE ? String(nextPageSize) : undefined,
            });
          },
        }}
      />

      <AdjustStockModal
        variant={adjustingVariant}
        onClose={() => setAdjustingVariant(undefined)}
        onAdjusted={applyVariantUpdate}
      />
    </>
  );
}
