/**
 * Build PC tại quầy — `/admin/pc-builds` (tag `PC Builds`). Đơn giá do backend
 * lấy theo giá hiện tại, nên payload chỉ gửi `variantId` + số lượng.
 */
import type {
  PcBuild,
  PcBuildCustomerSuggestion,
  PcBuildInvoice,
  PcBuildItem,
  PcBuildOrderSummary,
  PcBuildSlot,
  PcBuildSlotInfo,
} from "@/types/pcBuild";

import type { Order, OrderSource } from "@/types/order";

import { apiFetch } from "./client";
import { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES, toOrder } from "./orders";
import { compactPayload, parseListResponse, toListQuery, type ApiListParams } from "./pagination";
import {
  asArray,
  asBoolean,
  asEnum,
  asIsoDate,
  asNumber,
  asOptionalEnum,
  asOptionalString,
  asRecord,
  asString,
} from "./parse";

const SLOTS: readonly PcBuildSlot[] = [
  "cpu",
  "mainboard",
  "ram",
  "gpu",
  "storage",
  "psu",
  "cooler",
  "case",
  "monitor",
];

export interface PcBuildPayload {
  name: string;
  customerId: string | null;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  assemblyFee: number;
  note: string;
  items: { variantId: string; quantity: number }[];
}

function toItem(value: unknown): PcBuildItem {
  const record = asRecord(value);
  const live = record.live ? asRecord(record.live) : undefined;
  return {
    id: asString(record.id),
    slot: asOptionalEnum(record.slot, SLOTS) ?? "cpu",
    variantId: asOptionalString(record.variantId),
    productName: asString(record.productName),
    variantName: asString(record.variantName),
    sku: asString(record.sku),
    unitPrice: asNumber(record.unitPrice),
    quantity: asNumber(record.quantity, 1),
    condition: asOptionalEnum(record.condition, ["new", "used"] as const),
    live: live && {
      price: asNumber(live.price),
      stock: asNumber(live.stock),
      trackInventory: asBoolean(live.trackInventory, true),
      sellable: asBoolean(live.sellable, true),
      thumbnail: asOptionalString(live.thumbnail),
    },
    priceChanged: asBoolean(record.priceChanged),
    shortage: asBoolean(record.shortage),
  };
}

export function toPcBuild(value: unknown): PcBuild {
  const record = asRecord(value);
  const items = asArray(record.items).map(toItem);
  return {
    id: asString(record.id),
    code: asString(record.code),
    name: asString(record.name),
    customerId: asOptionalString(record.customerId),
    customerName: asString(record.customerName),
    customerPhone: asString(record.customerPhone),
    customerAddress: asString(record.customerAddress),
    assemblyFee: asNumber(record.assemblyFee),
    partsTotal: asNumber(record.partsTotal),
    total: asNumber(record.total),
    includedTax: asNumber(record.includedTax),
    note: asOptionalString(record.note),
    items,
    itemCount: asNumber(record.itemCount, items.length),
    createdByName: asOptionalString(record.createdByName),
    updatedByName: asOptionalString(record.updatedByName),
    orders: asArray(record.orders).map(toOrderSummary),
    createdAt: asIsoDate(record.createdAt),
    updatedAt: asIsoDate(record.updatedAt),
  };
}

function toOrderSummary(value: unknown): PcBuildOrderSummary {
  const record = asRecord(value);
  return {
    id: asString(record.id),
    code: asString(record.code),
    status: asEnum(record.status, ORDER_STATUSES, "pending"),
    paymentStatus: asEnum(record.paymentStatus, PAYMENT_STATUSES, "unpaid"),
    paymentMethod: asEnum(record.paymentMethod, PAYMENT_METHODS, "cash"),
    total: asNumber(record.total),
    createdAt: asIsoDate(record.createdAt),
  };
}

