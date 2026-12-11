import { formatNumber } from "@/lib/utils";
import type { CategoryTreeNode } from "@/types/product";

/** Nút gốc ảo gom mọi danh mục — tick nó = không lọc */
export const ALL_KEY = "all";

export interface CategoryOptionNode {
  value: string;
  /** Chuỗi thuần (không phải JSX) để ô tìm kiếm so khớp được */
  title: string;
  children: CategoryOptionNode[];
}

export const flattenCategories = (
  nodes: CategoryTreeNode[],
): CategoryTreeNode[] =>
  nodes.flatMap((node) => [node, ...flattenCategories(node.children)]);

/** Số sản phẩm của cả nhánh: danh mục này + mọi danh mục con cháu */
const subtreeCount = (node: CategoryTreeNode): number =>
  node.productCount +
  node.children.reduce((sum, child) => sum + subtreeCount(child), 0);

const toOption = (node: CategoryTreeNode): CategoryOptionNode => ({
  value: node.id,
  title: `${node.name} (${formatNumber(subtreeCount(node))})`,
  children: node.children.map(toOption),
});

export function buildCategoryOptions(
  categories: CategoryTreeNode[],
): CategoryOptionNode[] {
  const total = categories.reduce((sum, node) => sum + subtreeCount(node), 0);
  return [
    {
      value: ALL_KEY,
      title: `Tất cả (${formatNumber(total)} sản phẩm)`,
      children: categories.map(toOption),
    },
  ];
}

/**
 * Đổi các nút đang tick (antd trả về nút CHA khi cả nhánh được tick) thành danh sách
 * id danh mục thật gửi cho backend: nút cha → chính nó + mọi con cháu.
 * Tick "Tất cả" hoặc không tick gì → mảng rỗng = không lọc.
 */
export function toCategoryIds(
  checked: string[],
  categories: CategoryTreeNode[],
): string[] {
  if (checked.length === 0 || checked.includes(ALL_KEY)) return [];
  const byId = new Map(
    flattenCategories(categories).map((node) => [node.id, node]),
  );
  return checked.flatMap((id) => {
    const node = byId.get(id);
    return node ? [node.id, ...flattenCategories(node.children).map((c) => c.id)] : [];
  });
}

/** Chế độ "Đã chọn": chỉ giữ nút đang tick (kèm cả nhánh của nó) và tổ tiên của chúng */
export function keepChecked(
  nodes: CategoryOptionNode[],
  checked: string[],
): CategoryOptionNode[] {
  return nodes.flatMap((node) => {
    if (checked.includes(node.value)) return [node];
    const children = keepChecked(node.children, checked);
    return children.length > 0 ? [{ ...node, children }] : [];
  });
}
