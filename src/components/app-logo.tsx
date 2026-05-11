type AppLogoProps = {
  size?: number;
  className?: string;
};

export function AppLogo({ size = 18, className }: AppLogoProps) {
  return (
    <div className={`flex items-center gap-2 ${className ?? ""}`.trim()}>
      <svg
        width={Math.round(size * 0.95)}
        height={Math.round(size * 0.95)}
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <rect x="3" y="13" width="4" height="8" rx="1" fill="var(--lva-accent)" />
        <rect x="10" y="8" width="4" height="13" rx="1" fill="var(--lva-accent)" />
        <rect x="17" y="3" width="4" height="18" rx="1" fill="var(--lva-accent)" opacity="0.55" />
      </svg>
      <span style={{ fontSize: size }} className="font-semibold tracking-tight text-foreground">
        LLM<span className="font-medium text-muted-foreground"> Visibility</span>
      </span>
    </div>
  );
}
