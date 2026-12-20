// Checks for customer details: the sign-up form, "Finish creating your account" and the profile page.
// The Worker uses isProfileComplete too, so the rule is the same on both sides. Unit tested.

export const NAME_MAX = 50;
export const PASSWORD_MIN = 8;

type Check = { value: string } | { error: string };

/** Tidies a name (trims, squashes spaces) and returns it, or an error message. */
export function checkName(raw: string, label: string): Check {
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
 * Tidies a phone number and returns it, or an error message. Spaces, dashes, dots and brackets
 * are removed; what's left must be 7 to 15 digits, optionally starting with + (15 digits is the
 * international maximum).
 */
export function checkPhone(raw: string): Check {
  const value = raw.replace(/[\s().-]/g, "");
  if (!value) return { error: "Enter your phone number." };
  if (!/^\+?\d{7,15}$/.test(value)) {
    return { error: "Enter a valid phone number, like 07700 900123 or +44 7700 900123." };
  }
  return { value };
}

/** A simple shape check; Clerk then confirms the address really works by emailing a code. */
export function checkEmail(raw: string): Check {
  const value = raw.trim();
  if (!value) return { error: "Enter your email address." };
  if (value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    return { error: "Enter a valid email address, like name@example.com." };
  }
  return { value };
}

/** Length only here; Clerk also refuses passwords found in known data breaches. */
export function checkPassword(raw: string): Check {
  if (!raw) return { error: "Enter a password." };
  if (raw.length < PASSWORD_MIN) return { error: `Your password must be at least ${PASSWORD_MIN} characters.` };
  if (raw.length > 72) return { error: "Your password must be 72 characters or fewer." };
  return { value: raw };
}

/** The phone number kept in the account's unsafeMetadata, or "" if there isn't one. */
export function phoneOf(metadata: Record<string, unknown> | null | undefined): string {
  const phone = metadata?.phone;
  return typeof phone === "string" ? phone : "";
}

/** The bits of a Clerk user (website or Worker) that decide whether the account is finished. */
export interface ProfileFields {
  firstName?: string | null;
  lastName?: string | null;
  unsafeMetadata?: Record<string, unknown> | null;
}

/**
 * An account is only "fully made" once it has a first name, surname and a valid phone number.
 * Names just need to be there (Google sometimes supplies names our form wouldn't allow, and that's
 * fine); the phone must pass checkPhone.
 */
export function isProfileComplete(user: ProfileFields | null | undefined): boolean {
  if (!user?.firstName?.trim() || !user.lastName?.trim()) return false;
  const phone = phoneOf(user.unsafeMetadata);
  return "value" in checkPhone(phone);
}
