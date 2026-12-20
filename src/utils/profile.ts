// Checks for the customer profile form (/account/profile). Kept separate so they're unit tested.

export const NAME_MAX = 50;

/** Tidies a name (trims, squashes spaces) and returns it, or an error message. */
export function checkName(raw: string, label: string): { value: string } | { error: string } {
  const value = raw.trim().replace(/\s+/g, " ");
  if (!value) return { error: `Enter your ${label}.` };
  if (value.length > NAME_MAX) return { error: `Your ${label} must be ${NAME_MAX} characters or fewer.` };
  // Letters in any language, plus spaces, hyphens and apostrophes (e.g. "Mary-Jane", "O'Neil")
  if (!/^\p{L}[\p{L}\p{M} '’-]*$/u.test(value)) {
    return { error: `Your ${label} can only use letters, spaces, hyphens and apostrophes.` };
  }
  return { value };
}

/**
 * Tidies a phone number and returns it, or an error message. Blank is allowed (it's optional).
 * Spaces, dashes, dots and brackets are removed; what's left must be 7 to 15 digits, optionally
 * starting with + (15 digits is the international maximum).
 */
export function checkPhone(raw: string): { value: string } | { error: string } {
  const value = raw.replace(/[\s().-]/g, "");
  if (!value) return { value: "" };
  if (!/^\+?\d{7,15}$/.test(value)) {
    return { error: "Enter a valid phone number, like 07700 900123 or +44 7700 900123." };
  }
  return { value };
}
