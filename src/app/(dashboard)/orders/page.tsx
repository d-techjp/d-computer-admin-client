"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { App, Button, Input, Select, Tooltip } from "antd";
import type { ColumnsType } from "antd/es/table";
import type { SorterResult } from "antd/es/table/interface";
import dayjs from "dayjs";
import { Eye } from "lucide-react";

import { DataTable } from "@/components/common/DataTable";
import { PageHeader } from "@/components/common/PageHeader";
import {
  OrderStatusTag,
  OrderPaymentTag,
  InStoreChannelTag,
} from "@/components/common/StatusTag";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { DatePickerPresetRange } from "@/components/form/DatePickerPresetRange";
import { FormItemLayout } from "@/components/form/FormItemLayout";
import { SearchFilterBar } from "@/components/form/SearchFilterBar";
import routes from "@/config/routes";
import { useLatestRequest } from "@/hooks/useLatestRequest";
import { useUrlSearchParams } from "@/hooks/useUrlSearchParams";
import { listOrders, updateOrderStatus } from "@/lib/api/orders";
import { formatCurrency } from "@/lib/utils";
import { DEFAULT_PAGE_SIZE } from "@/types/common";
import {
  ORDER_SOURCE_LABEL,
  ORDER_SOURCES,
  ORDER_STATUS_LABEL,
  ORDER_STATUS_TRANSITIONS,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
  type Order,
  type OrderSource,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
} from "@/types/order";

import { OrderInvoiceButton } from "./_components/OrderInvoiceButton";
import {
  DEFAULT_SORT,
  initialOrderFilters,
  orderListQueryFromSearchParams,
  searchParamsFromOrderListQuery,
  type OrderFilters,
  type OrderSort,
} from "./_components/orderListQuery";


const STATUS_OPTIONS = Object.entries(ORDER_STATUS_LABEL).map(
  ([value, label]) => ({ label, value }),
);

const PAYMENT_OPTIONS = Object.entries(PAYMENT_METHOD_LABEL).map(
  ([value, label]) => ({ label, value }),
);

const SOURCE_OPTIONS = ORDER_SOURCES.map((value) => ({
  label: ORDER_SOURCE_LABEL[value],
  value,
}));

const PAYMENT_STATUS_OPTIONS = Object.entries(PAYMENT_STATUS_LABEL).map(
  ([value, label]) => ({ label, value }),
);

function rangeStart(value?: string) {
  return value ? dayjs(value).startOf("day").toISOString() : undefined;
}

function rangeEnd(value?: string) {
  return value ? dayjs(value).endOf("day").toISOString() : undefined;
}

