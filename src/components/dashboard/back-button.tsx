"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export function BackButton() {
  const router = useRouter();

  return (
    <Button variant="outline" size="sm" onClick={() => router.back()} aria-label="Go back">
      <ArrowLeft data-icon="inline-start" />
      Back
    </Button>
  );
}
