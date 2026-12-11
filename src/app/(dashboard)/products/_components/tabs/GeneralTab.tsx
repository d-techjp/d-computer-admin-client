"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { App, Button } from "antd";
import { useForm } from "react-hook-form";

import {
  CheckboxField,
  ImageUploadField,
  NumberField,
  SelectField,
  SwitchField,
  TextAreaField,
  TextField,
  type UploadedImage,
} from "@/components/form/fields";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { loadCatalogOptions } from "@/lib/api/catalog";
import type { ImageInput } from "@/lib/api/formData";
import { productImagesOf, updateProduct } from "@/lib/api/products";
import type { SelectOption } from "@/types/common";
import {
  PRODUCT_CONDITION_OPTIONS,
  type Product,
  type ProductCondition,
  type ProductSpec,
} from "@/types/product";

import { RestockLeadField } from "../shared/RestockLeadField";
import { SpecListField, toSpecifications } from "../shared/SpecListField";

interface GeneralFormValues {
  name: string;
  categoryId?: string;
  brandId?: string;
  shortDescription: string;
  isFeatured: boolean;
  warrantyMonths: number | null;
  condition: ProductCondition;
  isPriceOnRequest: boolean;
  restockLeadMinMonths: number | null;
  restockLeadMaxMonths: number | null;
  active: boolean;
  images: UploadedImage[];
  specs: ProductSpec[];
}

/** Sản phẩm đang hiện ngoài storefront (khớp `VISIBLE_STATUSES` của backend) */
function isListed(status: Product["status"]) {
  return status === "active" || status === "out_of_stock";
}

function toFormValues(product: Product): GeneralFormValues {
  return {
    name: product.name,
    categoryId: product.categoryId || undefined,
    brandId: product.brandId || undefined,
    shortDescription: product.shortDescription,
    isFeatured: product.isFeatured,
    warrantyMonths: product.warrantyMonths ?? null,
    condition: product.condition,
    isPriceOnRequest: product.isPriceOnRequest,
    restockLeadMinMonths: product.restockLeadMinMonths ?? null,
    restockLeadMaxMonths: product.restockLeadMaxMonths ?? null,
    // "Cho phép bán" = đang hiện ngoài trang bán. `out_of_stock` cũng là đang bán
    // (backend tự suy ra khi hết kho, storefront hiện kèm nhãn 在庫切れ) — coi nó là
    // "Chưa bán" thì admin tưởng sản phẩm đã ẩn trong khi khách vẫn thấy.
    active: isListed(product.status),
    images: productImagesOf(product).map((url, index) => ({
      id: `${product.id}-img-${index}`,
      name: `Ảnh ${index + 1}`,
      url,
      size: 0,
    })),
    specs: product.specs,
  };
}

function toImageInputs(images: UploadedImage[]): ImageInput[] {
  return images
    .map((image) => ({ url: image.url, file: image.file }))
    .filter((image) => image.url || image.file);
}

/**
 * Thông tin master — `PATCH /products/{id}`.
 *
 * Tab này **không đụng tới giá, SKU hay tồn kho**: những trường đó đã chuyển
 * xuống biến thể và nằm ở tab "Giá & kho".
 */
