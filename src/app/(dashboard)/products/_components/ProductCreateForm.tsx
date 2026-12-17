"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { App, Button, Input, InputNumber, Radio, Switch, Tooltip } from "antd";
import { GripVertical, Info, Plus, Trash2 } from "lucide-react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";

import {
  CheckboxField,
  CurrencyField,
  ImageUploadField,
  RichTextField,
  SelectField,
  SwitchField,
  TextAreaField,
  TextField,
  type UploadedImage,
} from "@/components/form/fields";
import { FormItemLayout } from "@/components/form/FormItemLayout";
import { PageHeader } from "@/components/common/PageHeader";
import routes from "@/config/routes";
import { useUnsavedChangesGuard } from "@/hooks/useUnsavedChangesGuard";
import { loadCatalogOptions } from "@/lib/api/catalog";
import type { ImageInput } from "@/lib/api/formData";
import { createProduct, updateProductDescription } from "@/lib/api/products";
import { uploadImage } from "@/lib/api/uploads";
import type { SkuSuggestion } from "@/lib/api/skus";
import { setBundleItems, type VariantPayload } from "@/lib/api/variants";
import { SKU_FORMAT_MESSAGE, SKU_PATTERN } from "@/lib/sku";
import { cn, currencyInputFormatter, currencyInputParser, formatCurrency } from "@/lib/utils";
import type { SelectOption } from "@/types/common";
import {
  DEFAULT_SPEC_LABELS,
  PRODUCT_CONDITION_OPTIONS,
  PRODUCT_TYPE_LABEL,
  defaultVariantOf,
  type ProductCondition,
  type ProductSpec,
  type ProductType,
} from "@/types/product";
import {
  BUNDLE_INVENTORY_POLICY_HINT,
  BUNDLE_INVENTORY_POLICY_LABEL,
  type BundleInventoryPolicy,
} from "@/types/variant";

import { RestockLeadField } from "./shared/RestockLeadField";
import { SpecListField, toSpecifications } from "./shared/SpecListField";
import { VariantPickerModal, type PickedVariant } from "./bundle/VariantPickerModal";
import { BarcodeInput } from "./shared/BarcodeInput";
import { SkuStatus } from "./sku/SkuStatus";
import { useSkuSuggestion } from "./sku/useSkuSuggestion";

interface VariantRow {
  name: string;
  sku: string;
  barcode: string;
  price?: number;
  compareAtPrice?: number;
  costPrice?: number;
  stock?: number;
  lowStockThreshold?: number;
  /** Ảnh riêng của phiên bản này — bỏ trống thì dùng ảnh sản phẩm */
  images: UploadedImage[];
}

interface BundleComponentDraft extends PickedVariant {
  quantity: number;
  isOptional: boolean;
}

interface ProductCreateFormValues {
  name: string;
  categoryId?: string;
  brandId?: string;
  shortDescription: string;
  description: string;
  isFeatured: boolean;
  /** 取り寄せ品: storefront hiện nhãn thay cho giá — giá được để trống (= 0) */
  condition: ProductCondition;
  isPriceOnRequest: boolean;
  restockLeadMinMonths: number | null;
  restockLeadMaxMonths: number | null;
  active: boolean;
  images: UploadedImage[];
  specs: ProductSpec[];
  /** Bật lên mới lộ bảng phiên bản — mặc định admin không gặp chữ "biến thể" */
  multiVariant: boolean;
  defaultVariantIndex: number;
  variants: VariantRow[];
  bundleInventoryPolicy: BundleInventoryPolicy;
}

const EMPTY_VARIANT: VariantRow = {
  name: "",
  sku: "",
  barcode: "",
  price: undefined,
  compareAtPrice: undefined,
  costPrice: undefined,
  stock: 0,
  lowStockThreshold: 5,
  images: [],
};

const BUNDLE_POLICIES: BundleInventoryPolicy[] = ["derived_from_components", "own_stock"];

// Kéo | Tên phiên bản | SKU + mã vạch | Giá | Giá so sánh | Giá vốn | Tồn | Ngưỡng | Mặc định | Xoá
const VARIANT_GRID =
  "grid grid-cols-[28px_minmax(140px,1.4fr)_minmax(190px,1.2fr)_repeat(3,minmax(110px,1fr))_repeat(2,minmax(90px,0.8fr))_64px_40px] items-start gap-2";

/** Ô giá đã có số — 0 là giá hợp lệ, chỉ trống mới thiếu */
function isPriceEntered(value: unknown) {
  return typeof value === "number" && !Number.isNaN(value);
}

