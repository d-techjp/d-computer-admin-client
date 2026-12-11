"use client";

import { useMemo, useState } from "react";
import { Input, Select, TreeSelect } from "antd";
import { Filter, Search } from "lucide-react";

import { cn, formatNumber } from "@/lib/utils";

import {
  ALL_KEY,
  buildCategoryOptions,
  flattenCategories,
  keepChecked,
  toCategoryIds,
} from "./categoryTree";
import { useCategoryTree } from "./useCategoryTree";

type ViewMode = "all" | "checked";

const VIEW_MODE_OPTIONS: { label: string; value: ViewMode }[] = [
  { label: "Tất cả", value: "all" },
  { label: "Đã chọn", value: "checked" },
];

const sameIds = (a: string[], b: string[]) =>
  a.length === b.length && a.every((id) => b.includes(id));

export interface CategoryTreeSelectProps {
  /**
   * Id danh mục đang lọc; mảng rỗng = không lọc. Bỏ trống prop này thì component tự
   * giữ trạng thái (chỉ cần nghe `onChange`).
   */
  value?: string[];
  /** Id danh mục cần lọc — danh mục cha được tick thì gồm cả mọi danh mục con */
  onChange: (categoryIds: string[]) => void;
  className?: string;
}

/**
 * Select box lọc nhiều danh mục dùng chung cho các trang danh sách, theo
 * `CategoryTreeSelectV2` của bo-tools: cây có ô tick kèm số sản phẩm, nút gốc
 * "Tất cả", ô tìm + bộ lọc "Đã chọn" ngay trong dropdown, ô chọn chỉ hiện một nhãn
 * tóm tắt thay vì một dãy tag. Mặc định tick "Tất cả" = không lọc.
 *
 * Chỉ dành cho BỘ LỌC. Form gán một danh mục cho sản phẩm/bài viết vẫn dùng Select đơn.
 */
export function CategoryTreeSelect({
  value,
  onChange,
  className,
}: CategoryTreeSelectProps) {
  const categories = useCategoryTree();
  const [checked, setChecked] = useState<string[]>(
    value?.length ? value : [ALL_KEY],
  );
  const [searchValue, setSearchValue] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("all");

  // Trang cha đổi `value` từ bên ngoài (nút "Đặt lại", đọc lại từ URL) thì tick theo.
  // Không suy thẳng `checked` từ `value`: "bỏ tick hết" và "Tất cả" đều cho mảng rỗng,
  // nên phải giữ state riêng mới bỏ tick "Tất cả" để chọn lẻ từng danh mục được.
  const [syncedValue, setSyncedValue] = useState(value);
  if (value !== syncedValue) {
    setSyncedValue(value);
    if (value && !sameIds(value, toCategoryIds(checked, categories))) {
      setChecked(value.length ? value : [ALL_KEY]);
    }
  }

  const options = useMemo(() => buildCategoryOptions(categories), [categories]);
  const totalCategories = useMemo(
    () => flattenCategories(categories).length,
    [categories],
  );
  const treeData =
    viewMode === "checked" ? keepChecked(options, checked) : options;

  const selectedCount = checked.includes(ALL_KEY)
    ? totalCategories
    : toCategoryIds(checked, categories).length;

  const handleChange = (next: string[]) => {
    setChecked(next);
    onChange(toCategoryIds(next, categories));
  };

  return (
    <TreeSelect<string[]>
      treeCheckable
      allowClear
      className={cn("w-full", className)}
      placeholder="Tất cả danh mục"
      treeData={treeData}
      // Cây chưa tải xong mà đã truyền id (form sửa, URL có sẵn bộ lọc) thì antd cảnh báo
      // "Tree missing follow keys" — đợi có cây mới đưa giá trị vào
      value={categories.length > 0 ? checked : []}
      loading={categories.length === 0}
      onChange={handleChange}
      showCheckedStrategy={TreeSelect.SHOW_PARENT}
      treeDefaultExpandedKeys={[ALL_KEY]}
      // Một nhãn tóm tắt duy nhất: chọn 15 danh mục không làm ô chọn phình thành 3 dòng tag
      maxTagCount={0}
      maxTagPlaceholder={() =>
        checked.includes(ALL_KEY)
          ? `Tất cả (${formatNumber(totalCategories)} danh mục)`
          : `Đã chọn ${formatNumber(selectedCount)}/${formatNumber(totalCategories)} danh mục`
      }
      // Tìm bằng ô riêng trong dropdown (bên dưới), không gõ vào ô chọn
      showSearch={false}
      searchValue={searchValue}
      autoClearSearchValue={false}
      treeNodeFilterProp="title"
      onOpenChange={(open) => {
        if (!open) setSearchValue("");
      }}
      popupMatchSelectWidth={false}
      styles={{ popup: { root: { minWidth: 320 } } }}
      popupRender={(menu) => (
        <div>
          <div className="border-line mb-1 flex items-center gap-2 border-b p-2">
            <Input
              allowClear
              autoFocus
              placeholder="Tìm danh mục"
              prefix={<Search size={14} className="text-muted" />}
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
            />
            <Select<ViewMode>
              value={viewMode}
              onChange={setViewMode}
              options={VIEW_MODE_OPTIONS}
              suffixIcon={<Filter size={14} />}
              style={{ width: 130 }}
            />
          </div>
          {menu}
        </div>
      )}
    />
  );
}