export function GeneralTab({
  product,
  onSaved,
  actionsSlot,
}: {
  product: Product;
  onSaved: (product: Product) => void;
  /** Chỗ đặt nút Khôi phục / Lưu ở header trang (xem `ProductWorkspace`) */
  actionsSlot?: HTMLElement | null;
}) {
  const { message } = App.useApp();
  const [submitting, setSubmitting] = useState(false);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [categoryOptions, setCategoryOptions] = useState<SelectOption[]>([]);
  const [brandOptions, setBrandOptions] = useState<SelectOption[]>([]);

  const { control, handleSubmit, reset, formState } = useForm<GeneralFormValues>({
    defaultValues: toFormValues(product),
  });

  useUnsavedChangesGuard(formState.isDirty && !submitting);

  useEffect(() => {
    loadCatalogOptions()
      .then(({ categoryOptions: categories, brandOptions: brands }) => {
        setCategoryOptions(categories);
        setBrandOptions(brands);
      })
      .catch(() => {
        setCategoryOptions([]);
        setBrandOptions([]);
      })
      .finally(() => setLoadingOptions(false));
  }, []);

  const onSubmit = handleSubmit(async (values) => {
    setSubmitting(true);
    try {
      const images = toImageInputs(values.images);
      const updated = await updateProduct(
        product.id,
        {
          name: values.name.trim(),
          shortDescription: values.shortDescription.trim(),
          specifications: toSpecifications(values.specs),
          // Chỉ gửi khi công tắc thật sự đổi. Gửi lại mỗi lần lưu thì sản phẩm
          // đang `out_of_stock` sẽ bị ghi đè thành active/draft — trước đây lưu
          // bất kỳ trường nào của sản phẩm hết hàng là nó bị ẩn khỏi trang bán.
          status:
            values.active === isListed(product.status)
              ? undefined
              : values.active
                ? "active"
                : "draft",
          isFeatured: values.isFeatured,
          warrantyMonths: values.warrantyMonths ?? "null",
          condition: values.condition,
          isPriceOnRequest: values.isPriceOnRequest,
          restockLeadMinMonths: values.restockLeadMinMonths ?? "null",
          restockLeadMaxMonths: values.restockLeadMaxMonths ?? "null",
          categoryId: values.categoryId,
          brandId: values.brandId,
        },
        images,
      );

      // Response PATCH chỉ trả master, không kèm variants/options — giữ lại
      // phần đã có để các tab khác không mất dữ liệu.
      const merged: Product = {
        ...updated,
        variants: updated.variants.length ? updated.variants : product.variants,
        options: updated.options.length ? updated.options : product.options,
      };

      onSaved(merged);
      reset(toFormValues(merged));
      message.success("Đã lưu thông tin sản phẩm");
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Không lưu được sản phẩm");
    } finally {
      setSubmitting(false);
    }
  });

  // Ảnh đang có trên server — `product` được thay mới sau mỗi lần lưu nên số
  // này tự đúng lại khi sản phẩm vừa được thêm ảnh lần đầu.
  const savedImageCount = productImagesOf(product).length;

  // Form dài hơn một màn hình nên nút Lưu được đẩy lên header trang, cạnh nút
  // "Xoá sản phẩm"; thuộc tính `form` giữ được `htmlType="submit"` dù nút nằm
  // ngoài thẻ <form> sau khi portal.
  const formId = `product-general-${product.id}`;
  const actions = (
    <>
      <Button
        onClick={() => reset(toFormValues(product))}
        disabled={submitting || !formState.isDirty}
      >
        Khôi phục
      </Button>
      <Button
        type="primary"
        htmlType="submit"
        form={formId}
        loading={submitting}
        disabled={!formState.isDirty}
      >
        Lưu thay đổi
      </Button>
    </>
  );

  return (
    <form id={formId} onSubmit={onSubmit} className="space-y-4">
      {actionsSlot && createPortal(actions, actionsSlot)}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <section className="bg-card border-line shadow-card space-y-4 rounded-lg border p-4">
            <h3 className="text-fg font-semibold">Thông tin chung</h3>

            <TextField
              name="name"
              control={control}
              label="Tên sản phẩm"
              required
              rules={{ required: "Vui lòng nhập tên sản phẩm" }}
              disabled={submitting}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SelectField
                name="categoryId"
                control={control}
                label="Danh mục"
                required
                disabled={loadingOptions || submitting}
                options={categoryOptions}
                rules={{ required: "Vui lòng chọn danh mục" }}
              />
              <SelectField
                name="brandId"
                control={control}
                label="Thương hiệu"
                required
                disabled={loadingOptions || submitting}
                options={brandOptions}
                rules={{ required: "Vui lòng chọn thương hiệu" }}
              />
              <SelectField
                name="condition"
                control={control}
                label="Tình trạng"
                helpText="Hàng cũ sẽ có badge 中古 ngoài trang bán."
                allowClear={false}
                showSearch={false}
                options={PRODUCT_CONDITION_OPTIONS}
                disabled={submitting}
              />
              <NumberField
                name="warrantyMonths"
                control={control}
                label="Bảo hành"
                suffix="tháng"
                max={120}
                placeholder="Chưa khai"
                helpText="Hiện ở màn chọn linh kiện Build PC. Để trống = chưa khai."
                disabled={submitting}
              />
              <CheckboxField
                name="isFeatured"
                control={control}
                label="Nổi bật"
                text="Hiển thị ở khu vực sản phẩm nổi bật"
                disabled={submitting}
              />
              <SwitchField
                name="active"
                control={control}
                label="Cho phép bán"
                checkedLabel="Đang bán"
                uncheckedLabel="Chưa bán"
                helpText={
                  product.status === "out_of_stock"
                    ? "Đang hết hàng: vẫn hiện ngoài trang với nhãn 在庫切れ. Tắt để ẩn hẳn."
                    : "Tắt thì sản phẩm không hiện ngoài trang bán hàng."
                }
                disabled={submitting}
              />
            </div>

            <TextAreaField
              name="shortDescription"
              control={control}
              label="Mô tả ngắn"
              maxLength={500}
              className="resizable-short-description"
              disabled={submitting}
            />
          </section>

          <section className="bg-card border-line shadow-card space-y-4 rounded-lg border p-4">
            <div>
              <h3 className="text-fg font-semibold">Giá thương lượng & thời gian có hàng</h3>
              <p className="text-muted mt-0.5 text-xs">
                Cách giá và tình trạng hàng hiện ngoài trang bán hàng.
              </p>
            </div>

            <CheckboxField
              name="isPriceOnRequest"
              control={control}
              label="取り寄せ品 (giá thương lượng)"
              text="Hiện nhãn 取り寄せ品 thay cho giá"
              helpText="Không công khai giá: khách liên hệ cửa hàng để thương lượng, không thêm giỏ / đặt online được. Vẫn bán được tại quầy theo giá ở tab Giá & kho. Không tick thì giá hiện bình thường, kể cả ¥0."
              disabled={submitting}
            />

            <RestockLeadField
              control={control}
              minName="restockLeadMinMonths"
              maxName="restockLeadMaxMonths"
              disabled={submitting}
            />
          </section>

          <section className="bg-card border-line shadow-card space-y-4 rounded-lg border p-4">
            <SpecListField control={control} name="specs" disabled={submitting} />
          </section>
        </div>

        <section className="bg-card border-line shadow-card h-fit space-y-4 rounded-lg border p-4">
          <h3 className="text-fg font-semibold">Ảnh sản phẩm</h3>
          <ImageUploadField
            name="images"
            control={control}
            maxCount={8}
            crop
            // Sàn suy từ ảnh đang có trên server, không suy từ danh sách đang
            // sửa: sản phẩm đã có ảnh thì backend không đưa về "không ảnh" được
            // nữa, còn sản phẩm chưa có ảnh thì ảnh vừa thêm phải gỡ ra được.
            minCount={savedImageCount ? 1 : 0}
            disabled={submitting}
            helpText={
              savedImageCount
                ? "Ảnh đầu tiên là ảnh đại diện, phải giữ lại ít nhất 1 ảnh. Biến thể có thể dùng ảnh riêng."
                : "Ảnh đầu tiên là ảnh đại diện. Biến thể có thể dùng ảnh riêng."
            }
          />
        </section>
      </div>

      {/* Chưa có chỗ ở header (tab chưa active / slot chưa mount) thì giữ nguyên
          hàng nút cuối form để không bao giờ mất đường lưu. */}
      {!actionsSlot && <div className="flex justify-end gap-2">{actions}</div>}
    </form>
  );
}

export default GeneralTab;
