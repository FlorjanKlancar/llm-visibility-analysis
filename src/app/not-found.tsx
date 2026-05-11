import Link from "next/link";
import { SiteHeader } from "@/components/site-header";

export default function NotFound() {
  return (
    <main className="relative flex flex-1 flex-col">
      <div
        aria-hidden
        className="pointer-events-none absolute right-0 top-0 h-[80vh] w-[60%]"
        style={{
          background: "radial-gradient(ellipse at 80% 20%, rgba(184,84,60,0.07), transparent 60%)",
        }}
      />

      <SiteHeader />

      <section className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 py-24">
        <p className="mb-3 font-mono text-[13px] font-medium tracking-widest text-lva-accent uppercase">
          404
        </p>
        <h1
          className="m-0 max-w-[600px] text-center font-semibold text-foreground"
          style={{
            fontSize: "clamp(32px, 4.5vw, 48px)",
            lineHeight: 1.05,
            letterSpacing: "-0.03em",
          }}
        >
          Page not found
        </h1>
        <p className="mt-4 mb-10 max-w-[420px] text-center text-[15px] leading-normal text-muted-foreground">
          The page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
        <Link
          href="/"
          className="rounded-lg bg-lva-accent px-5 py-2.5 text-[14px] font-medium text-white transition-opacity hover:opacity-90"
        >
          Back to home
        </Link>
      </section>
    </main>
  );
}
