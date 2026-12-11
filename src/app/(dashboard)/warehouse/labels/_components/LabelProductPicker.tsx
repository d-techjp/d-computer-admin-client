"use client";

import { useMemo, useRef } from "react";
import { App, Button, Card, Checkbox, Input, type InputRef, Tag } from "antd";
import type { ColumnsType } from "antd/es/table";
import { ListPlus, ScanLine } from "lucide-react";

import { CategoryTreeSelect } from "@/components/common/CategoryTreeSelect";
import { DataTable } from "@/components/common/DataTable";
import { cn, formatCurrency, formatNumber } from "@/lib/utils";
import type { InventoryStockItem } from "@/types/inventory";
import type { LabelLine, ScannedVariant } from "@/types/label";

import { LabelCopiesStepper } from "./LabelCopiesStepper";
import { useFillViewportHeight } from "./useFillViewportHeight";
import { useLabelProductList } from "./useLabelProductList";
import { VariantThumb } from "./VariantThumb";

/** Dòng tiêu đề bảng + phân trang + padding đáy thẻ và đáy trang, nằm ngoài vùng cuộn */
const TABLE_CHROME_HEIGHT = 170;

interface LabelProductPickerProps {
  lines: LabelLine[];
  adding: boolean;
  /** Thêm đúng mã quét/gõ; `null` = không có mã nào khớp chính xác */
  onAddByCode: (code: string) => Promise<ScannedVariant | null>;
  onAddItems: (items: InventoryStockItem[]) => Promise<void>;
  onCopiesChange: (variantId: string, copies: number) => void;
  onRemove: (variantId: string) => void;
}

/**
 * Một chỗ duy nhất để đưa hàng vào danh sách tem. Ô trên cùng vừa là ô quét (máy
 * quét "gõ" mã rồi Enter → thêm ngay) vừa là ô tìm (gõ dở thì lọc bảng bên dưới).
 * Bảng thêm một chạm: bấm dòng = +1 tem, chỉnh số tem ngay tại dòng — không còn
 * bước tick rồi mới bấm "Thêm vào danh sách".
 */
export function LabelProductPicker({
  lines,
  adding,
  onAddByCode,
  onAddItems,
  onCopiesChange,
  onRemove,
}: LabelProductPickerProps) {
  const { message } = App.useApp();
  const list = useLabelProductList();
  const inputRef = useRef<InputRef>(null);
  const [tableRef, tableHeight] =
    useFillViewportHeight<HTMLDivElement>(TABLE_CHROME_HEIGHT);

  const copiesById = useMemo(
    () => new Map(lines.map((line) => [line.variant.variantId, line.copies])),
    [lines],
  );
  const notQueued = list.rows.filter((row) => !copiesById.has(row.variantId));

  const addOne = (row: InventoryStockItem) => {
    const copies = copiesById.get(row.variantId);
    if (copies) onCopiesChange(row.variantId, copies + 1);
    else void onAddItems([row]);
  };

  const submitCode = async () => {
    const variant = await onAddByCode(list.keyword);
    if (variant) {
      message.success({ content: `Đã thêm tem ${variant.sku}`, duration: 1.5 });
      list.setKeyword("");
    }
    // Giữ focus ở ô quét để quét liên tục món tiếp theo
    inputRef.current?.focus();
  };

  const columns: ColumnsType<InventoryStockItem> = [
    {
      title: "Sản phẩm",
      key: "product",
      render: (_, row) => (
        <div className="flex items-center gap-3">
          <VariantThumb src={row.thumbnail} size={44} />
          <div className="min-w-0 break-words">
            <div className="font-medium">{row.productName}</div>
            {row.variantName && row.variantName !== row.productName && (
              <div className="text-muted text-xs">{row.variantName}</div>
            )}
            <div className="flex items-center gap-2">
              <span className="text-muted font-mono text-xs">{row.sku}</span>
              {!row.sellable && (
                <Tag color="warning" className="m-0">
                  Ngừng bán
                </Tag>
              )}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: "Giá",
      key: "price",
      align: "right",
      width: 110,
      render: (_, row) =>
        row.price === undefined ? "—" : formatCurrency(row.price),
    },
    {
      title: "Tồn",
      key: "stock",
      align: "right",
      width: 70,
      render: (_, row) => (
        <span
          className={cn(row.trackInventory && row.stock <= 0 && "text-danger")}
        >
          {row.trackInventory ? formatNumber(row.stock) : "—"}
        </span>
      ),
    },
    {
      title: "Số tem",
      key: "copies",
      align: "center",
      width: 130,
      fixed: "right",
      // Chặn nổi bọt: bấm trong ô này không được tính thêm là "bấm cả dòng"
      onCell: () => ({ onClick: (event) => event.stopPropagation() }),
      render: (_, row) => (
        <LabelCopiesStepper
          copies={copiesById.get(row.variantId) ?? 0}
          onAdd={() => addOne(row)}
          onCopiesChange={(copies) => onCopiesChange(row.variantId, copies)}
          onRemove={() => onRemove(row.variantId)}
        />
      ),
    },
  ];

  return (
    <Card
      title="Thêm sản phẩm"
      extra={
        <Button
          icon={<ListPlus size={16} />}
          disabled={notQueued.length === 0}
          loading={adding}
          onClick={() => void onAddItems(notQueued)}
        >
          Thêm cả trang
          {notQueued.length > 0 && ` (${formatNumber(notQueued.length)})`}
        </Button>
      }
    >
      <div className="flex flex-col gap-3">
        <Input
          ref={inputRef}
          autoFocus
          allowClear
          size="large"
          prefix={<ScanLine size={18} className="text-muted" />}
          placeholder="Quét mã, hoặc gõ tên / SKU để tìm"
          value={list.keyword}
          onChange={(event) => list.setKeyword(event.target.value)}
          onPressEnter={() => void submitCode()}
        />
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <CategoryTreeSelect
            className="sm:w-72"
            onChange={list.setCategoryIds}
          />
          <Checkbox
            checked={list.inStockOnly}
            onChange={(event) => list.setInStockOnly(event.target.checked)}
          >
            Chỉ hàng còn tồn
          </Checkbox>
          <span className="text-muted ml-auto text-xs">
            Enter: thêm đúng mã vừa quét · Bấm vào dòng: +1 tem
          </span>
        </div>
        <div ref={tableRef}>
          <DataTable<InventoryStockItem>
            rowKey="variantId"
            columns={columns}
            dataSource={list.rows}
            loading={list.loading}
            emptyText="Không có sản phẩm phù hợp"
            // Cuộn dọc trong bảng, cao vừa tới đáy màn hình: cột danh sách tem bên phải
            // vẫn nằm trong tầm mắt mà không để trống khoảng nào bên dưới.
            // `x` là số (không phải "max-content"): bảng luôn vừa khung, tên dài tự
            // xuống dòng thay vì đẩy cột Giá / Tồn / Số tem ra ngoài; chỉ màn rất hẹp
            // mới cuộn ngang, khi đó cột Số tem vẫn ghim bên phải.
            scroll={{ x: 560, y: tableHeight }}
            onRow={(row) => ({
              onClick: () => addOne(row),
              className: "cursor-pointer",
            })}
            pagination={{
              current: list.page,
              pageSize: list.pageSize,
              total: list.total,
              onChange: list.setPagination,
            }}
          />
        </div>
      </div>
    </Card>
  );
}
