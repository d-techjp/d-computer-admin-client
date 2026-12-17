/** API key cho phần mềm ở shop (`/api-keys`, base URL đã có tiền tố `/admin`). */
import {
  API_KEY_STATUSES,
  type ApiKey,
  type CreatedApiKey,
} from "@/types/apiKey";

import { apiFetch } from "./client";
import {
  asArray,
  asEnum,
  asIsoDate,
  asOptionalString,
  asRecord,
  asString,
} from "./parse";

export interface CreateApiKeyPayload {
  name: string;
  /** ISO 8601; bỏ trống = không hết hạn */
  expiresAt?: string;
  canWrite: boolean;
}

function toApiKey(value: unknown): ApiKey {
  const record = asRecord(value);
  return {
    id: asString(record.id),
    name: asString(record.name),
    prefix: asString(record.prefix),
    // Trạng thái lạ thì coi là không dùng được, đừng báo nhầm là đang hoạt động
    status: asEnum(record.status, API_KEY_STATUSES, "revoked"),
    canWrite: asArray(record.scopes).includes("sync:write"),
    createdAt: asIsoDate(record.createdAt),
    createdByName: asOptionalString(record.createdByName),
    expiresAt: asOptionalString(record.expiresAt),
    lastUsedAt: asOptionalString(record.lastUsedAt),
    lastUsedIp: asOptionalString(record.lastUsedIp),
  };
}

export function listApiKeys(): Promise<ApiKey[]> {
  return apiFetch<unknown>("/api-keys").then((data) => asArray(data).map(toApiKey));
}

export function createApiKey(payload: CreateApiKeyPayload): Promise<CreatedApiKey> {
  return apiFetch<unknown>("/api-keys", { method: "POST", body: payload }).then(
    (data) => ({ ...toApiKey(data), key: asString(asRecord(data).key) }),
  );
}

export function revokeApiKey(id: string): Promise<ApiKey> {
  return apiFetch<unknown>(`/api-keys/${id}/revoke`, { method: "POST" }).then(toApiKey);
}
