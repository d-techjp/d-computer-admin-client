/**
 * Product master.
 *
 * Sau khi backend tách master / variant, file này **không còn đụng tới giá,
 * SKU hay tồn kho** — những thứ đó nằm ở `variants.ts`. Ở đây chỉ còn thông
 * tin trang sản phẩm: tên, ảnh, danh mục, thương hiệu, thông số dùng chung.
 */
import type {
  Product,
  ProductCondition,
  ProductSpec,
  ProductStatus,
  ProductType,
} from "@/types/product";

import { apiFetch, type QueryValue } from "./client";
import { buildFormData, type ImageInput } from "./formData";
import {
  parseListResponse,
  toListQuery,
  type ApiListParams,
  type ApiListResult,
} from "./pagination";
import {
  asArray,
  asBoolean,
  asEnum,
  asIsoDate,
  asNumber,
  asOptionalNumber,
  asOptionalString,
  asRecord,
  asString,
  asStringArray,
} from "./parse";
import { toOption, toVariant, type VariantPayload } from "./variants";

const PRODUCT_STATUSES = ["draft", "active", "out_of_stock", "archived"] as const;
const PRODUCT_TYPES = ["standard", "bundle", "service"] as const;
const PRODUCT_CONDITIONS = ["new", "used"] as const;

export interface ListProductsParams extends ApiListParams {
  productType?: ProductType;
  categoryId?: string;
  includeSubCategories?: boolean;
  /** Khớp đúng các id này, không tự tính danh mục con */
  categoryIds?: string[];
  brandId?: string;
  status?: ProductStatus;
  condition?: ProductCondition;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  isFeatured?: boolean;
}

/** `CreateProductDto` / `UpdateProductDto` — phần master, không kèm ảnh */
export interface ProductPayload {
  name?: string;
  slug?: string;
  productType?: ProductType;
  shortDescription?: string;
  specifications?: ProductSpec[];
  status?: ProductStatus;
  condition?: ProductCondition;
  isFeatured?: boolean;
  /**
   * Multipart bỏ qua null/chuỗi rỗng (`appendField`), nên muốn XOÁ bảo hành phải
   * gửi chuỗi `"null"` — backend đọc thành null.
   */
  warrantyMonths?: number | "null";
  isPriceOnRequest?: boolean;
  /** Cùng quy ước `"null"` để xoá như `warrantyMonths` */
  restockLeadMinMonths?: number | "null";
  restockLeadMaxMonths?: number | "null";
  categoryId?: string;
  brandId?: string;
}

function toSpecs(value: unknown): ProductSpec[] {
  // Contract mới lưu `specifications` dạng mảng có `position`. Vẫn chấp nhận
  // shape cũ `{ label: value }` hoặc `{ label, value }` để không vỡ dữ liệu cũ.
  if (Array.isArray(value)) {
    return value
      .map((item, index) => {
        const record = asRecord(item);
        return {
          name: asString(record.name ?? record.label),
          value: asString(record.value),
          position: asNumber(record.position, index),
        };
      })
      .filter((item) => item.name || item.value)
      .sort((a, b) => a.position - b.position);
  }

  return Object.entries(asRecord(value)).map(([name, specValue], index) => ({
    name,
    value: String(specValue ?? ""),
    position: index,
  }));
}

export function toProduct(value: unknown): Product {
  const record = asRecord(value);
  const category = asRecord(record.category);
  const brand = asRecord(record.brand);

  return {
    id: asString(record.id),
    name: asString(record.name),
    slug: asString(record.slug),
    productType: asEnum(record.productType, PRODUCT_TYPES, "standard"),
    status: asEnum(record.status, PRODUCT_STATUSES, "draft"),
    shortDescription: asString(record.shortDescription),
    thumbnail: asOptionalString(record.thumbnail),
    images: asStringArray(record.images),
    specs: toSpecs(record.specifications ?? record.specs),
    isFeatured: asBoolean(record.isFeatured),
    warrantyMonths: asOptionalNumber(record.warrantyMonths),
    condition: asEnum(record.condition, PRODUCT_CONDITIONS, "new"),
    isPriceOnRequest: asBoolean(record.isPriceOnRequest),
    restockLeadMinMonths: asOptionalNumber(record.restockLeadMinMonths),
    restockLeadMaxMonths: asOptionalNumber(record.restockLeadMaxMonths),
    hasVariants: asBoolean(record.hasVariants),
    minPrice: asOptionalNumber(record.minPrice),
    maxPrice: asOptionalNumber(record.maxPrice),
    totalStock: asNumber(record.totalStock),
    viewCount: asNumber(record.viewCount),
    soldCount: asNumber(record.soldCount),
    categoryId: asString(record.categoryId ?? category.id),
    categoryName: asString(record.categoryName ?? category.name),
    brandId: asString(record.brandId ?? brand.id),
    brandName: asString(record.brandName ?? brand.name),
    variants: asArray(record.variants).map(toVariant),
    variantCount: asNumber(record.variantCount),
    options: asArray(record.options).map(toOption),
    description: asOptionalString(record.description),
    createdAt: asIsoDate(record.createdAt ?? record.created_at),
  };
}

