"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { App, Button, Input, Popconfirm, Space, Tooltip } from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import { Copy, Pencil, Plus, Trash2 } from "lucide-react";

import { DataTable } from "@/components/common/DataTable";
import { OrderStatusTag } from "@/components/common/StatusTag";
import { PageHeader } from "@/components/common/PageHeader";
import { FormItemLayout } from "@/components/form/FormItemLayout";
import { SearchFilterBar } from "@/components/form/SearchFilterBar";
import routes from "@/config/routes";
import { deletePcBuild, duplicatePcBuild, listPcBuilds } from "@/lib/api/pcBuilds";
import { formatCurrency, formatNumber } from "@/lib/utils";
import { DEFAULT_PAGE_SIZE } from "@/types/common";
import type { PcBuild } from "@/types/pcBuild";

export default function PcBuildsPage() {
  const { message } = App.useApp();
  const router = useRouter();
  const [rows, setRows] = useState<PcBuild[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState("");
  const [appliedKeyword, setAppliedKeyword] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(DEFAULT_PAGE_SIZE);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      const response = await listPcBuilds({
        page,
        limit: pageSize,
        search: appliedKeyword || undefined,
        sortBy: "createdAt",
        sortOrder: "DESC",
      });
      setRows(response.data);
      setTotal(response.total);
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Không tải được danh sách cấu hình");
    } finally {
      setLoading(false);
    }
  }, [appliedKeyword, message, page, pageSize]);

  useEffect(() => {
    queueMicrotask(() => void loadRows());
  }, [loadRows]);

  const handleDuplicate = useCallback(
    async (record: PcBuild) => {
      setBusyId(record.id);
      try {
        const copy = await duplicatePcBuild(record.id);
        message.success(`Đã nhân bản thành ${copy.code}`);
        router.push(routes.pcBuilds.detail(copy.id));
      } catch (error) {
        message.error(error instanceof Error ? error.message : "Không nhân bản được");
      } finally {
        setBusyId(null);
      }
    },
    [message, router],
  );

  const handleDelete = useCallback(
    async (record: PcBuild) => {
      try {
        await deletePcBuild(record.id);
        message.success("Đã xoá cấu hình");
        await loadRows();
      } catch (error) {
        message.error(error instanceof Error ? error.message : "Không xoá được cấu hình");
      }
    },
    [loadRows, message],
  );

  const columns = useMemo<ColumnsType<PcBuild>>(
    () => [
      {
        title: "Cấu hình",
        key: "name",
        width: 320,
        render: (_, record) => (
          <div className="min-w-0">
            <Link href={routes.pcBuilds.detail(record.id)} className="line-clamp-1 font-semibold">
              {record.name}
            </Link>
            <div className="text-muted font-mono text-xs">{record.code}</div>
          </div>
        ),
      },
      {
        title: "Khách hàng",
        key: "customer",
        width: 200,
        render: (_, record) =>
          record.customerName || record.customerPhone ? (
            <div className="min-w-0">
              <div className="truncate">{record.customerName || "—"}</div>
              <div className="text-muted text-xs">{record.customerPhone}</div>
            </div>
          ) : (
            <span className="text-muted">Khách vãng lai</span>
          ),
      },
      {
        title: "Linh kiện",
        dataIndex: "itemCount",
        width: 100,
        align: "center",
        render: (count: number) => formatNumber(count),
      },
      {
        title: "Tổng (税込)",
        dataIndex: "total",
        width: 140,
        align: "right",
        render: (value: number) => <span className="font-semibold">{formatCurrency(value)}</span>,
      },
      {
        title: "Đơn hàng",
        key: "order",
        width: 170,
        // Mới nhất trước: hiện đơn gần nhất + tổng số đơn của cấu hình
        render: (_, record) => {
          const [latest] = record.orders;
          if (!latest) return <span className="text-muted">—</span>;
          return (
            <div className="flex flex-col items-start gap-1">
              <Space size={4}>
                <Link href={routes.orders.detail(latest.id)}>{latest.code}</Link>
                {record.orders.length > 1 && (
                  <span className="text-muted text-xs">+{record.orders.length - 1} đơn</span>
                )}
              </Space>
              <OrderStatusTag status={latest.status} />
            </div>
          );
        },
      },
      {
        title: "Người tạo",
        key: "createdBy",
        width: 170,
        render: (_, record) => (
          <div>
            <div className="truncate">{record.createdByName ?? "—"}</div>
            <div className="text-muted text-xs">
              {dayjs(record.createdAt).format("DD/MM/YYYY HH:mm")}
            </div>
          </div>
        ),
      },
      {
        title: "Thao tác",
        key: "actions",
        width: 140,
        align: "center",
        fixed: "right",
        render: (_, record) => (
          <Space size="small">
            <Tooltip title="Sửa">
              <Link href={routes.pcBuilds.detail(record.id)}>
                <Button type="text" size="small" icon={<Pencil size={16} />} />
              </Link>
            </Tooltip>
            <Tooltip title="Nhân bản (giá hiện tại, số 請求書 mới)">
              <Button
                type="text"
                size="small"
                loading={busyId === record.id}
                icon={<Copy size={16} />}
                onClick={() => void handleDuplicate(record)}
              />
            </Tooltip>
            <Popconfirm
              title="Xoá cấu hình này?"
              okText="Xoá"
              cancelText="Huỷ"
              okButtonProps={{ danger: true }}
              onConfirm={() => handleDelete(record)}
            >
              <Tooltip title="Xoá">
                <Button type="text" size="small" danger icon={<Trash2 size={16} />} />
              </Tooltip>
            </Popconfirm>
          </Space>
        ),
      },
    ],
    [busyId, handleDelete, handleDuplicate],
  );

  return (
    <>
      <PageHeader
        title="Build PC"
        description="Cấu hình PC soạn tại quầy theo từng khách — linh kiện + phí lắp ráp, in 請求書 A4"
        extra={
          <Link href={routes.pcBuilds.new}>
            <Button type="primary" icon={<Plus size={16} />}>
              Tạo cấu hình
            </Button>
          </Link>
        }
      />

      <SearchFilterBar
        onSearch={() => {
          setPage(1);
          setAppliedKeyword(keyword.trim());
        }}
        onReset={() => {
          setPage(1);
          setKeyword("");
          setAppliedKeyword("");
        }}
        loading={loading}
      >
        <FormItemLayout label="Tìm kiếm">
          <Input
            allowClear
            placeholder="Số 請求書, tên cấu hình, tên hoặc SĐT khách"
            value={keyword}
            onChange={(event) => setKeyword(event.target.value)}
          />
        </FormItemLayout>
      </SearchFilterBar>

      <DataTable<PcBuild>
        rowKey="id"
        columns={columns}
        dataSource={rows}
        loading={loading}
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
    </>
  );
}
