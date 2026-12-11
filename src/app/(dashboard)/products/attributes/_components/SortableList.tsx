"use client";

import type { ReactNode } from "react";
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * Danh sách dọc kéo-thả đổi thứ tự (giá trị thuộc tính, bộ lọc của danh mục).
 * Chỉ tay cầm mới kéo được: thân dòng còn ô nhập / nút, gắn listener cả dòng thì
 * mọi cú bấm vào ô nhập đều thành thao tác kéo.
 */
export function SortableList<T>({
  items,
  getId,
  onReorder,
  renderItem,
  disabled,
}: {
  items: T[];
  getId: (item: T) => string;
  /** Vị trí cũ → vị trí mới; trang tự `arrayMove` và lưu */
  onReorder: (from: number, to: number) => void;
  renderItem: (item: T, index: number) => ReactNode;
  disabled?: boolean;
}) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = items.map(getId);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={({ active, over }) => {
        if (!over || active.id === over.id) return;
        const from = ids.indexOf(String(active.id));
        const to = ids.indexOf(String(over.id));
        if (from !== -1 && to !== -1) onReorder(from, to);
      }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <div className="space-y-1.5">
          {items.map((item, index) => (
            <SortableItem key={ids[index]} id={ids[index]} disabled={disabled}>
              {renderItem(item, index)}
            </SortableItem>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

function SortableItem({
  id,
  disabled,
  children,
}: {
  id: string;
  disabled?: boolean;
  children: ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn(
        "bg-card border-line flex items-center gap-2 rounded-md border px-2 py-1.5",
        isDragging && "relative z-10 shadow-md ring-1 ring-brand/20",
      )}
      {...attributes}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        disabled={disabled}
        aria-label="Kéo để đổi thứ tự"
        className="text-muted hover:text-fg flex shrink-0 cursor-grab items-center rounded border-0 bg-transparent p-1 active:cursor-grabbing disabled:cursor-default disabled:opacity-40"
        {...listeners}
      >
        <GripVertical size={16} />
      </button>
      <div className="flex min-w-0 flex-1 items-center gap-2">{children}</div>
    </div>
  );
}
