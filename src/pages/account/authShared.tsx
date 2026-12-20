// Bits shared by the customer sign-in, sign-up, account and profile pages.
import { useCallback, useContext, useEffect, type ReactNode } from "react";
import { Link, Navigate, UNSAFE_NavigationContext, useSearchParams } from "react-router-dom";
import { useUser } from "@clerk/react";
import { LockIcon } from "../../components/Icons";
import { isProfileComplete } from "../../utils/profile";

// Where to go after signing in or up. Only our own pages are allowed (a ?next= that could point
// anywhere would let someone craft a link that bounces people to another site).
const AFTER_SIGN_IN: Record<string, string> = { checkout: "/checkout", profile: "/account/profile" };

/** The page to land on afterwards, plus the "?next=..." to carry between the sign-in pages. */
export function useAfterSignIn() {
  const [params] = useSearchParams();
  const next = params.get("next") ?? "";
  const path = AFTER_SIGN_IN[next];
  return { afterSignIn: path ?? "/account", nextQuery: path ? `?next=${next}` : "" };
}

/** Sets the tab title, and marks this as a customer (not admin) sign-in (see AdminPage). */
export function useCustomerAuthPage(title: string) {
  useEffect(() => {
    sessionStorage.removeItem("dg-admin-signin-attempt");
    document.title = `${title} | DripGalore`;
    return () => {
      document.title = "DripGalore | Demo Streetwear Store";
    };
  }, [title]);
}

/**
 * Moves to another page from code that Clerk calls (see AuthLayout for why this uses the router's
 * navigator rather than useNavigate()). Full addresses from Clerk go through the browser.
 */
export function useGoTo() {
  const { navigator } = useContext(UNSAFE_NavigationContext);
  return useCallback(
    (to: string) => {
      if (/^https?:/.test(to)) window.location.assign(to);
      else navigator.push(to);
    },
    [navigator]
  );
}

/** Signed in: carry on to `to`, unless the account still needs a name or phone number. */
export function GoOn({ to, nextQuery }: { to: string; nextQuery: string }) {
  const { isLoaded, user } = useUser();
  if (!isLoaded) return null;
  return <Navigate to={isProfileComplete(user) ? to : `/account/complete${nextQuery}`} replace />;
}

/** Only shows its contents once the account is finished; otherwise sends people to finish it. */
export function RequireComplete({ next, children }: { next?: string; children: ReactNode }) {
  const { user } = useUser();
  if (!user) return null;
  if (!isProfileComplete(user)) {
    return <Navigate to={`/account/complete${next ? `?next=${next}` : ""}`} replace />;
  }
  return <>{children}</>;
}

/** A readable message from anything Clerk throws or returns. */
export function clerkMessage(err: unknown, fallback = "Sorry, something went wrong. Please try again."): string {
  const e = err as { errors?: { longMessage?: string; message?: string }[]; longMessage?: string; message?: string };
  return e?.errors?.[0]?.longMessage ?? e?.errors?.[0]?.message ?? e?.longMessage ?? fallback;
}

// Discreet way in for the owner: just a small lock, named for screen readers
export function AdminLock() {
  return (
    <Link to="/admin" className="account-admin-lock" aria-label="Admin login" title="Admin login">
      <LockIcon />
    </Link>
  );
}
