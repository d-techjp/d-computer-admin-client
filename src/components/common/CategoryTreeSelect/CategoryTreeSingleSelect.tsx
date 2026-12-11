"use client";

import { useMemo, useState } from "react";
import { Input, TreeSelect } from "antd";
import { Search } from "lucide-react";

import { cn } from "@/lib/utils";

import { buildCategoryOptions } from "./categoryTree";
import { useCategoryTree } from "./useCategoryTree";

export interface CategoryTreeSingleSelectProps {
  value?: string;
  onChange: (categoryId: string) => void;
  placeholder?: string;
  className?: string;
}

/**
 * Bản chọn MỘT danh mục của `CategoryTreeSelect`: cùng cây danh mục kèm số sản phẩm
 * và ô tìm trong dropdown, nhưng không có ô tick / nút "Tất cả" — dùng cho màn cấu
 * hình theo từng danh mục (bộ lọc refinement), nơi chọn nhiều không có nghĩa.
 */
export function CategoryTreeSingleSelect({
  value,
  onChange,
  placeholder = "Chọn danh mục",
  className,
}: CategoryTreeSingleSelectProps) {
  const categories = useCategoryTree();
  const [searchValue, setSearchValue] = useState("");

  // Bỏ nút gốc ảo "Tất cả" của bản lọc nhiều: ở đây phải chọn đúng một danh mục thật
  const treeData = useMemo(
    () => buildCategoryOptions(categories)[0]?.children ?? [],
    [categories],
  );

  return (
    <TreeSelect<string>
      className={cn("w-full", className)}
      placeholder={placeholder}
      treeData={treeData}
      // Đợi có cây mới đưa id vào, tránh cảnh báo "Tree missing follow keys" của antd
      value={categories.length > 0 ? value : undefined}
      loading={categories.length === 0}
      onChange={onChange}
      treeDefaultExpandAll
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
          <div className="border-line mb-1 border-b p-2">
            <Input
              allowClear
              autoFocus
              placeholder="Tìm danh mục"
              prefix={<Search size={14} className="text-muted" />}
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
            />
          </div>
          {menu}
        </div>
      )}
    />
  );
}
