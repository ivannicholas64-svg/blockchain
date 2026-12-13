import { CheckCircle2, AlertTriangle, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { BatchStatus } from "@/lib/certichain";

const MAP = {
  valid: { label: "Terverifikasi", Icon: CheckCircle2, cls: "bg-success/15 text-success border-success/30" },
  palsu: { label: "Terindikasi Palsu", Icon: AlertTriangle, cls: "bg-destructive/12 text-destructive border-destructive/30" },
  menunggu: { label: "Menunggu Peninjauan", Icon: Clock, cls: "bg-warning/20 text-warning-foreground border-warning/40" },
};

export function StatusBadge({ status, className }: { status: BatchStatus; className?: string }) {
  const { label, Icon, cls } = MAP[status];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", cls, className)}>
      <Icon className="h-3.5 w-3.5" /> {label}
    </span>
  );
}