/** Vị trí `index` sau khi phần tử ở `from` được dời sang `to` (kiểu `Array.splice` 2 lần) */
function remapIndexAfterMove(index: number, from: number, to: number) {
  if (index === from) return to;
  if (from < to && index > from && index <= to) return index - 1;
  if (from > to && index >= to && index < from) return index + 1;
  return index;
}

function defaultValues(productType: ProductType): ProductCreateFormValues {
  return {
    name: "",
    shortDescription: "",
    description: "",
    isFeatured: false,
    condition: "new",
    isPriceOnRequest: false,
    restockLeadMinMonths: null,
    restockLeadMaxMonths: null,
    active: true,
    images: [],
    specs: DEFAULT_SPEC_LABELS.map((name, position) => ({ name, value: "", position })),
    multiVariant: false,
    defaultVariantIndex: 0,
    variants: [{ ...EMPTY_VARIANT }],
    bundleInventoryPolicy: "derived_from_components",
    // Dịch vụ không quản kho nên bỏ luôn hai ô tồn ra khỏi payload
    ...(productType === "service" ? { specs: [] as ProductSpec[] } : {}),
  };
}

function toImageInputs(images: UploadedImage[]): ImageInput[] {
  return images
    .map((image) => ({ url: image.url, file: image.file }))
    .filter((image) => image.url || image.file);
}

/**
 * Màn tạo sản phẩm.
 *
 * Cố tình **không dùng chung component với màn sửa**: lúc tạo chưa có id nên
 * mọi thứ phải đi trong đúng một `POST /products` kèm `variants` (backend
 * không có API tạo sản phẩm rỗng). Thành phần combo được lưu ngay sau POST,
 * khi biến thể combo đã có id; lúc sửa thì master / biến thể / option / combo
 * là bốn API riêng với permission riêng.
 *
 * Ngoại lệ duy nhất là mô tả chi tiết: `CreateProductDto` không có trường
 * `description`, nên nội dung rich text phải lưu bằng một request thứ hai sau
 * khi sản phẩm đã tồn tại.
 */
