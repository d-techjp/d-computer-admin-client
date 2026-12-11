"use client";

import { useEffect, useState } from "react";

import { getCategoryTree } from "@/lib/api/catalog";
import type { CategoryTreeNode } from "@/types/product";

/** Nạp cây danh mục (kèm số sản phẩm) một lần khi mount */
export function useCategoryTree() {
  const [categories, setCategories] = useState<CategoryTreeNode[]>([]);

  useEffect(() => {
    getCategoryTree()
      .then(setCategories)
      // Không tải được danh mục thì trang vẫn dùng được, chỉ mất bộ lọc này
      .catch(() => setCategories([]));
  }, []);

  return categories;
}
