import { Award, Medal, Trophy, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/** Vàng / bạc / đồng — màu chữ đủ đậm trên nền nhạt cùng tông ở cả sáng lẫn tối */
const PODIUM: Array<{ icon: LucideIcon; color: string; label: string }> = [
  { icon: Trophy, color: "#d99a00", label: "Hạng nhất" },
  { icon: Medal, color: "#8593a3", label: "Hạng nhì" },
  { icon: Award, color: "#b8733a", label: "Hạng ba" },
];

/**
 * Huy hiệu thứ hạng cho các bảng xếp hạng trên dashboard: top 3 là biểu tượng
 * vàng/bạc/đồng, từ hạng 4 chỉ còn con số mờ để không tranh chú ý với top đầu.
 */
export function RankBadge({ rank, className }: { rank: number; className?: string }) {
  const podium = PODIUM[rank - 1];
  const base = "flex size-8 shrink-0 items-center justify-center rounded-full";

  if (!podium) {
    return (
      <span className={cn(base, "text-muted text-xs font-semibold tabular-nums", className)}>
        {rank}
      </span>
    );
  }

  const Icon = podium.icon;
  return (
    <span
      role="img"
      aria-label={podium.label}
      title={podium.label}
      className={cn(base, className)}
      // Nền là chính màu huy hiệu ở độ trong suốt thấp — tự hợp với card sáng và tối
      style={{ color: podium.color, backgroundColor: `${podium.color}26` }}
    >
      <Icon size={17} strokeWidth={2.25} />
    </span>
  );
}