export function ProductCreateForm({ productType }: { productType: ProductType }) {
  const router = useRouter();
  const { message, modal } = App.useApp();
  const [submitting, setSubmitting] = useState(false);
  const [loadingOptions, setLoadingOptions] = useState(true);
  const [categoryOptions, setCategoryOptions] = useState<SelectOption[]>([]);
  const [brandOptions, setBrandOptions] = useState<SelectOption[]>([]);
  const [descriptionOpen, setDescriptionOpen] = useState(false);
  const [bundleComponents, setBundleComponents] = useState<BundleComponentDraft[]>([]);
  const [bundlePickerOpen, setBundlePickerOpen] = useState(false);

  const { control, handleSubmit, setValue, formState } = useForm<ProductCreateFormValues>({
    defaultValues: defaultValues(productType),
  });

  useUnsavedChangesGuard(formState.isDirty && !submitting);

  const { fields, append, remove, move } = useFieldArray({ control, name: "variants" });
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  const [multiVariant, defaultVariantIndex, bundlePolicy, onRequest] = useWatch({
    control,
    name: ["multiVariant", "defaultVariantIndex", "bundleInventoryPolicy", "isPriceOnRequest"],
  });

  const isService = productType === "service";
  const isBundle = productType === "bundle";
  const isStandard = productType === "standard";
  // Chỉ hàng hoá thường mới có nhiều phiên bản; combo và dịch vụ luôn 1 SKU
  const showVariantTable = isStandard && multiVariant;
  /** Dịch vụ không quản kho; combo derived lấy tồn từ thành phần nên cũng không nhập tay */
  const showStockFields = !isService && !(isBundle && bundlePolicy === "derived_from_components");

  // SKU chuẩn {DANH MỤC}-{HÃNG}-{SỐ}: tự điền khi chọn danh mục/hãng, dòng đã gõ tay giữ nguyên
  const [categoryId, brandId, variantRows] = useWatch({
    control,
    name: ["categoryId", "brandId", "variants"],
  });
  const fillSku = useCallback(
    (index: number, sku: string) => setValue(`variants.${index}.sku`, sku, { shouldDirty: true }),
    [setValue],
  );
  const { suggestion: skuSuggestion, applySuggestion } = useSkuSuggestion({
    categoryId,
    brandId,
    multiVariant: showVariantTable,
    rows: variantRows,
    onFill: fillSku,
  });

  const addBundleComponent = (picked: PickedVariant) => {
    setBundleComponents((current) => {
      const existingIndex = current.findIndex(
        (item) => item.variant.id === picked.variant.id,
      );
      if (existingIndex >= 0) {
        return current.map((item, index) =>
          index === existingIndex ? { ...item, quantity: item.quantity + 1 } : item,
        );
      }
      return [...current, { ...picked, quantity: 1, isOptional: false }];
    });
  };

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

  const handleCancel = () => {
    modal.confirm({
      title: "Huỷ tạo sản phẩm?",
      content: "Các thông tin bạn đã nhập sẽ không được lưu.",
      okText: "Huỷ tạo",
      cancelText: "Tiếp tục tạo",
      okButtonProps: { danger: true },
      onOk: () => router.push(routes.products.index),
    });
  };

  const onSubmit = handleSubmit(async (values) => {
    if (isBundle && bundleComponents.length === 0) {
      message.error("Vui lòng thêm ít nhất một thành phần cho combo");
      return;
    }

    // Tắt chế độ nhiều phiên bản thì giữ lại đúng phiên bản đang được đánh dấu
    // mặc định — không phải dòng đầu tiên, vì người dùng có thể đã khai N dòng
    // rồi mới đổi ý.
    const rows = showVariantTable
      ? values.variants
      : [values.variants[values.defaultVariantIndex] ?? values.variants[0]];
    const defaultIndex = showVariantTable
      ? Math.min(values.defaultVariantIndex, rows.length - 1)
      : 0;

    setSubmitting(true);
    try {
      // `POST /products` nhét `variants` vào 1 field JSON của multipart nên
      // không nhận file trực tiếp — ảnh mới chọn phải upload lấy URL trước.
      const variantImageUrls = await Promise.all(
        rows.map((row) =>
          Promise.all(
            row.images.map((image) => (image.file ? uploadImage(image.file, "products") : image.url)),
          ),
        ),
      );

      const variants: VariantPayload[] = rows.map((row, index) => {
        const [thumbnail, ...images] = variantImageUrls[index];
        return {
          name: row.name.trim() || undefined,
          sku: row.sku.trim(),
          barcode: isService ? undefined : row.barcode.trim() || undefined,
          // 取り寄せ品 được để trống giá — gửi 0 (backend nhận giá 0)
          price: row.price ?? 0,
          compareAtPrice: row.compareAtPrice,
          costPrice: row.costPrice,
          stock: showStockFields ? (row.stock ?? 0) : undefined,
          lowStockThreshold: showStockFields ? row.lowStockThreshold : undefined,
          isDefault: index === defaultIndex,
          trackInventory: isService ? false : undefined,
          bundleInventoryPolicy: isBundle ? values.bundleInventoryPolicy : undefined,
          position: index,
          thumbnail,
          images: images.length ? images : undefined,
        };
      });

      const product = await createProduct(
        {
          name: values.name.trim(),
          productType,
          shortDescription: values.shortDescription.trim() || undefined,
          specifications: toSpecifications(values.specs),
          status: values.active ? "active" : "draft",
          isFeatured: values.isFeatured,
          condition: values.condition,
          isPriceOnRequest: values.isPriceOnRequest,
          restockLeadMinMonths: values.restockLeadMinMonths ?? undefined,
          restockLeadMaxMonths: values.restockLeadMaxMonths ?? undefined,
          categoryId: values.categoryId,
          brandId: values.brandId,
        },
        variants,
        toImageInputs(values.images),
      );

      let bundleComponentsSaved = true;
      if (isBundle) {
        const bundleVariant = defaultVariantOf(product);
        if (!bundleVariant) {
          bundleComponentsSaved = false;
        } else {
          try {
            await setBundleItems(
              bundleVariant.id,
              bundleComponents.map((item, position) => ({
                componentVariantId: item.variant.id,
                quantity: item.quantity,
                position,
                isOptional: item.isOptional,
              })),
            );
          } catch {
            bundleComponentsSaved = false;
          }
        }
      }

      // Mô tả chi tiết phải lưu sau vì CreateProductDto không nhận `description`.
      // Lỗi ở bước này không làm hỏng sản phẩm đã tạo — chỉ cảnh báo rồi đưa
      // người dùng sang tab mô tả để lưu lại.
      let descriptionSaved = true;
      if (values.description.trim()) {
        try {
          await updateProductDescription(product.id, values.description);
        } catch {
          descriptionSaved = false;
        }
      }

      message.success(`Đã tạo ${PRODUCT_TYPE_LABEL[productType].toLowerCase()} "${product.name}"`);
      if (!descriptionSaved) {
        message.warning("Sản phẩm đã tạo nhưng chưa lưu được mô tả chi tiết, vui lòng lưu lại.");
      }
      if (!bundleComponentsSaved) {
        message.warning("Combo đã tạo nhưng chưa lưu được thành phần, vui lòng lưu lại ở tab Thành phần combo.");
      }

      // Combo chưa có thành phần là combo vô nghĩa nên đẩy thẳng sang tab đó
      const tab = !descriptionSaved ? "description" : isBundle ? "bundle" : "variants";
      router.push(`${routes.products.detail(product.id)}?tab=${tab}`);
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Không tạo được sản phẩm");
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <form onSubmit={onSubmit}>
      <PageHeader
        title={`Thêm ${PRODUCT_TYPE_LABEL[productType].toLowerCase()}`}
        description="Điền thông tin để thêm sản phẩm vào danh mục"
        breadcrumb={[
          { label: "Quản lý sản phẩm", href: routes.products.index },
          { label: "Thêm mới" },
        ]}
        extra={
          <>
            <Button onClick={handleCancel} disabled={submitting}>
              Huỷ
            </Button>
            <Button type="primary" htmlType="submit" loading={submitting}>
              Tạo sản phẩm
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(360px,440px)]">
        <div>
          <section className="bg-card border-line shadow-card flex h-full flex-col gap-4 rounded-lg border p-4">
            <h3 className="text-fg font-semibold">Thông tin chung</h3>

            <TextField
              name="name"
              control={control}
              label="Tên sản phẩm"
              required
              placeholder="VD: ASUS ROG Strix G16"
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
              <SwitchField
                name="active"
                control={control}
                label="Cho phép bán"
                checkedLabel="Đang bán"
                uncheckedLabel="Chưa bán"
                disabled={submitting}
              />
              <CheckboxField
                name="isFeatured"
                control={control}
                label="Nổi bật"
                text="Hiển thị ở khu vực sản phẩm nổi bật"
                disabled={submitting}
              />
              <CheckboxField
                name="isPriceOnRequest"
                control={control}
                label="取り寄せ品 (giá thương lượng)"
                text="Hiện nhãn 取り寄せ品 thay cho giá"
                helpText="Không công khai giá: khách liên hệ cửa hàng để thương lượng, không đặt online được. Khi tick, giá có thể để trống (= ¥0)."
                disabled={submitting}
              />
            </div>

            <RestockLeadField
              control={control}
              minName="restockLeadMinMonths"
              maxName="restockLeadMaxMonths"
              disabled={submitting}
            />

            <TextAreaField
              name="shortDescription"
              control={control}
              label="Mô tả ngắn"
              placeholder="Mô tả ngắn về sản phẩm, chính sách bảo hành..."
              maxLength={500}
              disabled={submitting}
              className="resizable-short-description flex min-h-0 flex-1 flex-col [&_.ant-input-textarea]:min-h-0 [&_.ant-input-textarea]:flex-1 [&_.ant-input]:min-h-full!"
            />
          </section>

        </div>

        <section className="bg-card border-line shadow-card space-y-5 rounded-lg border p-4">
          <h3 className="text-fg font-semibold">
            {isBundle ? "Combo & giá bán" : isService ? "Giá dịch vụ" : "Giá & tồn kho"}
          </h3>

          {isBundle && (
            <FormItemLayout label="Chính sách tồn kho" required>
              <Controller
                control={control}
                name="bundleInventoryPolicy"
                render={({ field }) => (
                  <Radio.Group {...field} disabled={submitting} className="w-full">
                    <div className="space-y-2">
                      {BUNDLE_POLICIES.map((policy) => (
                        <label
                          key={policy}
                          className={cn(
                            "flex cursor-pointer gap-2 rounded-md border p-3 transition",
                            field.value === policy ? "border-brand bg-brand/5" : "border-line",
                          )}
                        >
                          <Radio value={policy} />
                          <span className="min-w-0">
                            <span className="text-fg block text-sm font-medium">
                              {BUNDLE_INVENTORY_POLICY_LABEL[policy]}
                            </span>
                            <span className="text-muted block text-xs">
                              {BUNDLE_INVENTORY_POLICY_HINT[policy]}
                            </span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </Radio.Group>
                )}
              />
            </FormItemLayout>
          )}

          {isStandard && (
            <div className="border-line rounded-md border p-3">
              <SwitchField
                name="multiVariant"
                control={control}
                label="Sản phẩm có nhiều phiên bản"
                helpText="Bật khi sản phẩm bán theo nhiều cấu hình (RAM, dung lượng, màu...)."
                checkedLabel="Có"
                uncheckedLabel="Không"
                disabled={submitting}
              />
            </div>
          )}

          {showVariantTable ? (
            <p className="text-muted text-sm">
              Nhập giá và tồn kho cho từng phiên bản ở bảng bên dưới.
            </p>
          ) : (
            <SingleVariantFields
              control={control}
              skuSuggestion={skuSuggestion}
              onApplySkuSuggestion={applySuggestion}
              disabled={submitting}
              isService={isService}
              showStock={showStockFields}
              isBundle={isBundle}
              priceOptional={onRequest}
            />
          )}

          {isStandard && !multiVariant && (
            <p className="text-muted flex gap-2 text-xs">
              <Info size={14} className="mt-0.5 shrink-0" />
              Cần hàng chục tổ hợp (RAM × ổ cứng × màu)? Tạo sản phẩm trước, rồi khai trục
              biến thể ở tab &ldquo;Biến thể&rdquo; để sinh tự động.
            </p>
          )}
        </section>
      </div>

      <div className="mt-4 space-y-4">
        <section className="bg-card border-line shadow-card space-y-4 rounded-lg border p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-fg font-semibold">Mô tả chi tiết</h3>
              {!descriptionOpen && (
                <p className="text-muted mt-1 text-sm">
                  Có thể bổ sung sau; nội dung này hiển thị ở trang chi tiết trên cửa hàng.
                </p>
              )}
            </div>
            {!descriptionOpen && (
              <Button size="small" icon={<Plus size={14} />} onClick={() => setDescriptionOpen(true)}>
                Thêm mô tả chi tiết
              </Button>
            )}
          </div>

          {descriptionOpen && (
            <>
              <RichTextField
                name="description"
                control={control}
                minHeight={320}
                disabled={submitting}
                placeholder="Soạn mô tả chi tiết, thông số nổi bật, chính sách bảo hành..."
              />
              <p className="text-muted text-xs">Mô tả chi tiết được lưu ngay sau khi sản phẩm được tạo.</p>
            </>
          )}
        </section>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(340px,0.8fr)_minmax(0,1.2fr)]">
          <section className="bg-card border-line shadow-card space-y-4 rounded-lg border p-4">
            <h3 className="text-fg font-semibold">Ảnh sản phẩm</h3>
            <ImageUploadField
              name="images"
              control={control}
              maxCount={8}
              crop
              disabled={submitting}
              helpText="Ảnh đầu tiên là ảnh đại diện."
              rules={{
                validate: (value) =>
                  (Array.isArray(value) && value.length > 0) ||
                  "Vui lòng chọn ít nhất một ảnh sản phẩm",
              }}
            />
          </section>

          <section className="bg-card border-line shadow-card space-y-4 rounded-lg border p-4">
            <SpecListField control={control} name="specs" disabled={submitting} />
          </section>
        </div>
      </div>

      {isBundle && (
        <BundleComponentsField
          items={bundleComponents}
          disabled={submitting}
          onAdd={() => setBundlePickerOpen(true)}
          onChange={setBundleComponents}
        />
      )}

      {showVariantTable && (
        <section className="bg-card border-line shadow-card mt-4 space-y-3 rounded-lg border p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-fg font-semibold">Các phiên bản</h3>
            <div className="flex items-center gap-3">
              {skuSuggestion && (
                <Tooltip title={`Ghi đè mọi SKU bằng ${skuSuggestion.prefix}… + tên phiên bản`}>
                  <Button size="small" disabled={submitting} onClick={applySuggestion}>
                    Điền SKU theo chuẩn
                  </Button>
                </Tooltip>
              )}
              <span className="text-muted text-sm">{fields.length} phiên bản</span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-260 space-y-2">
              <div className={cn(VARIANT_GRID, "text-muted text-xs font-medium")}>
                <span />
                <span>Tên phiên bản</span>
                <span>
                  Mã SKU <span className="text-danger">*</span> / Mã vạch (JAN)
                </span>
                <span>
                  Giá bán <span className="text-danger">*</span>
                </span>
                <span>Giá so sánh</span>
                <span>Giá vốn</span>
                <span>Tồn kho</span>
                <span>Ngưỡng</span>
                <span className="text-center">Mặc định</span>
                <span />
              </div>

              {fields.map((row, index) => (
                <div
                  key={row.id}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={(event) => {
                    event.preventDefault();
                    if (dragIndex !== null && dragIndex !== index) {
                      move(dragIndex, index);
                      setValue(
                        "defaultVariantIndex",
                        remapIndexAfterMove(defaultVariantIndex, dragIndex, index),
                      );
                    }
                    setDragIndex(null);
                  }}
                  className={cn(
                    "border-line space-y-2 rounded-md border p-2 transition-opacity",
                    dragIndex === index && "opacity-40",
                  )}
                >
                  <div className={VARIANT_GRID}>
                    <div
                      draggable={!submitting}
                      onDragStart={() => setDragIndex(index)}
                      onDragEnd={() => setDragIndex(null)}
                      className={cn(
                        "text-muted flex h-8 items-center justify-center",
                        !submitting && "cursor-grab active:cursor-grabbing",
                      )}
                      aria-label={`Kéo để đổi vị trí phiên bản ${index + 1}`}
                    >
                      <GripVertical size={16} />
                    </div>
                    <Controller
                      control={control}
                      name={`variants.${index}.name`}
                      render={({ field }) => (
                        <Input {...field} disabled={submitting} placeholder="VD: 16GB / 512GB" />
                      )}
                    />
                    <div className="flex min-w-0 flex-col gap-1">
                      <Controller
                        control={control}
                        name={`variants.${index}.sku`}
                        rules={{ required: true, pattern: SKU_PATTERN }}
                        render={({ field, fieldState }) => (
                          <div className="flex items-center gap-1">
                            <Input
                              {...field}
                              disabled={submitting}
                              status={fieldState.error ? "error" : undefined}
                              placeholder="Chọn danh mục để gợi ý"
                            />
                            <SkuStatus sku={field.value} prefix={skuSuggestion?.prefix} compact />
                          </div>
                        )}
                      />
                      <Controller
                        control={control}
                        name={`variants.${index}.barcode`}
                        render={({ field }) => (
                          <BarcodeInput
                            {...field}
                            disabled={submitting}
                            placeholder="Mã vạch (JAN)"
                            aria-label={`Mã vạch phiên bản ${index + 1}`}
                          />
                        )}
                      />
                    </div>
                    <Controller
                      control={control}
                      name={`variants.${index}.price`}
                      rules={{ validate: (value) => onRequest || isPriceEntered(value) }}
                      render={({ field, fieldState }) => (
                        <InputNumber
                          {...field}
                          disabled={submitting}
                          status={fieldState.error ? "error" : undefined}
                          min={0}
                          step={1000}
                          formatter={currencyInputFormatter}
                          parser={currencyInputParser}
                          className="w-full"
                        />
                      )}
                    />
                    <Controller
                      control={control}
                      name={`variants.${index}.compareAtPrice`}
                      render={({ field }) => (
                        <InputNumber
                          {...field}
                          disabled={submitting}
                          min={0}
                          step={1000}
                          formatter={currencyInputFormatter}
                          parser={currencyInputParser}
                          className="w-full"
                        />
                      )}
                    />
                    <Controller
                      control={control}
                      name={`variants.${index}.costPrice`}
                      render={({ field }) => (
                        <InputNumber
                          {...field}
                          disabled={submitting}
                          min={0}
                          step={1000}
                          formatter={currencyInputFormatter}
                          parser={currencyInputParser}
                          className="w-full"
                        />
                      )}
                    />
                    <Controller
                      control={control}
                      name={`variants.${index}.stock`}
                      render={({ field }) => (
                        <InputNumber {...field} disabled={submitting} min={0} className="w-full" />
                      )}
                    />
                    <Controller
                      control={control}
                      name={`variants.${index}.lowStockThreshold`}
                      render={({ field }) => (
                        <InputNumber {...field} disabled={submitting} min={0} className="w-full" />
                      )}
                    />
                    <div className="flex h-8 items-center justify-center">
                      <Controller
                        control={control}
                        name="defaultVariantIndex"
                        render={({ field }) => (
                          <Radio
                            checked={field.value === index}
                            onChange={() => field.onChange(index)}
                            disabled={submitting}
                            aria-label={`Đặt phiên bản ${index + 1} làm mặc định`}
                          />
                        )}
                      />
                    </div>
                    <Tooltip title={fields.length === 1 ? "Phải có ít nhất một phiên bản" : "Xoá"}>
                      <Button
                        type="text"
                        danger
                        disabled={submitting || fields.length === 1}
                        icon={<Trash2 size={16} />}
                        onClick={() => {
                          remove(index);
                          // Xoá đúng dòng đang là mặc định thì đẩy về dòng đầu
                          if (defaultVariantIndex >= index && defaultVariantIndex > 0) {
                            setValue("defaultVariantIndex", defaultVariantIndex - 1);
                          }
                        }}
                        aria-label={`Xoá phiên bản ${index + 1}`}
                      />
                    </Tooltip>
                  </div>

                  <ImageUploadField
                    name={`variants.${index}.images`}
                    control={control}
                    maxCount={4}
                    crop
                    disabled={submitting}
                    helpText="Ảnh riêng cho phiên bản này — bỏ trống thì dùng ảnh sản phẩm."
                  />
                </div>
              ))}
            </div>
          </div>

          <Button
            type="dashed"
            block
            disabled={submitting}
            icon={<Plus size={16} />}
            onClick={() => append({ ...EMPTY_VARIANT })}
          >
            Thêm phiên bản
          </Button>

          {formState.isSubmitted && (
            <p className="text-muted text-xs">
              Mỗi phiên bản phải có mã SKU riêng và giá bán.
            </p>
          )}
        </section>
      )}

      {isBundle && (
        <VariantPickerModal
          open={bundlePickerOpen}
          excludeVariantIds={bundleComponents.map((item) => item.variant.id)}
          onClose={() => setBundlePickerOpen(false)}
          onPick={addBundleComponent}
        />
      )}
    </form>
  );
}

function BundleComponentsField({
  items,
  disabled,
  onAdd,
  onChange,
}: {
  items: BundleComponentDraft[];
  disabled: boolean;
  onAdd: () => void;
  onChange: (items: BundleComponentDraft[]) => void;
}) {
  const updateItem = (index: number, patch: Partial<BundleComponentDraft>) => {
    onChange(items.map((item, position) => (position === index ? { ...item, ...patch } : item)));
  };

  return (
    <section className="bg-card border-line shadow-card mt-4 space-y-4 rounded-lg border p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-fg font-semibold">Thành phần combo</h3>
          <p className="text-muted text-sm">Chọn hàng hoá và phiên bản sẽ bán cùng trong combo.</p>
        </div>
        <Button icon={<Plus size={16} />} disabled={disabled} onClick={onAdd}>
          Thêm thành phần
        </Button>
      </div>

      {items.length === 0 ? (
        <div className="border-line rounded-md border border-dashed px-4 py-6 text-center">
          <p className="text-fg text-sm font-medium">Chưa có thành phần</p>
          <p className="text-muted mt-1 text-sm">Combo cần ít nhất một hàng hoá hoặc phiên bản.</p>
        </div>
      ) : (
        <div className="divide-line overflow-hidden rounded-md border border-line divide-y">
          {items.map((item, index) => (
            <div key={item.variant.id} className="flex flex-wrap items-center gap-3 px-3 py-3">
              <div className="min-w-48 flex-1">
                <p className="text-fg truncate text-sm font-medium">{item.productName}</p>
                <p className="text-muted truncate text-xs">
                  {item.variant.sku}
                  {item.variant.name ? ` · ${item.variant.name}` : ""}
                </p>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <span className="text-muted">SL</span>
                <InputNumber
                  value={item.quantity}
                  min={1}
                  disabled={disabled}
                  style={{ width: 80 }}
                  onChange={(quantity) => updateItem(index, { quantity: quantity ?? 1 })}
                />
              </label>
              <label className="flex items-center gap-2 text-sm">
                <span className="text-muted">Quà tặng</span>
                <Switch
                  size="small"
                  checked={item.isOptional}
                  disabled={disabled}
                  onChange={(isOptional) => updateItem(index, { isOptional })}
                />
              </label>
              <Tooltip title="Gỡ khỏi combo">
                <Button
                  type="text"
                  danger
                  disabled={disabled}
                  icon={<Trash2 size={16} />}
                  onClick={() => onChange(items.filter((_, position) => position !== index))}
                  aria-label={`Gỡ ${item.variant.sku} khỏi combo`}
                />
              </Tooltip>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

/** Khối giá/kho cho sản phẩm một phiên bản — ghi thẳng vào `variants[0]` */
function SingleVariantFields({
  control,
  skuSuggestion,
  onApplySkuSuggestion,
  disabled,
  isService,
  showStock,
  isBundle,
  priceOptional,
}: {
  control: ReturnType<typeof useForm<ProductCreateFormValues>>["control"];
  skuSuggestion?: SkuSuggestion;
  onApplySkuSuggestion: () => void;
  disabled?: boolean;
  isService: boolean;
  showStock: boolean;
  isBundle: boolean;
  /** 取り寄せ品: giá không bắt buộc, để trống = ¥0 */
  priceOptional: boolean;
}) {
  const [price, compareAtPrice, costPrice, sku] = useWatch({
    control,
    name: ["variants.0.price", "variants.0.compareAtPrice", "variants.0.costPrice", "variants.0.sku"],
  });

  const discountPercent =
    price && compareAtPrice && compareAtPrice > price
      ? Math.round((1 - price / compareAtPrice) * 100)
      : undefined;

  const marginPercent =
    price && price > 0 && costPrice !== undefined
      ? Math.round(((price - costPrice) / price) * 100)
      : undefined;

  return (
    <>
      <TextField
        name="variants.0.sku"
        control={control}
        label="Mã SKU"
        required
        placeholder={isBundle ? "VD: COMBO-DELL-MX" : "Chọn danh mục để gợi ý"}
        rules={{
          required: "Vui lòng nhập mã SKU",
          pattern: { value: SKU_PATTERN, message: SKU_FORMAT_MESSAGE },
        }}
        disabled={disabled}
      />
      <div className="-mt-2 flex flex-wrap items-center justify-between gap-2">
        <SkuStatus sku={sku} prefix={skuSuggestion?.prefix} />
        {skuSuggestion && sku?.trim().toUpperCase() !== skuSuggestion.sku && (
          <Button type="link" size="small" className="px-0" disabled={disabled} onClick={onApplySkuSuggestion}>
            Dùng SKU gợi ý {skuSuggestion.sku}
          </Button>
        )}
      </div>

      {!isService && (
        <Controller
          control={control}
          name="variants.0.barcode"
          render={({ field }) => (
            <FormItemLayout
              label="Mã vạch (JAN)"
              htmlFor="variants.0.barcode"
              helpText="Mã in trên hộp của hãng. Không có thì để trống."
            >
              <BarcodeInput {...field} id="variants.0.barcode" disabled={disabled} />
            </FormItemLayout>
          )}
        />
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CurrencyField
          name="variants.0.price"
          control={control}
          label="Giá bán"
          required={!priceOptional}
          step={1000}
          placeholder={priceOptional ? "Để trống = ¥0" : "0"}
          helpText={priceOptional ? "取り寄せ品: khách không thấy giá, nhập để bán tại quầy" : undefined}
          rules={{
            validate: (value) => priceOptional || isPriceEntered(value) || "Vui lòng nhập giá bán",
          }}
          disabled={disabled}
        />
        <CurrencyField
          name="variants.0.compareAtPrice"
          control={control}
          label="Giá so sánh"
          step={1000}
          helpText="Hiện gạch ngang cạnh giá bán"
          disabled={disabled}
        />
      </div>

      {discountPercent !== undefined && discountPercent > 0 && (
        <div className="bg-danger/8 border-danger/20 flex items-center justify-between rounded-md border px-3 py-2">
          <span className="text-muted text-sm line-through">
            {formatCurrency(compareAtPrice ?? 0)}
          </span>
          <span className="text-danger text-sm font-semibold">-{discountPercent}%</span>
          <span className="text-fg text-base font-bold">{formatCurrency(price ?? 0)}</span>
        </div>
      )}

      <CurrencyField
        name="variants.0.costPrice"
        control={control}
        label="Giá vốn"
        step={1000}
        helpText={
          marginPercent !== undefined
            ? `Biên lợi nhuận ước tính ${marginPercent}%`
            : "Dùng để tính biên lợi nhuận, không hiển thị cho khách"
        }
        disabled={disabled}
      />

      {showStock ? (
        <div className="border-line grid grid-cols-1 gap-4 border-t pt-4 sm:grid-cols-2">
          <TextField
            name="variants.0.stock"
            control={control}
            label="Số lượng tồn"
            type="number"
            min={0}
            disabled={disabled}
          />
          <TextField
            name="variants.0.lowStockThreshold"
            control={control}
            label="Ngưỡng cảnh báo"
            type="number"
            min={0}
            helpText="Cảnh báo khi tồn kho chạm mức này"
            disabled={disabled}
          />
        </div>
      ) : (
        <p className="text-muted border-line border-t pt-4 text-xs">
          {isBundle
            ? "Tồn kho combo được suy ra từ tồn kho các thành phần, không nhập tay."
            : "Dịch vụ không quản lý tồn kho — luôn bán được kể cả khi tồn bằng 0."}
        </p>
      )}
    </>
  );
}

export default ProductCreateForm;
