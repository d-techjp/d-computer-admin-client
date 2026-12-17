"use client";

import { useCallback, useEffect, useState } from "react";
import { App, Button, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import dayjs from "dayjs";
import { Plus } from "lucide-react";

import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { DataTable } from "@/components/common/DataTable";
import { PageHeader } from "@/components/common/PageHeader";
import { ApiKeyStatusTag } from "@/components/common/StatusTag";
import { listApiKeys, revokeApiKey } from "@/lib/api/apiKeys";
import type { ApiKey, CreatedApiKey } from "@/types/apiKey";

import { CreateApiKeyModal } from "./_components/CreateApiKeyModal";
import { NewKeyModal } from "./_components/NewKeyModal";

const formatTime = (value?: string) =>
  value ? dayjs(value).format("DD/MM/YYYY HH:mm") : "—";

/** Cài đặt → Kết nối API: key cho phần mềm ở shop. */
export default function ApiKeysPage() {
  const { message } = App.useApp();
  const confirm = useConfirmDialog();
  const [rows, setRows] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [createdKey, setCreatedKey] = useState<CreatedApiKey | null>(null);

  const loadRows = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await listApiKeys());
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Không tải được danh sách key");
    } finally {
      setLoading(false);
    }
  }, [message]);

  useEffect(() => {
    queueMicrotask(() => void loadRows());
  }, [loadRows]);

  const handleCreated = (apiKey: CreatedApiKey) => {
    setCreating(false);
    setCreatedKey(apiKey);
    void loadRows();
  };

  const handleRevoke = async (record: ApiKey) => {
    const accepted = await confirm({
      title: `Thu hồi key "${record.name}"?`,
      description:
        "Phần mềm đang dùng key này sẽ mất kết nối ngay. Không khôi phục được, muốn dùng tiếp phải tạo key mới.",
      okText: "Thu hồi",
      danger: true,
    });
    if (!accepted) return;

    try {
      await revokeApiKey(record.id);
      message.success("Đã thu hồi key");
      await loadRows();
    } catch (error) {
      message.error(error instanceof Error ? error.message : "Không thu hồi được key");
    }
  };

  const columns: ColumnsType<ApiKey> = [
    { title: "Tên", dataIndex: "name", width: 160 },
    {
      title: "Key",
      dataIndex: "prefix",
      width: 160,
      render: (value: string) => <span className="font-mono">{value}…</span>,
    },
    {
      title: "Quyền",
      dataIndex: "canWrite",
      width: 110,
      render: (canWrite: boolean) => (
        <Tag color={canWrite ? "orange" : "default"} className="m-0">
          {canWrite ? "Đọc và ghi" : "Chỉ đọc"}
        </Tag>
      ),
    },
    {
      title: "Trạng thái",
      dataIndex: "status",
      width: 120,
      render: (_, record) => <ApiKeyStatusTag status={record.status} />,
    },
    {
      title: "Dùng gần nhất",
      dataIndex: "lastUsedAt",
      width: 150,
      render: (_, record) => (
        <div>
          <div>{record.lastUsedAt ? formatTime(record.lastUsedAt) : "Chưa dùng"}</div>
          {record.lastUsedIp && (
            <div className="text-muted text-xs">IP {record.lastUsedIp}</div>
          )}
        </div>
      ),
    },
    {
      title: "Hết hạn",
      dataIndex: "expiresAt",
      width: 140,
      render: (value?: string) => (value ? formatTime(value) : "Không hết hạn"),
    },
    {
      title: "Người tạo",
      dataIndex: "createdByName",
      width: 160,
      render: (value: string | undefined, record) => (
        <div>
          <div>{value ?? "—"}</div>
          <div className="text-muted text-xs">{formatTime(record.createdAt)}</div>
        </div>
      ),
    },
    {
      title: "Thao tác",
      key: "actions",
      width: 100,
      align: "center",
      render: (_, record) =>
        record.status === "active" ? (
          <Button type="text" size="small" danger onClick={() => void handleRevoke(record)}>
            Thu hồi
          </Button>
        ) : null,
    },
  ];

  return (
    <>
      <PageHeader
        title="Kết nối API"
        description="Key để phần mềm ở shop lấy đơn hàng, sản phẩm, tồn kho và đẩy hàng mới lên web"
        extra={
          <Button type="primary" icon={<Plus size={16} />} onClick={() => setCreating(true)}>
            Tạo key
          </Button>
        }
      />

      <DataTable<ApiKey>
        rowKey="id"
        columns={columns}
        dataSource={rows}
        loading={loading}
        pagination={false}
        emptyText="Chưa có key nào"
      />

      <CreateApiKeyModal
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={handleCreated}
      />
      <NewKeyModal apiKey={createdKey} onClose={() => setCreatedKey(null)} />
    </>
  );
}
