"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  ExternalLink,
  MoreVertical,
  Pencil,
  Trash2,
  Eye,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  getStatusDisplay,
  getStatusKind,
  statusLabels,
  statusOptions,
  StatusKind,
  isStandardStatus,
  formatPlatformLabel,
  normalizeJobLink,
} from "@/lib/utils";
import { useState } from "react";
import { formatDate, parseISO } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu";

export interface KanbanItem {
  id?: string;
  role_name: string;
  company_name: string;
  date_applied: string;
  link: string;
  platform: string;
  status: string;
  statusCategory?: string | null;
  month: string;
  year: string;
  description?: string | null;
  notes?: string | null;
  location: string;
  salary?: string | null;
  [key: string]: unknown;
}

interface KanbanCardProps {
  item: KanbanItem;
  prevCol: { id: StatusKind; label: string } | null;
  nextCol: { id: StatusKind; label: string } | null;
  onSelectApplication: (app: KanbanItem) => void;
  onEditApplication: (app: KanbanItem) => void;
  onDeleteApplication: (id: string) => void;
  onQuickStatusMove: (item: KanbanItem, newCategory: string) => void;
}

export function KanbanCard({
  item,
  prevCol,
  nextCol,
  onSelectApplication,
  onEditApplication,
  onDeleteApplication,
  onQuickStatusMove,
}: KanbanCardProps) {
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const formattedDate = item.date_applied
    ? formatDate(parseISO(item.date_applied), "MMM d")
    : "";
  const displayLabel = getStatusDisplay(item.status, item.statusCategory);

  const isCustomStage =
    Boolean(item.status) && !isStandardStatus(item.status);

  return (
    <>
      <Card
        draggable
        tabIndex={0}
        role="article"
        data-open-application={item.id}
        aria-label={`Application for ${item.role_name} at ${item.company_name}`}
        onDragStart={(e) => {
          e.dataTransfer.setData("application/json", JSON.stringify(item));
        }}
        className="group relative cursor-grab active:cursor-grabbing border bg-card hover:border-foreground/25 transition-colors shadow-none rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary min-w-0 w-full"
        onClick={() => onSelectApplication(item)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelectApplication(item);
          }
        }}
      >
        <CardHeader className="p-3 pb-1.5 space-y-0 min-w-0">
          {/* Actions overlay the title's end, so the title gets the width
              the hidden move buttons would otherwise reserve */}
          <div className="min-w-0 space-y-1 pr-[5.5rem] lg:pr-7">
            <CardTitle className="text-sm font-semibold text-foreground line-clamp-2 break-words leading-snug">
              {item.role_name}
            </CardTitle>
            <p className="text-xs text-muted-foreground truncate">
              {item.company_name}
            </p>
          </div>

          <div
            className="absolute top-2 right-2 flex items-center gap-0.5 rounded-md bg-card"
            onClick={(e) => e.stopPropagation()}
          >
            {prevCol && (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 rounded-md text-muted-foreground hover:text-foreground opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100 transition-opacity cursor-pointer"
                title={`Move to ${prevCol.label}`}
                onClick={() => onQuickStatusMove(item, prevCol.id)}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
            )}
            {nextCol && (
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 rounded-md text-muted-foreground hover:text-foreground opacity-100 lg:opacity-0 lg:group-hover:opacity-100 lg:group-focus-within:opacity-100 transition-opacity cursor-pointer"
                title={`Move to ${nextCol.label}`}
                onClick={() => onQuickStatusMove(item, nextCol.id)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            )}

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="More actions"
                  className="h-7 w-7 rounded-md text-muted-foreground hover:text-foreground opacity-70 group-hover:opacity-100"
                >
                  <MoreVertical className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={() => onSelectApplication(item)}>
                  <Eye className="h-4 w-4 mr-2" /> View Details
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => onEditApplication(item)}>
                  <Pencil className="h-4 w-4 mr-2" /> Edit
                </DropdownMenuItem>

                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>Change Status</DropdownMenuSubTrigger>
                  <DropdownMenuSubContent className="w-40">
                    {statusOptions.map((opt) => (
                      <DropdownMenuItem
                        key={opt.value}
                        onClick={() => onQuickStatusMove(item, opt.value)}
                        className="capitalize"
                      >
                        {opt.label}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuSubContent>
                </DropdownMenuSub>

                <DropdownMenuItem
                  onClick={() => setIsDeleteDialogOpen(true)}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="h-4 w-4 mr-2" /> Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardHeader>

      <CardContent className="p-3 pt-1 space-y-1 text-xs text-muted-foreground">
        {isCustomStage && (
          <p className="truncate text-foreground">{displayLabel}</p>
        )}
        {item.salary && (
          <p className="truncate tabular-nums text-foreground">{item.salary}</p>
        )}

        <div className="flex items-center justify-between gap-2 pt-1">
          <p className="min-w-0 truncate">
            {[
              formattedDate,
              item.platform && formatPlatformLabel(item.platform),
              item.location,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          {normalizeJobLink(item.link) && (
            <a
              href={normalizeJobLink(item.link)!}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center justify-center h-11 w-11 -m-3.5 md:h-8 md:w-8 md:-m-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent/60 shrink-0"
              title="Open job posting"
              aria-label={`Open job posting for ${item.role_name} (opens in new tab)`}
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      </CardContent>
    </Card>

      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent onClick={(e) => e.stopPropagation()}>
          <DialogHeader>
            <DialogTitle>Are you absolutely sure?</DialogTitle>
            <DialogDescription>
              This action cannot be undone. This will permanently delete
              your application for{" "}
              <strong className="text-foreground">
                {item.role_name}
              </strong>{" "}
              at{" "}
              <strong className="text-foreground">
                {item.company_name}
              </strong>
              .
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="destructive"
              onClick={() => {
                if (item.id) {
                  onDeleteApplication(item.id);
                  setIsDeleteDialogOpen(false);
                }
              }}
            >
              Delete Application
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsDeleteDialogOpen(false)}
            >
              Cancel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
