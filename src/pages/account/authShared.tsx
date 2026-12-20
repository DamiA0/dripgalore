// Bits shared by the customer sign-in, sign-up and account pages.
import { useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { LockIcon } from "../../components/Icons";

// Where to go after signing in or up. Only our own checkout page is allowed (a ?next= that could
// point anywhere would let someone craft a link that bounces people to another site).
const AFTER_SIGN_IN: Record<string, string> = { checkout: "/checkout", profile: "/account/profile" };

/** The page to land on afterwards, plus the "?next=..." to carry between sign in and sign up. */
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

// Discreet way in for the owner: just a small lock, named for screen readers
export function AdminLock() {
  return (
    <Link to="/admin" className="account-admin-lock" aria-label="Admin login" title="Admin login">
      <LockIcon />
    </Link>
  );
}