export default function OrdersPage() {
  const { message } = App.useApp();
  // `useConfirmDialog` trả hàm mới mỗi lần render; giữ qua ref để cột bảng không dựng lại theo
  const confirm = useConfirmDialog();
  const confirmRef = useRef(confirm);
  useEffect(() => {
    confirmRef.current = confirm;
  }, [confirm]);
  const [rows, setRows] = useState<Order[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  // Bộ lọc đang áp dụng, trang và sắp xếp nằm trên URL: mở một đơn rồi Back vẫn còn nguyên
  const { searchParams, write } = useUrlSearchParams();
  const applied = useMemo(() => orderListQueryFromSearchParams(searchParams), [searchParams]);
  const { filters: appliedFilters, sort, page, pageSize } = applied;
  const [filters, setFilters] = useState<OrderFilters>(appliedFilters);
  // URL đổi từ bên ngoài (Back/Forward, dán link khác) thì thanh lọc theo lại. setState ngay
  // trong render, theo mẫu "Adjusting state when a prop changes" của React, như trang sản phẩm
  const [syncedFilters, setSyncedFilters] = useState(appliedFilters);
  if (syncedFilters !== appliedFilters) {
    setSyncedFilters(appliedFilters);
    setFilters(appliedFilters);
  }
  const [updatingOrderId, setUpdatingOrderId] = useState<string>();

  // Đổi bộ lọc / trang liên tiếp: response của lần tải cũ không được đè lên lần mới
  const begin = useLatestRequest();

  const loadRows = useCallback(async () => {
    const isLatest = begin();
    setLoading(true);
    try {
      const response = await listOrders({
        page,
        limit: pageSize,
        search: appliedFilters.keyword,
        status: appliedFilters.status,
        paymentStatus: appliedFilters.paymentStatus,
        paymentMethod: appliedFilters.paymentMethod,
        source: appliedFilters.source,
        from: rangeStart(appliedFilters.dateRange.from),
        to: rangeEnd(appliedFilters.dateRange.to),
        sortBy: sort.sortBy,
        sortOrder: sort.sortOrder,
      });
      if (!isLatest()) return;
      setRows(response.data);
      setTotal(response.total);
    } catch (error) {
      if (!isLatest()) return;
      message.error(
        error instanceof Error
          ? error.message
          : "Không tải được danh sách đơn hàng",
      );
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [
    appliedFilters.dateRange.from,
    appliedFilters.dateRange.to,
    appliedFilters.keyword,
    appliedFilters.paymentMethod,
    appliedFilters.paymentStatus,
    appliedFilters.source,
    appliedFilters.status,
    begin,
    message,
    page,
    pageSize,
    sort.sortBy,
    sort.sortOrder,
  ]);

  useEffect(() => {
    queueMicrotask(() => void loadRows());
  }, [loadRows]);

  const updateStatusQuickly = useCallback(
    async (order: Order, nextStatus: OrderStatus) => {
      // Ô chọn nằm ngay trong bảng: lỡ tay chọn nhầm dòng là đơn đổi trạng thái, mà máy trạng
      // thái chỉ đi tới, không có bước quay lại
      const confirmed = await confirmRef.current({
        title: `Chuyển đơn ${order.code} sang "${ORDER_STATUS_LABEL[nextStatus]}"?`,
        description:
          nextStatus === "completed" && order.paymentMethod === "cod"
            ? "Đơn hoàn tất không quay lại được bước trước. Đơn COD sẽ được ghi là đã thu tiền."
            : "Trạng thái đơn chỉ đi tới, không quay lại được bước trước.",
        okText: "Chuyển trạng thái",
      });
      if (!confirmed) return;
      setUpdatingOrderId(order.id);
      try {
        const updated = await updateOrderStatus(order.id, {
          status: nextStatus,
        });
        setRows((current) =>
          current.map((item) => (item.id === updated.id ? updated : item)),
        );
        message.success(
          `Đã chuyển ${order.code} sang \"${ORDER_STATUS_LABEL[updated.status]}\"`,
        );
      } catch (error) {
        message.error(
          error instanceof Error
            ? error.message
            : "Không cập nhật được trạng thái đơn",
        );
      } finally {
        setUpdatingOrderId(undefined);
      }
    },
    [message],
  );

  const columns = useMemo<ColumnsType<Order>>(() => {
    // Mũi tên sắp xếp của bảng đi theo URL. Để bảng tự giữ thì mở link có `?sort=total`
    // bảng vẫn chỉ vào "Ngày đặt", và lần đổi trang kế tiếp ghi đè sắp xếp trên URL
    const sortOrderOf = (field: string) =>
      sort.sortBy !== field ? null : sort.sortOrder === "ASC" ? "ascend" : "descend";

    return [
      {
        title: "Mã đơn",
        dataIndex: "code",
        fixed: "left",
        // Mã đơn dạng `DH20261017-XXXXXX` — không cho xuống dòng giữa mã
        width: 200,
        render: (code: string, record) => (
          <div className="flex flex-col items-start gap-1">
            <Link
              href={routes.orders.detail(record.id)}
              className="font-semibold whitespace-nowrap"
            >
              {code}
            </Link>
            {record.channel === "in_store" && <InStoreChannelTag />}
          </div>
        ),
      },
      {
        title: "Khách hàng",
        dataIndex: "customerName",
        width: 200,
        render: (name: string, record) => (
          <div className="min-w-0">
            <div className="truncate">{name}</div>
            <div className="text-muted text-xs">{record.customerPhone}</div>
          </div>
        ),
      },
      {
        title: "Số SP",
        key: "itemCount",
        width: 80,
        align: "right",
        render: (_, record) => record.items.length,
      },
      {
        title: "Tổng tiền",
        dataIndex: "total",
        width: 150,
        align: "right",
        sorter: true,
        sortOrder: sortOrderOf("total"),
        render: (value: number) => (
          <span className="font-semibold">{formatCurrency(value)}</span>
        ),
      },
      {
        title: "Nguồn",
        dataIndex: "source",
        width: 130,
        render: (source: OrderSource) => ORDER_SOURCE_LABEL[source],
      },
      {
        title: "Thanh toán",
        dataIndex: "paymentMethod",
        width: 160,
        render: (method: PaymentMethod) => PAYMENT_METHOD_LABEL[method],
      },
      {
        title: "TT thanh toán",
        dataIndex: "paymentStatus",
        width: 140,
        align: "center",
        render: (_status: PaymentStatus, record) => <OrderPaymentTag order={record} />,
      },
      {
        title: "Trạng thái",
        dataIndex: "status",
        width: 190,
        align: "center",
        render: (status: OrderStatus, record) => {
          // Cancellation requires a reason, so it remains a deliberate action in detail view.
          const quickTransitions = ORDER_STATUS_TRANSITIONS[status].filter(
            (nextStatus) => nextStatus !== "cancelled",
          );

          if (quickTransitions.length === 0)
            return <OrderStatusTag status={status} />;

          return (
            <Select
              size="small"
              value={status}
              loading={updatingOrderId === record.id}
              disabled={updatingOrderId !== undefined}
              options={[
                {
                  value: status,
                  label: ORDER_STATUS_LABEL[status],
                  disabled: true,
                },
                ...quickTransitions.map((value) => ({
                  value,
                  label: `→ ${ORDER_STATUS_LABEL[value]}`,
                })),
              ]}
              onChange={(nextStatus: OrderStatus) =>
                void updateStatusQuickly(record, nextStatus)
              }
              className={`order-status-select order-status-select--${status} min-w-40 text-left`}
            />
          );
        },
      },
      {
        title: "Ngày đặt",
        dataIndex: "createdAt",
        width: 150,
        sorter: true,
        sortOrder: sortOrderOf("createdAt"),
        render: (value: string) => dayjs(value).format("DD/MM/YYYY HH:mm"),
      },
      {
        title: "",
        key: "actions",
        width: 88,
        align: "center",
        fixed: "right",
        render: (_, record) => (
          <div className="flex items-center justify-center">
            <OrderInvoiceButton orderId={record.id} iconOnly />
            <Tooltip title="Xem chi tiết">
              <Link href={routes.orders.detail(record.id)}>
                <Button type="text" size="small" icon={<Eye size={16} />} />
              </Link>
            </Tooltip>
          </div>
        ),
      },
    ];
  }, [sort.sortBy, sort.sortOrder, updateStatusQuickly, updatingOrderId]);

  const search = () => {
    write(searchParamsFromOrderListQuery({ ...applied, filters, page: 1 }));
  };

  const reset = () => {
    const next = initialOrderFilters();
    setFilters(next);
    write(
      searchParamsFromOrderListQuery({
        filters: next,
        sort: DEFAULT_SORT,
        page: 1,
        pageSize: DEFAULT_PAGE_SIZE,
      }),
    );
  };

  const onTableChange = (
    _pagination: unknown,
    _filters: unknown,
    sorter: SorterResult<Order> | SorterResult<Order>[],
  ) => {
    const single = Array.isArray(sorter) ? sorter[0] : sorter;
    const next: OrderSort = single?.order
      ? {
          sortBy: String(single.field ?? DEFAULT_SORT.sortBy),
          sortOrder: single.order === "ascend" ? "ASC" : "DESC",
        }
      : DEFAULT_SORT;

    // Bảng gọi hàm này cả khi chỉ đổi trang; lúc đó sắp xếp không đổi thì không ghi URL
    if (sort.sortBy === next.sortBy && sort.sortOrder === next.sortOrder) return;
    write(searchParamsFromOrderListQuery({ ...applied, sort: next }));
  };

  return (
    <>
      <PageHeader
        title="Quản lý đơn hàng"
        description="Theo dõi và xử lý đơn hàng của khách"
      />

      <SearchFilterBar onSearch={search} onReset={reset} loading={loading}>
        <FormItemLayout label="Mã đơn / khách hàng">
          <Input
            allowClear
            placeholder="Mã đơn, tên, email hoặc SĐT"
            value={filters.keyword}
            onChange={(event) =>
              setFilters((current) => ({
                ...current,
                keyword: event.target.value,
              }))
            }
          />
        </FormItemLayout>

        <FormItemLayout label="Trạng thái">
          <Select
            allowClear
            placeholder="Tất cả trạng thái"
            options={STATUS_OPTIONS}
            value={filters.status}
            onChange={(status) =>
              setFilters((current) => ({ ...current, status }))
            }
            className="w-full"
          />
        </FormItemLayout>

        <FormItemLayout label="TT thanh toán">
          <Select
            allowClear
            placeholder="Tất cả"
            options={PAYMENT_STATUS_OPTIONS}
            value={filters.paymentStatus}
            onChange={(paymentStatus) =>
              setFilters((current) => ({ ...current, paymentStatus }))
            }
            className="w-full"
          />
        </FormItemLayout>

        <FormItemLayout label="Hình thức thanh toán">
          <Select
            allowClear
            placeholder="Tất cả hình thức"
            options={PAYMENT_OPTIONS}
            value={filters.paymentMethod}
            onChange={(paymentMethod) =>
              setFilters((current) => ({ ...current, paymentMethod }))
            }
            className="w-full"
          />
        </FormItemLayout>

        <FormItemLayout label="Nguồn đơn">
          <Select
            allowClear
            placeholder="Tất cả nguồn"
            options={SOURCE_OPTIONS}
            value={filters.source}
            onChange={(source) =>
              setFilters((current) => ({ ...current, source }))
            }
            className="w-full"
          />
        </FormItemLayout>

        <DatePickerPresetRange
          allowAll
          label="Ngày đặt hàng"
          value={filters.dateRange}
          onChange={(dateRange) =>
            setFilters((current) => ({ ...current, dateRange }))
          }
        />
      </SearchFilterBar>

      <DataTable<Order>
        rowKey="id"
        columns={columns}
        dataSource={rows}
        loading={loading}
        onChange={onTableChange}
        pagination={{
          current: page,
          pageSize,
          total,
          onChange: (nextPage, nextPageSize) =>
            write(
              searchParamsFromOrderListQuery({
                ...applied,
                page: nextPage,
                pageSize: nextPageSize,
              }),
            ),
        }}
      />
    </>
  );
}
