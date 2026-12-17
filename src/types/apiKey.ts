/** API key cho phần mềm ở shop đọc / ghi dữ liệu (`/admin/api-keys`, quyền `api_keys.manage`). */

export type ApiKeyStatus = "active" | "revoked" | "expired";

export const API_KEY_STATUSES: readonly ApiKeyStatus[] = ["active", "revoked", "expired"];

export const API_KEY_STATUS_LABEL: Record<ApiKeyStatus, string> = {
  active: "Đang dùng",
  revoked: "Đã thu hồi",
  expired: "Hết hạn",
};

export interface ApiKey {
  id: string;
  name: string;
  /** Đoạn đầu của key để nhận diện — key đầy đủ không xem lại được */
  prefix: string;
  status: ApiKeyStatus;
  /** Được tạo sản phẩm nháp và nhập / xuất kho, ngoài quyền đọc */
  canWrite: boolean;
  createdAt: string;
  createdByName?: string;
  expiresAt?: string;
  lastUsedAt?: string;
  lastUsedIp?: string;
}

export interface CreatedApiKey extends ApiKey {
  /** Key đầy đủ — backend chỉ trả về đúng một lần lúc tạo */
  key: string;
}
