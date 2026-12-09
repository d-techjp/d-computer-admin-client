import Image from "next/image";
import { ImageOff } from "lucide-react";

import { cn } from "@/lib/utils";

/** Ảnh vuông của một món; `px` là cạnh hiển thị. */
export function PosThumbnail({
  src,
  alt,
  px,
  className,
}: {
  src?: string;
  alt: string;
  px: number;
  className?: string;
}) {
  return (
    <div
      style={{ width: px, height: px }}
      className={cn(
        "bg-subtle border-line relative shrink-0 overflow-hidden rounded-md border",
        className,
      )}
    >
      {src ? (
        <Image
          src={src}
          alt={alt}
          fill
          unoptimized
          sizes={`${px}px`}
          className="object-cover"
        />
      ) : (
        <span className="text-muted flex h-full items-center justify-center">
          <ImageOff size={18} />
        </span>
      )}
    </div>
  );
}
