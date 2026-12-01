"use client";

import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { ExternalLink } from "lucide-react";
import { getStatusDisplay, getStatusKind, isStandardStatus, normalizeJobLink } from "@/lib/utils";
import { formatDate, parseISO } from "date-fns";
import { cn, formatPlatformLabel } from "@/lib/utils";
import { stageLabels, statusBadgeClasses } from "./status-badge-classes";


interface MobileCardItem {
  id?: string;
  role_name: string;
  company_name: string;
  date_applied: string;
  link: string;
  status: string;
  statusCategory?: string | null;
  location: string;
  platform?: string;
}

interface DataTableMobileCardProps {
  item: MobileCardItem;
  isSelected: boolean;
  onSelectRow: (item: MobileCardItem) => void;
  onToggleSelected: (selected: boolean) => void;
}

export function DataTableMobileCard({
  item,
  isSelected,
  onSelectRow,
  onToggleSelected,
}: DataTableMobileCardProps) {
  const kind = getStatusKind(item.status, item.statusCategory);
  const displayLabel = getStatusDisplay(item.status, item.statusCategory);
  const stage = stageLabels[kind];
  // Custom text like "Technical Screen" is detail within the stage
  const stageDetail =
    displayLabel &&
    !isStandardStatus(displayLabel) &&
    displayLabel.trim().toLowerCase() !== stage.toLowerCase()
      ? displayLabel
      : null;
  const formattedDate = item.date_applied
    ? formatDate(parseISO(item.date_applied), "MMM d, yyyy")
    : "";

  return (
    // The card is an article, not a button: the role title is the "open"
    // control, stretched over the card with an ::after overlay, so the
    // checkbox and job link stay separate controls above it.
    <Card
      aria-labelledby={`application-card-${item.id}`}
      className={cn(
        "relative p-3.5 sm:p-4 rounded-lg border shadow-none transition-colors select-none has-[[data-open-application]:focus-visible]:ring-2 has-[[data-open-application]:focus-visible]:ring-primary",
        isSelected
          ? "border-primary bg-primary/5"
          : "border-border bg-card",
      )}
    >
      <div className="flex items-start gap-3">
        {/* The ::before extends the checkbox's own label to a 44px target */}
        <Checkbox
          checked={isSelected}
          onCheckedChange={(checked) => onToggleSelected(!!checked)}
          aria-label={`Select ${item.role_name} at ${item.company_name}`}
          className="z-10 mt-0.5 shrink-0 before:absolute before:-inset-3.5 before:content-['']"
        />

        {/* Content & Metadata */}
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-start justify-between gap-2">
            <h2
              id={`application-card-${item.id}`}
              className="font-semibold text-sm sm:text-base text-foreground line-clamp-2 leading-snug"
            >
              <button
                type="button"
                data-open-application={item.id}
                onClick={() => onSelectRow(item)}
                className="text-left cursor-pointer focus-visible:outline-none after:absolute after:inset-0 after:rounded-lg after:content-['']"
              >
                {item.role_name}
              </button>
            </h2>
            <Badge
              variant="outline"
              className={`shrink-0 text-[11px] py-0.5 px-2 rounded-md ${statusBadgeClasses[kind]}`}
            >
              {stage}
            </Badge>
          </div>

          <p className="text-xs text-muted-foreground truncate">
            <span className="text-foreground">{item.company_name}</span>
            {item.location && ` · ${item.location}`}
          </p>

          {stageDetail && (
            <p className="text-xs text-muted-foreground truncate">
              {stageDetail}
            </p>
          )}

          <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1">
            <p className="min-w-0 truncate">
              {formattedDate}
              {item.platform && ` · ${formatPlatformLabel(item.platform)}`}
            </p>

            {normalizeJobLink(item.link) && (
              <a
                href={normalizeJobLink(item.link)!}
                target="_blank"
                rel="noopener noreferrer"
                className="relative z-10 h-11 w-11 -m-3 text-muted-foreground hover:text-foreground inline-flex items-center justify-center rounded-md hover:bg-accent/60 transition-colors"
                title="Open job posting"
                aria-label="Open original job posting (opens in new tab)"
              >
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
