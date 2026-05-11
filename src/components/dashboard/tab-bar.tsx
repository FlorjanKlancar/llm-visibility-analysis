"use client";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

export type TabId = "overview" | "prompts" | "citations";

const TABS: { id: TabId; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "prompts", label: "Prompts" },
  { id: "citations", label: "Citations" },
];

export function TabBar({
  tab,
  onChange,
  counts,
}: {
  tab: TabId;
  onChange: (id: TabId) => void;
  counts: Partial<Record<TabId, number>>;
}) {
  return (
    <Tabs value={tab} onValueChange={(v) => onChange(v as TabId)}>
      <div className="w-full border-b border-border">
        <TabsList variant="line" className="rounded-none">
          {TABS.map((t) => {
            const count = counts[t.id];
            return (
              <TabsTrigger
                key={t.id}
                value={t.id}
                className="cursor-pointer text-[13.5px] [&::after]:bg-ring"
              >
                {t.label}
                {count != null && (
                  <span
                    className={cn(
                      "rounded-full px-1.5 py-[1px] font-mono text-[10.5px]",
                      tab === t.id
                        ? "bg-accent text-accent-foreground"
                        : "bg-secondary text-muted-foreground",
                    )}
                  >
                    {count}
                  </span>
                )}
              </TabsTrigger>
            );
          })}
        </TabsList>
      </div>
    </Tabs>
  );
}
