import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export interface SideItem { key: string; label: string; icon: LucideIcon }

export function DashboardShell({ title, items, active, onChange, children }: { title: string; items: SideItem[]; active: string; onChange: (k: string) => void; children: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-6 lg:flex-row">
      <aside className="shrink-0 rounded-2xl bg-sidebar p-3 text-sidebar-foreground lg:sticky lg:top-20 lg:h-fit lg:w-60">
        <p className="px-3 pb-2 pt-1 text-xs font-semibold uppercase tracking-wider opacity-60">{title}</p>
        <nav className="flex gap-1 overflow-x-auto lg:flex-col">
          {items.map(({ key, label, icon: Icon }) => (
            <button key={key} onClick={() => onChange(key)} className={cn("flex items-center gap-2 whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors", active === key ? "bg-sidebar-primary text-sidebar-primary-foreground" : "hover:bg-sidebar-accent")}>
              <Icon className="h-4 w-4" /> {label}
            </button>
          ))}
        </nav>
      </aside>
      <main className="min-w-0 flex-1 space-y-6">{children}</main>
    </div>
  );
}
