/**
 * Thuộc tính lọc + bộ lọc theo danh mục + giá trị thuộc tính của sản phẩm
 * (module `product-attributes` ở backend).
 */
import type {
  AttributeValue,
  EffectiveRefinement,
  ProductAttribute,
  ProductAttributesView,
} from "@/types/attribute";

import { apiFetch } from "./client";
import {
  asArray,
  asBoolean,
  asNumber,
  asOptionalString,
  asRecord,
  asString,
  asStringArray,
} from "./parse";

export interface AttributePayload {
  code?: string;
  name?: string;
  allowMultiple?: boolean;
  position?: number;
  /** Chỉ khi tạo mới */
  values?: string[];
}

function toValue(value: unknown): AttributeValue {
  const record = asRecord(value);
  return {
    id: asString(record.id),
    attributeId: asString(record.attributeId),
    value: asString(record.value),
    position: asNumber(record.position),
  };
}

export function toAttribute(value: unknown): ProductAttribute {
  const record = asRecord(value);
  return {
    id: asString(record.id),
    code: asString(record.code),
    name: asString(record.name),
    allowMultiple: asBoolean(record.allowMultiple),
    position: asNumber(record.position),
    values: asArray(record.values)
      .map(toValue)
      .sort((a, b) => a.position - b.position),
  };
}

function toRefinement(value: unknown): EffectiveRefinement {
  const record = asRecord(value);
  const inherited = record.inheritedFrom ? asRecord(record.inheritedFrom) : undefined;
  return {
    attribute: toAttribute(record.attribute),
    inheritedFrom: inherited && {
      id: asString(inherited.id),
      name: asString(inherited.name),
    },
  };
}

function toProductView(value: unknown): ProductAttributesView {
  const record = asRecord(value);
  return {
    categoryId: asOptionalString(record.categoryId),
    refinements: asArray(record.refinements).map(toRefinement),
    valueIds: asStringArray(record.valueIds),
  };
}

export function listAttributes(): Promise<ProductAttribute[]> {
  return apiFetch<unknown>("/attributes").then((payload) => asArray(payload).map(toAttribute));
}

export function createAttribute(payload: AttributePayload) {
  return apiFetch<unknown>("/attributes", {
    method: "POST",
    body: payload,
  }).then(toAttribute);
}

export function updateAttribute(id: string, payload: AttributePayload) {
  return apiFetch<unknown>(`/attributes/${id}`, {
    method: "PATCH",
    body: payload,
  }).then(toAttribute);
}

export function deleteAttribute(id: string) {
  return apiFetch<void>(`/attributes/${id}`, { method: "DELETE" });
}

export function addAttributeValue(attributeId: string, value: string) {
  return apiFetch<unknown>(`/attributes/${attributeId}/values`, {
    method: "POST",
    body: { value },
  }).then(toValue);
}

export function updateAttributeValue(
  attributeId: string,
  valueId: string,
  payload: { value?: string; position?: number },
) {
  return apiFetch<unknown>(`/attributes/${attributeId}/values/${valueId}`, {
    method: "PATCH",
    body: payload,
  }).then(toValue);
}

export function deleteAttributeValue(attributeId: string, valueId: string) {
  return apiFetch<void>(`/attributes/${attributeId}/values/${valueId}`, {
    method: "DELETE",
  });
}

export function fetchCategoryRefinements(categoryId: string): Promise<EffectiveRefinement[]> {
  return apiFetch<unknown>(`/categories/${categoryId}/refinements`).then((payload) =>
    asArray(payload).map(toRefinement),
  );
}

/** Thay nguyên bộ lọc RIÊNG của danh mục (phần thừa kế không gửi) */
export function setCategoryRefinements(categoryId: string, attributeIds: string[]) {
  return apiFetch<unknown>(`/categories/${categoryId}/refinements`, {
    method: "PUT",
    body: { attributeIds },
  }).then((payload) => asArray(payload).map(toRefinement));
}

export function fetchProductAttributes(productId: string) {
  return apiFetch<unknown>(`/products/${productId}/attributes`).then(toProductView);
}

export function setProductAttributes(productId: string, valueIds: string[]) {
  return apiFetch<unknown>(`/products/${productId}/attributes`, {
    method: "PUT",
    body: { valueIds },
  }).then(toProductView);
}
