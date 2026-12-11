import type { LucideIcon } from "lucide-react";

interface FormSectionProps {
  icon: LucideIcon;
  title: string;
  description: string;
  children: React.ReactNode;
}

/** Một nhóm field có tiêu đề rõ ràng — tách hẳn khỏi label của từng field */
export function FormSection({
  icon: Icon,
  title,
  description,
  children,
}: FormSectionProps) {
  return (
    <section className="border-line bg-card rounded-lg border">
      <header className="border-line flex items-start gap-3 border-b px-4 py-3">
        <span className="bg-brand-soft text-brand flex h-8 w-8 shrink-0 items-center justify-center rounded-md">
          <Icon size={16} />
        </span>
        <div className="min-w-0">
          <h4 className="text-fg text-sm font-semibold leading-5">{title}</h4>
          <p className="text-muted text-xs leading-4">{description}</p>
        </div>
      </header>
      <div className="space-y-4 p-4">{children}</div>
    </section>
  );
}