/** Ảnh gallery đầy đủ của master: thumbnail luôn đứng đầu */
export function productImagesOf(product: Pick<Product, "thumbnail" | "images">) {
  const { thumbnail, images } = product;
  return thumbnail && !images.includes(thumbnail) ? [thumbnail, ...images] : images;
}

export function listProducts(params: ListProductsParams) {
  const query: Record<string, QueryValue> = {
    ...toListQuery(params),
    productType: params.productType,
    categoryId: params.categoryId,
    includeSubCategories: params.includeSubCategories,
    categoryIds: params.categoryIds?.length ? params.categoryIds.join(",") : undefined,
    brandId: params.brandId,
    status: params.status,
    condition: params.condition,
    minPrice: params.minPrice,
    maxPrice: params.maxPrice,
    inStock: params.inStock,
    isFeatured: params.isFeatured,
  };

  return apiFetch<unknown>("/products", { query }).then((payload) =>
    parseListResponse(payload, toProduct, {
      page: params.page,
      pageSize: params.limit,
    }),
  );
}

export function fetchProduct(id: string) {
  return apiFetch<unknown>(`/products/${id}`).then(toProduct);
}

export function deleteProduct(id: string) {
  return apiFetch<void>(`/products/${id}`, { method: "DELETE" });
}

/**
 * `GET /products/{id}/bundle-usage` — combo (productType = bundle) đang dùng
 * sản phẩm này làm thành phần. Gọi trước khi xoá để cảnh báo: xoá xong các
 * combo này tự chuyển về `draft` (chưa bán) vì thiếu thành phần.
 */
export function fetchProductBundleUsage(id: string) {
  return apiFetch<unknown>(`/products/${id}/bundle-usage`).then((payload) =>
    asArray(payload).map(toProduct),
  );
}

/**
 * `POST /products` — **bắt buộc kèm `variants` tối thiểu 1 phần tử**: sản
 * phẩm không có biến thể là hàng không bán được, backend không có API tạo
 * sản phẩm rỗng.
 *
 * Endpoint chỉ nhận multipart nên `variants` và `specifications` phải là
 * chuỗi JSON (`buildFormData` tự stringify object).
 */
export function createProduct(
  payload: Required<Pick<ProductPayload, "name">> & ProductPayload,
  variants: VariantPayload[],
  images?: ImageInput[],
) {
  return apiFetch<unknown>("/products", {
    method: "POST",
    body: buildFormData({ ...payload, variants }, images),
  }).then(toProduct);
}

/**
 * `PATCH /products/{id}` — chỉ sửa master, **không đụng tới biến thể**.
 * Không gửi ảnh thì backend giữ nguyên ảnh hiện có.
 */
export function updateProduct(id: string, payload: ProductPayload, images?: ImageInput[]) {
  return apiFetch<unknown>(`/products/${id}`, {
    method: "PATCH",
    body: buildFormData({ ...payload }, images),
  }).then(toProduct);
}

function toDescriptionContent(value: unknown): string {
  if (typeof value === "string") return value;
  const record = asRecord(value);
  return asString(record.description ?? record.content);
}

/**
 * `GET /products/{id}/description` — gọi riêng khi người dùng bấm sửa mô tả
 * chi tiết, tránh tải/dựng sẵn trình soạn thảo rich text (nặng) ngay từ lúc
 * mở trang chỉnh sửa sản phẩm.
 */
export function fetchProductDescription(id: string) {
  return apiFetch<unknown>(`/products/${id}/description`).then(toDescriptionContent);
}

/** `PUT /products/{id}/description` — lưu độc lập với `updateProduct` */
export function updateProductDescription(id: string, content: string) {
  return apiFetch<unknown>(`/products/${id}/description`, {
    method: "PUT",
    body: { content },
  }).then(toDescriptionContent);
}

export function toProductListResult(
  payload: unknown,
  fallback: { page: number; pageSize: number },
) {
  return parseListResponse(payload, toProduct, fallback) satisfies ApiListResult<Product>;
}
