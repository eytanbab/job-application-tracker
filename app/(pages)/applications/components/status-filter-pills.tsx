"use client";

import type { StatusCounts } from "@/lib/applications/list-query";
import { StatusKind } from "@/lib/utils";
import { cn } from "@/lib/utils";

interface StatusFilterPillsProps {
  /** Application count per status across the whole account. */
  counts: StatusCounts;
  statusFilter?: string | null;
  onStatusFilterChange?: (filter: string | null) => void;
}

const PILL_OPTIONS: { id: StatusKind | "all"; label: string }[] = [
  { id: "all", label: "All" },
  { id: "saved", label: "Saved" },
  { id: "applied", label: "Applied" },
  { id: "review", label: "In Review" },
  { id: "interview", label: "Interviewing" },
  { id: "accepted", label: "Offers" },
  { id: "rejected", label: "Rejected" },
  { id: "ghosted", label: "Ghosted" },
];

export function StatusFilterPills({
  counts,
  statusFilter,
  onStatusFilterChange,
}: StatusFilterPillsProps) {
  return (
    <div className="w-full flex items-center gap-1 overflow-x-auto border-b border-border [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
      {PILL_OPTIONS.map((pill) => {
        const isActive =
          pill.id === "all"
            ? !statusFilter || statusFilter === "all"
            : statusFilter === pill.id;
        const count = counts[pill.id] ?? 0;

        return (
          <button
            key={pill.id}
            type="button"
            aria-pressed={isActive}
            onClick={() => {
              if (onStatusFilterChange) {
                if (pill.id === "all") {
                  onStatusFilterChange(null);
                } else {
                  onStatusFilterChange(isActive ? null : pill.id);
                }
              }
            }}
            className={cn(
              "-mb-px inline-flex items-center gap-1.5 px-2.5 py-2 border-b-2 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer select-none shrink-0",
              isActive
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            <span>{pill.label}</span>
            <span className="tabular-nums text-muted-foreground">{count}</span>
          </button>
        );
      })}
    </div>
  );
}