export function listPcBuilds(params: ApiListParams) {
  return apiFetch<unknown>("/pc-builds", { query: toListQuery(params) }).then((payload) =>
    parseListResponse(payload, toPcBuild, {
      page: params.page,
      pageSize: params.limit,
    }),
  );
}

export function fetchPcBuild(id: string) {
  return apiFetch<unknown>(`/pc-builds/${id}`).then(toPcBuild);
}

export function createPcBuild(payload: PcBuildPayload) {
  return apiFetch<unknown>("/pc-builds", {
    method: "POST",
    body: toBody(payload),
  }).then(toPcBuild);
}

export function updatePcBuild(id: string, payload: PcBuildPayload) {
  return apiFetch<unknown>(`/pc-builds/${id}`, {
    method: "PATCH",
    body: toBody(payload),
  }).then(toPcBuild);
}

export function duplicatePcBuild(id: string) {
  return apiFetch<unknown>(`/pc-builds/${id}/duplicate`, {
    method: "POST",
  }).then(toPcBuild);
}

export interface PcBuildOrderPayload {
  paymentMethod: "cash" | "bank_transfer" | "stripe_terminal";
  customerEmail?: string;
  discount?: number;
  note?: string;
  /** Nhân viên bán; bỏ trống thì backend lấy tài khoản đang đăng nhập */
  salesStaffId?: string;
  /** Nguồn đơn; bỏ trống = tại cửa hàng */
  source?: OrderSource;
}

/**
 * Tạo đơn tại quầy từ cấu hình — linh kiện, khách, phí lắp ráp do backend đọc từ
 * cấu hình. `stripe_terminal` trả đơn `awaiting_payment`: thu tiền tiếp qua `/pos/*`.
 */
export function createPcBuildOrder(id: string, payload: PcBuildOrderPayload): Promise<Order> {
  return apiFetch<unknown>(`/pc-builds/${id}/order`, {
    method: "POST",
    body: compactPayload(payload),
  }).then(toOrder);
}

export function deletePcBuild(id: string) {
  return apiFetch<void>(`/pc-builds/${id}`, { method: "DELETE" });
}

export function fetchPcBuildSlots(): Promise<PcBuildSlotInfo[]> {
  return apiFetch<unknown>("/pc-builds/slots").then((payload) =>
    asArray(payload).map((item) => {
      const record = asRecord(item);
      return {
        slot: asOptionalEnum(record.slot, SLOTS) ?? "cpu",
        label: asString(record.label),
        categoryCode: asString(record.categoryCode),
        categoryId: asOptionalString(record.categoryId),
      };
    }),
  );
}

export function fetchPcBuildInvoice(id: string): Promise<PcBuildInvoice> {
  return apiFetch<unknown>(`/pc-builds/${id}/invoice`).then((payload) => {
    const record = asRecord(payload);
    const shop = asRecord(record.shop);
    return {
      shop: {
        name: asString(shop.name),
        phone: asString(shop.phone),
        hotline: asString(shop.hotline),
        address: asString(shop.address),
        invoiceRegistrationNumber: asOptionalString(shop.invoiceRegistrationNumber),
      },
      pcBuild: toPcBuild(record.pcBuild),
    };
  });
}

export function searchPcBuildCustomers(phone: string): Promise<PcBuildCustomerSuggestion[]> {
  return apiFetch<unknown>("/pc-builds/customers", { query: { phone } }).then((payload) =>
    asArray(payload).map((item) => {
      const record = asRecord(item);
      return {
        id: asString(record.id),
        fullName: asString(record.fullName),
        phone: asOptionalString(record.phone),
        email: asOptionalString(record.email),
      };
    }),
  );
}

/**
 * Gửi đủ mọi trường khách mỗi lần lưu: backend coi cụm khách là một khối, gửi
 * `customerId: null` là bỏ liên kết tài khoản.
 */
function toBody(payload: PcBuildPayload) {
  return { ...payload, note: payload.note.trim() };
}
