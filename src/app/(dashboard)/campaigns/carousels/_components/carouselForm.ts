import type { CarouselPayload } from "@/lib/api/carousels";
import type { SelectOption } from "@/types/common";
import {
  CAROUSEL_DEFAULT_LIMIT,
  CAROUSEL_SORT_LABEL,
  CAROUSEL_SORT_ORDER_LABEL,
  type Carousel,
  type CarouselFilter,
  type CarouselSortBy,
  type CarouselSortOrder,
} from "@/types/carousel";
import {
  PRODUCT_TYPE_LABEL,
  type ProductCondition,
  type ProductType,
} from "@/types/product";

/** Filter phẳng ra từng field để react-hook-form quản lý, gom lại lúc submit */
export interface CarouselFormValues {
  name: string;
  slug?: string;
  subtitle?: string;
  description?: string;
  imageUrl?: string;
  itemLimit: number;
  isActive: boolean;
  search?: string;
  categoryIds: string[];
  brandId?: string;
  productType?: ProductType;
  condition?: ProductCondition;
  minPrice?: number;
  maxPrice?: number;
  inStock: boolean;
  isFeatured: boolean;
  sortBy: CarouselSortBy;
  sortOrder: CarouselSortOrder;
}

export const EMPTY_FORM: CarouselFormValues = {
  name: "",
  slug: "",
  subtitle: "",
  description: "",
  imageUrl: "",
  itemLimit: CAROUSEL_DEFAULT_LIMIT,
  isActive: true,
  search: "",
  categoryIds: [],
  inStock: false,
  isFeatured: false,
  sortBy: "createdAt",
  sortOrder: "DESC",
};

export function toFormValues(carousel: Carousel): CarouselFormValues {
  const { filters } = carousel;
  return {
    name: carousel.name,
    slug: carousel.slug,
    subtitle: carousel.subtitle ?? "",
    description: carousel.description ?? "",
    imageUrl: carousel.imageUrl ?? "",
    itemLimit: carousel.itemLimit,
    isActive: carousel.isActive,
    search: filters.search ?? "",
    // Carousel lưu theo dạng cũ (`categoryId`) → đổi sang `categoryIds`; lưu lại là
    // ghi dạng mới. Backend tự mở rộng nhánh con nên `includeSubCategories=true` giữ nguyên nghĩa.
    categoryIds: filters.categoryIds?.length
      ? filters.categoryIds
      : filters.categoryId
        ? [filters.categoryId]
        : [],
    brandId: filters.brandId,
    productType: filters.productType,
    condition: filters.condition,
    minPrice: filters.minPrice,
    maxPrice: filters.maxPrice,
    inStock: !!filters.inStock,
    isFeatured: !!filters.isFeatured,
    sortBy: filters.sortBy ?? "createdAt",
    sortOrder: filters.sortOrder ?? "DESC",
  };
}

export function toFilter(values: Partial<CarouselFormValues>): CarouselFilter {
  return {
    search: values.search || undefined,
    categoryIds: values.categoryIds?.length ? values.categoryIds : undefined,
    brandId: values.brandId || undefined,
    productType: values.productType,
    condition: values.condition || undefined,
    minPrice: values.minPrice ?? undefined,
    maxPrice: values.maxPrice ?? undefined,
    inStock: values.inStock || undefined,
    isFeatured: values.isFeatured || undefined,
    sortBy: values.sortBy,
    sortOrder: values.sortOrder,
  };
}

export function toPayload(
  values: CarouselFormValues,
): CarouselPayload & { name: string } {
  return {
    name: values.name,
    slug: values.slug || undefined,
    subtitle: values.subtitle || undefined,
    description: values.description || undefined,
    imageUrl: values.imageUrl || undefined,
    filters: toFilter(values),
    itemLimit: Number(values.itemLimit),
    isActive: values.isActive,
  };
}

const toOptions = (labels: Record<string, string>): SelectOption[] =>
  Object.entries(labels).map(([value, label]) => ({ label, value }));

export const SORT_OPTIONS = toOptions(CAROUSEL_SORT_LABEL);
export const SORT_ORDER_OPTIONS = toOptions(CAROUSEL_SORT_ORDER_LABEL);
export const TYPE_OPTIONS = toOptions(PRODUCT_TYPE_LABEL);
