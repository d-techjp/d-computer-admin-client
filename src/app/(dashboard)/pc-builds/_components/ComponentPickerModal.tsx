"use client";

import { Button, Empty, Input, Modal, Pagination, Select, Spin } from "antd";
import { Search } from "lucide-react";

import {
  COMPONENT_SORT_OPTIONS,
  type PcBuildComponentRow,
  type PcBuildSlotInfo,
} from "@/types/pcBuild";

import { ComponentFilters } from "./ComponentFilters";
import { ComponentRow } from "./ComponentRow";
import { useComponentSearch } from "./useComponentSearch";

/**
 * Chọn linh kiện cho một nhóm kiểu "refinement search": bộ lọc hãng/thuộc tính
 * bên trái kèm số đếm, danh sách biến thể bên phải. Thêm xong vẫn mở để chọn
 * tiếp (vd. 2 thanh RAM khác loại); đóng bằng nút X.
 */
export function ComponentPickerModal({
  slot,
  pickedVariantIds,
  onClose,
  onPick,
}: {
  /** `undefined` = đóng */
  slot?: PcBuildSlotInfo;
  pickedVariantIds: string[];
  onClose: () => void;
  onPick: (row: PcBuildComponentRow) => void;
}) {
  const search = useComponentSearch(slot?.slot);
  const { result, filters } = search;
  const picked = new Set(pickedVariantIds);

  return (
    <Modal
      open={!!slot}
      title={`Chọn ${slot?.label ?? "linh kiện"}`}
      onCancel={onClose}
      footer={null}
      width={1180}
      destroyOnHidden
      styles={{ body: { paddingTop: 8 } }}
    >
      <Input
        allowClear
        size="large"
        value={search.keyword}
        prefix={<Search size={18} className="text-muted" />}
        placeholder="Bạn cần tìm linh kiện gì? (tên hoặc SKU)"
        onChange={(event) => search.setKeyword(event.target.value)}
      />

      <div className="mt-4 grid grid-cols-[260px_1fr] gap-4">
        <aside className="border-line max-h-[65vh] overflow-y-auto border-r pr-4">
          <ComponentFilters
            brands={result.brands}
            attributes={result.attributes}
            onToggleBrand={search.toggleBrand}
            onToggleValue={search.toggleValue}
          />
        </aside>

        <section className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span>Sắp xếp:</span>
            <Select
              className="w-44"
              value={filters.sort}
              options={COMPONENT_SORT_OPTIONS}
              onChange={search.setSort}
            />
            <Button
              type={filters.inStock ? "primary" : "default"}
              onClick={() => search.setInStock(!filters.inStock)}
            >
              Còn hàng
            </Button>
            {search.hasFilters && (
              <Button danger onClick={search.clear}>
                Xoá bộ lọc
              </Button>
            )}
            <span className="text-muted ml-auto text-sm">{result.total} kết quả</span>
          </div>

          <Spin spinning={search.loading}>
            <div className="max-h-[58vh] min-h-48 overflow-y-auto pr-1">
              {result.items.length === 0 && !search.loading ? (
                <Empty className="py-10" description="Không có linh kiện phù hợp" />
              ) : (
                result.items.map((row) => (
                  <ComponentRow
                    key={row.variantId}
                    row={row}
                    picked={picked.has(row.variantId)}
                    onPick={() => onPick(row)}
                  />
                ))
              )}
            </div>
          </Spin>

          {result.total > search.pageSize && (
            <Pagination
              className="mt-3 flex justify-end"
              current={filters.page}
              pageSize={search.pageSize}
              total={result.total}
              showSizeChanger={false}
              onChange={search.setPage}
            />
          )}
        </section>
      </div>
    </Modal>
  );
}
