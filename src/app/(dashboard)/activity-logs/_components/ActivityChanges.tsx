"use client";

import { Table } from "antd";
import type { ColumnsType } from "antd/es/table";
import { ArrowRight } from "lucide-react";

import { formatActivityItem, formatActivityValue } from "@/lib/activityLogFormat";
import { activityFieldLabel, type ActivityChange } from "@/types/activity-log";

/** Tên trường kèm phần tử con nếu có: "Giá bán · NGPC-DT-0019" */
function changeLabel(change: ActivityChange) {
  const label = activityFieldLabel(change.field);
  return change.target ? `${label} · ${change.target}` : label;
}

/**
 * Giá trị dạng danh sách (quyền, email nhận thông báo) hiện theo phần thêm/bớt: liệt kê
 * cả hai danh sách đầy đủ thì người đọc phải tự dò xem khác nhau ở đâu.
 */
function listDelta(change: ActivityChange) {
  const before = Array.isArray(change.before) ? change.before : [];
  const after = Array.isArray(change.after) ? change.after : [];
  return {
    added: after.filter((item) => !before.includes(item)),
    removed: before.filter((item) => !after.includes(item)),
  };
}

const isListChange = (change: ActivityChange) =>
  Array.isArray(change.before) || Array.isArray(change.after);

/** Một thay đổi trên một dòng, cho cột "Hoạt động" của bảng */
export function ActivityChangeInline({
  change,
  resource,
}: {
  change: ActivityChange;
  resource: string;
}) {
  if (isListChange(change)) {
    const { added, removed } = listDelta(change);
    return (
      <span>
        {changeLabel(change)}:{" "}
        {added.length > 0 && <span className="text-success">thêm {added.length}</span>}
        {added.length > 0 && removed.length > 0 && ", "}
        {removed.length > 0 && <span className="text-danger">bỏ {removed.length}</span>}
      </span>
    );
  }

  return (
    <span className="inline-flex max-w-full items-center gap-1">
      <span className="shrink-0">{changeLabel(change)}:</span>
      <span className="truncate line-through">
        {formatActivityValue(resource, change.field, change.before)}
      </span>
      <ArrowRight size={12} className="shrink-0" />
      <span className="text-fg truncate font-semibold">
        {formatActivityValue(resource, change.field, change.after)}
      </span>
    </span>
  );
}

/** Bảng "Trường / Trước / Sau" đầy đủ, cho drawer chi tiết */
export function ActivityChangesTable({
  changes,
  resource,
}: {
  changes: ActivityChange[];
  resource: string;
}) {
  const columns: ColumnsType<ActivityChange> = [
    { title: "Trường", key: "field", width: 170, render: (_, change) => changeLabel(change) },
    {
      title: "Trước",
      key: "before",
      render: (_, change) =>
        isListChange(change) ? (
          <ul className="m-0 list-none p-0">
            {listDelta(change).removed.map((item) => (
              <li key={item} className="text-danger line-through">
                {formatActivityItem(resource, change.field, item)}
              </li>
            ))}
          </ul>
        ) : (
          <span className="text-content break-words line-through">
            {formatActivityValue(resource, change.field, change.before)}
          </span>
        ),
    },
    {
      title: "Sau",
      key: "after",
      render: (_, change) =>
        isListChange(change) ? (
          <ul className="m-0 list-none p-0">
            {listDelta(change).added.map((item) => (
              <li key={item} className="text-success">
                + {formatActivityItem(resource, change.field, item)}
              </li>
            ))}
          </ul>
        ) : (
          <span className="font-medium break-words">
            {formatActivityValue(resource, change.field, change.after)}
          </span>
        ),
    },
  ];

  return (
    <Table<ActivityChange>
      rowKey={(change) => `${change.field}@${change.target ?? ""}`}
      size="small"
      columns={columns}
      dataSource={changes}
      pagination={false}
    />
  );
}
