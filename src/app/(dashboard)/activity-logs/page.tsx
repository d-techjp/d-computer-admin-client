"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { App, Avatar, Button, Input, Select, Tooltip } from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import { Eye } from "lucide-react";

import { DataTable } from "@/components/common/DataTable";
import { PageHeader } from "@/components/common/PageHeader";
import {
  DatePickerPresetRange,
  defaultDateRange,
  type DateRangeSearchValue,
} from "@/components/form/DatePickerPresetRange";
import { FormItemLayout } from "@/components/form/FormItemLayout";
import { SearchFilterBar } from "@/components/form/SearchFilterBar";
import { activityDayLabel } from "@/lib/activityLogFormat";
import { fetchActivityLog, listActivityLogs } from "@/lib/api/activityLogs";
import { listAdminUsers } from "@/lib/api/users";
import {
  ACTIVITY_ACTION_LABEL,
  ACTIVITY_RESOURCE_LABEL,
  ACTIVITY_STATUS_LABEL,
  type ActivityLog,
  type ActivityStatus,
} from "@/types/activity-log";
import { DEFAULT_PAGE_SIZE, type SelectOption } from "@/types/common";

import { ActivityDetailDrawer } from "./_components/ActivityDetailDrawer";
import { ActivitySummary } from "./_components/ActivitySummary";

interface LogFilters {
  keyword: string;
  userId?: string;
  action?: string;
  resource?: string;
  status?: ActivityStatus;
  dateRange: DateRangeSearchValue;
}

/** Hàm chứ không phải hằng: khoảng ngày mặc định phải tính theo hôm nay lúc dùng */
const defaultFilters = (): LogFilters => ({ keyword: "", dateRange: defaultDateRange() });

const ACTION_OPTIONS: SelectOption[] = Object.entries(ACTIVITY_ACTION_LABEL).map(
  ([value, label]) => ({ label, value }),
);
const RESOURCE_OPTIONS: SelectOption[] = Object.entries(ACTIVITY_RESOURCE_LABEL).map(
  ([value, label]) => ({ label, value }),
);
const STATUS_OPTIONS: SelectOption[] = Object.entries(ACTIVITY_STATUS_LABEL).map(
  ([value, label]) => ({ label, value }),
);

/** Số cột của bảng — dòng tiêu đề ngày trải hết chừng này cột */
const COLUMN_COUNT = 4;

/** Id của log đầu tiên trong mỗi ngày → tiêu đề ngày hiện ngay phía trên nó */
function dayLabelsOf(logs: ActivityLog[]): Record<string, string> {
  const labels: Record<string, string> = {};
  let currentDay = "";

  for (const log of logs) {
    const day = dayjs(log.createdAt).format("YYYY-MM-DD");
    if (day === currentDay) continue;
    currentDay = day;
    labels[log.id] = activityDayLabel(log.createdAt);
  }
  return labels;
}

type DayAwareRowProps = React.HTMLAttributes<HTMLTableRowElement> & { "data-day-label"?: string };

/**
 * Dòng của bảng, kèm một dòng tiêu đề ngày phía trên nếu là log đầu tiên của ngày đó.
 * Chèn ở tầng `<tr>` chứ không thêm phần tử giả vào `dataSource`: antd đếm `dataSource`
 * để phân trang, thêm dòng giả là nó cắt mất log thật của trang.
 */
function DayAwareRow({ "data-day-label": dayLabel, ...props }: DayAwareRowProps) {
  if (!dayLabel) return <tr {...props} />;

  return (
    <>
      <tr>
        <td colSpan={COLUMN_COUNT} className="ant-table-cell !bg-subtle font-semibold">
          {dayLabel}
        </td>
      </tr>
      <tr {...props} />
    </>
  );
}

