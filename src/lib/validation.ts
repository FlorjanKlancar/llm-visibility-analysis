const DOMAIN_RE =
  /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+(?::\d+)?(?:\/[^\s]*)?$/i;

/** Returns an error message or null if the URL/domain is valid. */
export function validateUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return "Enter a domain";
  if (!DOMAIN_RE.test(trimmed))
    return "Enter a valid domain (e.g. yourbrand.com) — no http:// needed.";
  return null;
}

/** Returns an error message or null if the brand name is valid (2–60 chars). */
export function validateBrand(input: string): string | null {
  const trimmed = input.trim();
  if (trimmed.length < 2) return "At least 2 characters required";
  if (trimmed.length > 60) return "Max 60 characters";
  return null;
}
