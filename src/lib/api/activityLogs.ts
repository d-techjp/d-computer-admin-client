/**
 * Nhật ký hoạt động — `GET /activity-logs` và `GET /activity-logs/{id}`.
 *
 * Log là dữ liệu chỉ đọc: không có endpoint tạo/sửa/xoá, backend tự ghi khi
 * thao tác admin chạy qua interceptor. Contract không khai response schema nên
 * mapper đọc phòng thủ như các resource khác.
 */
import type {
  ActivityChange,
  ActivityLog,
  ActivityStatus,
  ActivityValue,
} from "@/types/activity-log";

import { apiFetch, type QueryValue } from "./client";
import {
  parseListResponse,
  toIsoEnd,
  toIsoStart,
  toListQuery,
  type ApiListParams,
} from "./pagination";
import { asArray, asEnum, asIsoDate, asOptionalString, asRecord, asString } from "./parse";

const ACTIVITY_STATUSES = ["success", "failed"] as const;

/** Khoá trong metadata không phải "dữ liệu kèm theo" mà đã có cột riêng ở UI */
/** Khoá trong metadata đã có chỗ hiển thị riêng ở UI, không lặp lại ở "dữ liệu kèm theo" */
const RESERVED_METADATA_KEYS = ["changes", "ownerId", "responseId", "error"];

function asActivityValue(value: unknown): ActivityValue {
  if (value === undefined || value === null) return null;
  if (Array.isArray(value)) return value.map((item) => String(item));
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return value;
  }
  return JSON.stringify(value);
}

/** `changes` do interceptor của backend ghi: `[{ field, target?, before, after }]` */
function toChanges(raw: unknown): ActivityChange[] {
  return asArray(raw).map((item) => {
    const record = asRecord(item);
    return {
      field: asString(record.field),
      target: asOptionalString(record.target),
      before: asActivityValue(record.before),
      after: asActivityValue(record.after),
    };
  });
}

/** Phần metadata còn lại sau khi bỏ các khoá đã hiển thị riêng */
function toExtraMetadata(metadata: Record<string, unknown>) {
  const rest = Object.fromEntries(
    Object.entries(metadata).filter(([key]) => !RESERVED_METADATA_KEYS.includes(key)),
  );
  return Object.keys(rest).length ? rest : undefined;
}

export function toActivityLog(value: unknown): ActivityLog {
  const record = asRecord(value);
  const user = asRecord(record.user ?? record.actor);
  const metadata = asRecord(record.metadata ?? record.details ?? record.payload);

  return {
    id: asString(record.id),
    userId: asOptionalString(record.userId ?? user.id),
    // Log của thao tác hệ thống không gắn user — để trống thì cột trơ ra, nên
    // đặt sẵn nhãn thay vì xử lý ở từng chỗ hiển thị.
    userName: asString(
      record.userName ?? user.fullName ?? user.username ?? record.username,
      "Hệ thống",
    ),
    userEmail: asOptionalString(record.userEmail ?? user.email),
    userRole: asOptionalString(record.userRole ?? user.roleName ?? user.role),
    action: asString(record.action),
    resource: asString(record.resource ?? record.module),
    resourceId: asOptionalString(record.resourceId),
    resourceName: asOptionalString(record.resourceName),
    ownerId: asOptionalString(metadata.ownerId),
    status: asEnum<ActivityStatus>(record.status, ACTIVITY_STATUSES, "success"),
    description: asOptionalString(record.description ?? record.message),
    errorMessage: asOptionalString(record.errorMessage ?? record.error ?? metadata.error),
    ipAddress: asOptionalString(record.ipAddress ?? record.ip),
    userAgent: asOptionalString(record.userAgent),
    changes: toChanges(record.changes ?? metadata.changes),
    metadata: toExtraMetadata(metadata),
    createdAt: asIsoDate(record.createdAt ?? record.created_at),
  };
}

export interface ListActivityLogsParams extends ApiListParams {
  userId?: string;
  action?: string;
  resource?: string;
  resourceId?: string;
  status?: ActivityStatus;
  /** Ngày trần `YYYY-MM-DD`; hàm này tự nới ra đầu/cuối ngày trước khi gửi */
  from?: string;
  to?: string;
}

export function listActivityLogs(params: ListActivityLogsParams) {
  const query: Record<string, QueryValue> = {
    ...toListQuery(params),
    userId: params.userId,
    action: params.action,
    resource: params.resource,
    resourceId: params.resourceId,
    status: params.status,
    from: toIsoStart(params.from),
    to: toIsoEnd(params.to),
  };

  return apiFetch<unknown>("/activity-logs", { query }).then((payload) =>
    parseListResponse(payload, toActivityLog, {
      page: params.page,
      pageSize: params.limit,
    }),
  );
}

export function fetchActivityLog(id: string) {
  return apiFetch<unknown>(`/activity-logs/${id}`).then(toActivityLog);
}
