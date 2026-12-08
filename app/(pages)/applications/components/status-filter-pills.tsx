"use client";

import type { StatusCounts } from "@/lib/applications/list-query";
import { StatusKind } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { useEffect, useRef, useState } from "react";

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
  // The row scrolls sideways with its scrollbar hidden, so an edge fades out
  // while more pills are hidden past it.
  const rowRef = useRef<HTMLDivElement>(null);
  const [hiddenSides, setHiddenSides] = useState({ start: false, end: false });

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const measure = () => {
      const start = row.scrollLeft > 1;
      const end = row.scrollLeft + row.clientWidth < row.scrollWidth - 1;
      setHiddenSides((prev) =>
        prev.start === start && prev.end === end ? prev : { start, end },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    row.addEventListener("scroll", measure, { passive: true });
    return () => {
      observer.disconnect();
      row.removeEventListener("scroll", measure);
    };
  }, []);

  const fadeMask =
    hiddenSides.start || hiddenSides.end
      ? `linear-gradient(to right, ${hiddenSides.start ? "transparent, black 2rem" : "black"}, ${hiddenSides.end ? "black calc(100% - 2rem), transparent" : "black"})`
      : undefined;

  return (
    <div
      ref={rowRef}
      style={{ maskImage: fadeMask, WebkitMaskImage: fadeMask }}
      className="w-full flex items-center gap-1 overflow-x-auto border-b border-border [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
    >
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
