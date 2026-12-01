"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * First-run state for an account with no applications: says what to do
 * first, instead of an empty table with zero-count filters.
 */
export function ApplicationsEmptyState({
  onOpenCreate,
}: {
  onOpenCreate: () => void;
}) {
  return (
    <section
      aria-labelledby="applications-empty-title"
      className="rounded-lg border border-border bg-card px-6 py-12 sm:py-16 text-center"
    >
      <h2
        id="applications-empty-title"
        className="text-lg font-semibold text-foreground font-heading"
      >
        No applications yet
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
        Paste a link to a job posting to fill in the role, company and
        location, or enter the details yourself. You can move applications
        across a board as they progress.
      </p>
      <Button onClick={onOpenCreate} className="mt-6">
        <Plus className="h-4 w-4" />
        Add an application
      </Button>
    </section>
  );
}
