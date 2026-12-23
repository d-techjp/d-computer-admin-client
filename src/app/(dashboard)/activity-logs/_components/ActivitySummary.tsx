"use client";

import Link from "next/link";

import { ActivityActionTag } from "@/components/common/ActivityTag";
import { activityResourceHref } from "@/lib/activityLogFormat";
import { activityResourceLabel, type ActivityLog } from "@/types/activity-log";

import { ActivityChangeInline } from "./ActivityChanges";

/** Số thay đổi hiện ngay trên dòng; phần còn lại xem ở drawer */
const INLINE_CHANGE_LIMIT = 2;

/**
 * Tên đối tượng của log, có link sang trang quản lý nó. Mở tab mới để không mất bộ lọc
 * và trang đang xem của nhật ký. Log cũ không có tên thì chỉ còn loại đối tượng.
 */
export function ActivityResourceLink({ log }: { log: ActivityLog }) {
  const href = activityResourceHref(log);
  const label = log.resourceName;

  if (!label) {
    return href ? (
      <Link href={href} target="_blank" rel="noopener" className="text-xs">
        Mở trang quản lý
      </Link>
    ) : null;
  }
  if (!href) return <span className="font-semibold">{label}</span>;

  return (
    <Link href={href} target="_blank" rel="noopener" className="font-semibold">
      {label}
    </Link>
  );
}

/**
 * Một hoạt động viết thành câu: [thao tác] loại đối tượng + tên, dòng dưới là điều đã
 * đổi (hoặc lý do thất bại). Đọc lướt cả cột là hiểu chuyện gì đã xảy ra, không phải mở
 * từng dòng.
 */
export function ActivitySummary({ log }: { log: ActivityLog }) {
  const isAuth = log.resource === "auth";
  const shownChanges = log.changes.slice(0, INLINE_CHANGE_LIMIT);
  const hiddenCount = log.changes.length - shownChanges.length;
  const detail = log.status === "failed" ? log.errorMessage || log.description : log.description;

  return (
    <div className="min-w-0">
      <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 [&_.ant-tag]:me-0">
        <ActivityActionTag action={log.action} />
        {!isAuth && (
          <span className="text-content lowercase">{activityResourceLabel(log.resource)}</span>
        )}
        <span className="min-w-0 truncate">
          <ActivityResourceLink log={log} />
        </span>
      </div>

      {detail && (
        <div className={log.status === "failed" ? "text-danger mt-1 text-[13px]" : "text-content mt-1 text-[13px]"}>
          {detail}
        </div>
      )}

      {shownChanges.length > 0 && (
        <div className="text-content mt-1 flex min-w-0 flex-col gap-0.5 text-[13px]">
          {shownChanges.map((change) => (
            <ActivityChangeInline
              key={`${change.field}@${change.target ?? ""}`}
              change={change}
              resource={log.resource}
            />
          ))}
          {hiddenCount > 0 && <span>+{hiddenCount} thay đổi khác</span>}
        </div>
      )}
    </div>
  );
}
