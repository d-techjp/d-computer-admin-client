"use client";

import { useState } from "react";
import { Button, Empty, Input, Spin } from "antd";
import { Plus, Search } from "lucide-react";

import { cn } from "@/lib/utils";
import type { ProductAttribute } from "@/types/attribute";

/** Cột trái: danh sách thuộc tính có ô tìm, bấm một dòng để mở chi tiết bên phải */
export function AttributeListPanel({
  attributes,
  loading,
  selectedId,
  onSelect,
  onCreate,
}: {
  attributes: ProductAttribute[];
  loading: boolean;
  selectedId?: string;
  onSelect: (id: string) => void;
  onCreate: () => void;
}) {
  const [keyword, setKeyword] = useState("");
  const term = keyword.trim().toLowerCase();
  const visible = term
    ? attributes.filter(
        (item) =>
          item.name.toLowerCase().includes(term) || item.code.toLowerCase().includes(term),
      )
    : attributes;

  return (
    <section className="bg-card border-line shadow-card flex min-h-0 flex-col rounded-lg border">
      <div className="border-line flex items-center gap-2 border-b p-3">
        <Input
          allowClear
          placeholder="Tìm thuộc tính"
          prefix={<Search size={14} className="text-muted" />}
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
        />
        <Button type="primary" icon={<Plus size={16} />} onClick={onCreate}>
          Thêm
        </Button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-2">
        {loading ? (
          <div className="flex justify-center py-8">
            <Spin />
          </div>
        ) : visible.length === 0 ? (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Không có thuộc tính" />
        ) : (
          <ul className="m-0 list-none space-y-1 p-0">
            {visible.map((item) => {
              const active = item.id === selectedId;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onSelect(item.id)}
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-3 rounded-md border-0 px-3 py-2 text-left transition-colors",
                      active ? "bg-brand-soft" : "hover:bg-row-hover bg-transparent",
                    )}
                  >
                    <div className="min-w-0 flex-1">
                      <div
                        className={cn("truncate font-medium", active ? "text-brand" : "text-fg")}
                      >
                        {item.name}
                      </div>
                      <div className="text-muted truncate text-xs">{item.code}</div>
                    </div>
                    <span className="text-muted shrink-0 text-xs">{item.values.length}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