function initialsOf(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * Tra cứu nhật ký hoạt động (`GET /activity-logs`).
 *
 * Log chỉ đọc và tăng rất nhanh nên mọi bộ lọc đều chạy ở server, mặc định
 * giới hạn 30 ngày gần nhất. Drawer chi tiết gọi thêm `GET /activity-logs/{id}`
 * vì bản ghi đầy đủ (metadata, user-agent, các trường đã đổi) có thể không nằm
 * hết trong response danh sách — dòng đang chọn được dùng làm nội dung tạm để
 * drawer không trống trong lúc chờ.
 */
export default function ActivityLogsPage() {
  const { message } = App.useApp();
  const [rows, setRows] = useState<ActivityLog[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<LogFilters>(defaultFilters);
  const [appliedFilters, setAppliedFilters] = useState<LogFilters>(defaultFilters);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [selected, setSelected] = useState<ActivityLog>();
  const [detailLoading, setDetailLoading] = useState(false);
  const [actorOptions, setActorOptions] = useState<SelectOption[]>([]);

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      const response = await listActivityLogs({
        page,
        limit: pageSize,
        search: appliedFilters.keyword,
        userId: appliedFilters.userId,
        action: appliedFilters.action,
        resource: appliedFilters.resource,
        status: appliedFilters.status,
        from: appliedFilters.dateRange.from,
        to: appliedFilters.dateRange.to,
        sortBy: "createdAt",
        sortOrder: "DESC",
      });
      setRows(response.data);
      setTotal(response.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Không tải được nhật ký");
    } finally {
      setLoading(false);
    }
  }, [
    appliedFilters.action,
    appliedFilters.dateRange.from,
    appliedFilters.dateRange.to,
    appliedFilters.keyword,
    appliedFilters.resource,
    appliedFilters.status,
    appliedFilters.userId,
    message,
    page,
    pageSize,
  ]);

  useEffect(() => {
    queueMicrotask(() => void loadRows());
  }, [loadRows]);

  // Dropdown người thực hiện: chỉ tài khoản quản trị mới sinh log ở đây
  useEffect(() => {
    queueMicrotask(() =>
      void listAdminUsers({ page: 1, limit: 100, sortBy: "fullName", sortOrder: "ASC" })
        .then((response) =>
          setActorOptions(
            response.data.map((user) => ({ label: user.name || user.username, value: user.id })),
          ),
        )
        .catch(() => {
          // Mất dropdown không chặn được việc tra cứu log bằng từ khoá
        }),
    );
  }, []);

  /** Mở drawer: hiện ngay dòng đang chọn rồi thay bằng bản ghi đầy đủ */
  const openDetail = async (log: ActivityLog) => {
    setSelected(log);
    setDetailLoading(true);
    try {
      setSelected(await fetchActivityLog(log.id));
    } catch {
      // Không lấy được bản đầy đủ thì vẫn xem được phần đã có ở danh sách
    } finally {
      setDetailLoading(false);
    }
  };

  const dayLabels = useMemo(() => dayLabelsOf(rows), [rows]);

  const columns = useMemo<ColumnsType<ActivityLog>>(
    () => [
      {
        title: "Giờ",
        dataIndex: "createdAt",
        width: 96,
        render: (value: string) => (
          <Tooltip title={dayjs(value).format("HH:mm:ss DD/MM/YYYY")}>
            <span className="tabular-nums">{dayjs(value).format("HH:mm:ss")}</span>
          </Tooltip>
        ),
      },
      {
        title: "Người thực hiện",
        dataIndex: "userName",
        width: 210,
        render: (name: string, record) => (
          <div className="flex min-w-0 items-center gap-2">
            <Avatar size={28} className="shrink-0 text-xs font-semibold">
              {initialsOf(name)}
            </Avatar>
            <div className="min-w-0">
              <div className="truncate font-medium">{name}</div>
              {/* Không có vai trò/email (log hệ thống, log cũ) thì bỏ hẳn dòng phụ */}
              {(record.userRole || record.userEmail) && (
                <div className="text-description truncate text-xs">
                  {record.userRole || record.userEmail}
                </div>
              )}
            </div>
          </div>
        ),
      },
      {
        title: "Hoạt động",
        key: "summary",
        render: (_, record) => <ActivitySummary log={record} />,
      },
      {
        title: "",
        key: "actions",
        width: 56,
        align: "center",
        render: (_, record) => (
          <Tooltip title="Xem chi tiết">
            <Button
              type="text"
              size="small"
              icon={<Eye size={16} />}
              onClick={() => void openDetail(record)}
            />
          </Tooltip>
        ),
      },
    ],
    [],
  );

  const search = () => {
    setPage(1);
    setAppliedFilters({ ...filters });
  };

  const reset = () => {
    setPage(1);
    const next = defaultFilters();
    setFilters(next);
    setAppliedFilters(next);
  };

  const patchFilters = (patch: Partial<LogFilters>) =>
    setFilters((current) => ({ ...current, ...patch }));

  return (
    <>
      <PageHeader
        title="Nhật ký hoạt động"
        description="Ghi nhận mọi thao tác của quản trị viên trên hệ thống"
      />

      <SearchFilterBar onSearch={search} onReset={reset} loading={loading}>
        <FormItemLayout label="Tên đối tượng / nội dung">
          <Input
            allowClear
            placeholder="Tên sản phẩm, mã đơn, ghi chú…"
            value={filters.keyword}
            onChange={(event) => patchFilters({ keyword: event.target.value })}
          />
        </FormItemLayout>

        <FormItemLayout label="Người thực hiện">
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Tất cả quản trị viên"
            options={actorOptions}
            value={filters.userId}
            onChange={(userId?: string) => patchFilters({ userId })}
            className="w-full"
          />
        </FormItemLayout>

        <FormItemLayout label="Thao tác">
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Tất cả thao tác"
            options={ACTION_OPTIONS}
            value={filters.action}
            onChange={(action?: string) => patchFilters({ action })}
            className="w-full"
          />
        </FormItemLayout>

        <FormItemLayout label="Đối tượng">
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Tất cả đối tượng"
            options={RESOURCE_OPTIONS}
            value={filters.resource}
            onChange={(resource?: string) => patchFilters({ resource })}
            className="w-full"
          />
        </FormItemLayout>

        <FormItemLayout label="Kết quả">
          <Select
            allowClear
            placeholder="Tất cả kết quả"
            options={STATUS_OPTIONS}
            value={filters.status}
            onChange={(status?: ActivityStatus) => patchFilters({ status })}
            className="w-full"
          />
        </FormItemLayout>

        <DatePickerPresetRange
          allowAll
          label="Thời gian"
          value={filters.dateRange}
          onChange={(dateRange) => patchFilters({ dateRange })}
        />
      </SearchFilterBar>

      <DataTable<ActivityLog>
        rowKey="id"
        columns={columns}
        dataSource={rows}
        loading={loading}
        emptyText="Không có bản ghi nào khớp bộ lọc"
        components={{ body: { row: DayAwareRow } }}
        // `data-day-label` đi qua `onRow` xuống `DayAwareRow`
        onRow={(record) =>
          ({ "data-day-label": dayLabels[record.id] }) as React.HTMLAttributes<HTMLTableRowElement>
        }
        // Thất bại nổi lên bằng nền đỏ nhạt thay cho một cột "Kết quả" gần như toàn "Thành công"
        rowClassName={(record) => (record.status === "failed" ? "[&>td]:!bg-danger/10" : "")}
        pagination={{
          current: page,
          pageSize,
          total,
          onChange: (nextPage, nextPageSize) => {
            setPage(nextPage);
            setPageSize(nextPageSize);
          },
        }}
      />

      <ActivityDetailDrawer
        log={selected}
        loading={detailLoading}
        onClose={() => setSelected(undefined)}
      />
    </>
  );
}
