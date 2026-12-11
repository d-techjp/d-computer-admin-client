"use client";

import { Filter } from "lucide-react";
import { Controller, type Control } from "react-hook-form";

import { CategoryTreeSelect } from "@/components/common/CategoryTreeSelect";
import { FormItemLayout } from "@/components/form/FormItemLayout";
import {
  CheckboxField,
  CurrencyField,
  SelectField,
  TextField,
} from "@/components/form/fields";
import type { SelectOption } from "@/types/common";
import { PRODUCT_CONDITION_OPTIONS } from "@/types/product";

import {
  SORT_OPTIONS,
  SORT_ORDER_OPTIONS,
  TYPE_OPTIONS,
  type CarouselFormValues,
} from "./carouselForm";
import { FormSection } from "./FormSection";

interface CarouselFilterFieldsProps {
  control: Control<CarouselFormValues>;
  brandOptions: SelectOption[];
}

/**
 * Bộ lọc quyết định carousel ra hàng nào. Xếp theo mức hay dùng: danh mục → hãng,
 * loại, tình trạng → giá → sắp xếp; hai tuỳ chọn tick để cuối.
 */
export function CarouselFilterFields({
  control,
  brandOptions,
}: CarouselFilterFieldsProps) {
  return (
    <FormSection
      icon={Filter}
      title="Chọn sản phẩm"
      description="Carousel tự lấy hàng đang bán khớp các điều kiện dưới đây."
    >
      <Controller
        name="categoryIds"
        control={control}
        render={({ field }) => (
          <FormItemLayout label="Danh mục">
            <CategoryTreeSelect value={field.value} onChange={field.onChange} />
          </FormItemLayout>
        )}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SelectField
          name="brandId"
          control={control}
          label="Thương hiệu"
          options={brandOptions}
          placeholder="Tất cả"
        />
        <SelectField
          name="productType"
          control={control}
          label="Loại sản phẩm"
          options={TYPE_OPTIONS}
          placeholder="Tất cả"
        />
        <SelectField
          name="condition"
          control={control}
          label="Tình trạng"
          options={PRODUCT_CONDITION_OPTIONS}
          placeholder="Mới và cũ"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CurrencyField
          name="minPrice"
          control={control}
          label="Giá từ"
          placeholder="0"
        />
        <CurrencyField
          name="maxPrice"
          control={control}
          label="Giá đến"
          placeholder="Không giới hạn"
        />
      </div>

      <TextField
        name="search"
        control={control}
        label="Từ khoá"
        placeholder="Lọc theo tên hoặc mô tả, VD: gaming"
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <SelectField
          name="sortBy"
          control={control}
          label="Sắp xếp theo"
          options={SORT_OPTIONS}
          allowClear={false}
        />
        <SelectField
          name="sortOrder"
          control={control}
          label="Thứ tự"
          options={SORT_ORDER_OPTIONS}
          allowClear={false}
        />
      </div>

      <div className="bg-subtle flex flex-wrap gap-x-6 gap-y-2 rounded-md px-3 py-2.5">
        <CheckboxField
          name="inStock"
          control={control}
          text="Chỉ hàng còn tồn"
        />
        <CheckboxField
          name="isFeatured"
          control={control}
          text="Chỉ sản phẩm nổi bật"
        />
      </div>
    </FormSection>
  );
}
