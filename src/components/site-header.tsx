import Link from "next/link";
import type { ReactNode } from "react";
import { AppLogo } from "@/components/app-logo";

type SiteHeaderProps = {
  children?: ReactNode;
  actions?: ReactNode;
};

export function SiteHeader({ children, actions }: SiteHeaderProps) {
  return (
    <header className="sticky top-0 z-30 flex items-center gap-5 border-b border-border px-7 py-5 backdrop-blur supports-[backdrop-filter]:bg-[color-mix(in_oklab,var(--background)_85%,transparent)]">
      <Link
        href="/"
        aria-label="Back to homepage"
        className="rounded-sm transition-opacity hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <AppLogo size={20} />
      </Link>

      {children && (
        <>
          <div className="h-[22px] w-px shrink-0 bg-border" />
          {children}
        </>
      )}

      <div className="flex-1" />

      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  );
}
