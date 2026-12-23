"use client";

import { Collapse, Descriptions, Drawer, Spin } from "antd";
import dayjs from "dayjs";

import {
  ActivityActionTag,
  ActivityResourceTag,
  ActivityStatusTag,
} from "@/components/common/ActivityTag";
import { formatActivityValue } from "@/lib/activityLogFormat";
import { activityFieldLabel, type ActivityLog, type ActivityValue } from "@/types/activity-log";

import { ActivityChangesTable } from "./ActivityChanges";
import { ActivityResourceLink } from "./ActivitySummary";

/** Dữ liệu gửi lên của thao tác, đưa về dạng hiển thị được từng dòng */
function bodyEntries(metadata?: Record<string, unknown>): Array<[string, ActivityValue]> {
  const body = metadata?.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) return [];

  return Object.entries(body).map(([key, value]) => {
    const isPlain = value === null || ["string", "number", "boolean"].includes(typeof value);
    return [key, isPlain ? (value as ActivityValue) : JSON.stringify(value)];
  });
}

export function ActivityDetailDrawer({
  log,
  loading,
  onClose,
}: {
  log?: ActivityLog;
  loading: boolean;
  onClose: () => void;
}) {
  const body = bodyEntries(log?.metadata);

  return (
    <Drawer title="Chi tiết nhật ký" open={!!log} onClose={onClose} width={600}>
      {log && (
        <Spin spinning={loading}>
          <div className="space-y-5">
            <Descriptions column={1} bordered size="small">
              <Descriptions.Item label="Thời gian">
                {dayjs(log.createdAt).format("HH:mm:ss DD/MM/YYYY")}
              </Descriptions.Item>
              <Descriptions.Item label="Người thực hiện">
                {log.userName}
                {log.userEmail && <span className="text-content"> · {log.userEmail}</span>}
              </Descriptions.Item>
              <Descriptions.Item label="Thao tác">
                <ActivityActionTag action={log.action} />
                <ActivityResourceTag resource={log.resource} />
              </Descriptions.Item>
              {(log.resourceName || log.resourceId) && (
                <Descriptions.Item label="Đối tượng">
                  <ActivityResourceLink log={log} />
                  {log.resourceId && (
                    <div>
                      <code className="text-description text-xs">{log.resourceId}</code>
                    </div>
                  )}
                </Descriptions.Item>
              )}
              {log.description && (
                <Descriptions.Item label="Ghi chú">{log.description}</Descriptions.Item>
              )}
              <Descriptions.Item label="Kết quả">
                <ActivityStatusTag status={log.status} />
                {log.errorMessage && <span className="text-danger">{log.errorMessage}</span>}
              </Descriptions.Item>
            </Descriptions>

            {log.changes.length > 0 && (
              <section>
                <h4 className="text-fg mb-2 font-semibold">Đã thay đổi</h4>
                <ActivityChangesTable changes={log.changes} resource={log.resource} />
              </section>
            )}

            {/* Có bảng "Đã thay đổi" thì dữ liệu gửi lên chỉ lặp lại nó — chỉ hiện khi
                không có (tạo mới, log cũ) */}
            {log.changes.length === 0 && body.length > 0 && (
              <section>
                <h4 className="text-fg mb-2 font-semibold">Dữ liệu đã nhập</h4>
                <Descriptions column={1} bordered size="small">
                  {body.map(([key, value]) => (
                    <Descriptions.Item key={key} label={activityFieldLabel(key)}>
                      <span className="break-all">
                        {formatActivityValue(log.resource, key, value)}
                      </span>
                    </Descriptions.Item>
                  ))}
                </Descriptions>
              </section>
            )}

            <Collapse
              size="small"
              items={[
                {
                  key: "technical",
                  label: "Dữ liệu kỹ thuật",
                  children: (
                    <div className="space-y-3">
                      <Descriptions column={1} size="small">
                        <Descriptions.Item label="Địa chỉ IP">
                          {log.ipAddress || "—"}
                        </Descriptions.Item>
                        <Descriptions.Item label="Thiết bị">
                          {log.userAgent || "—"}
                        </Descriptions.Item>
                      </Descriptions>
                      {log.metadata && (
                        <pre className="bg-subtle border-line max-h-64 overflow-auto rounded-lg border p-3 text-xs">
                          {JSON.stringify(log.metadata, null, 2)}
                        </pre>
                      )}
                    </div>
                  ),
                },
              ]}
            />
          </div>
        </Spin>
      )}
    </Drawer>
  );
}
