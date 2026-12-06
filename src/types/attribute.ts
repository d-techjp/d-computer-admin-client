/**
 * Thuộc tính lọc kiểu "refinement" (`/admin/attributes`). Định nghĩa một lần,
 * nhiều danh mục dùng chung — "Socket" của CPU, mainboard, tản nhiệt là một.
 */
export interface AttributeValue {
  id: string;
  attributeId: string;
  value: string;
  position: number;
}

export interface ProductAttribute {
  id: string;
  /** Mã máy đọc, a–z 0–9 _ */
  code: string;
  name: string;
  /** true = một sản phẩm mang được nhiều giá trị (mainboard hỗ trợ DDR4 + DDR5) */
  allowMultiple: boolean;
  position: number;
  values: AttributeValue[];
}

/** Bộ lọc hiệu lực của danh mục; `inheritedFrom` có = thừa kế từ danh mục cha */
export interface EffectiveRefinement {
  attribute: ProductAttribute;
  inheritedFrom?: { id: string; name: string };
}

export interface ProductAttributesView {
  categoryId?: string;
  refinements: EffectiveRefinement[];
  valueIds: string[];
}
