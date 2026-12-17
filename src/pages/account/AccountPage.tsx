// /account: customers sign in or create an account (Clerk handles passwords, email codes
// and "Forgot password?"). Signed in, it shows their account. Admin sign-in is a separate link.
import { useEffect } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { ClerkLoading, Show, SignIn, SignOutButton, useClerk, useUser } from "@clerk/react";
import { LoadingBlock } from "../../components/Status";
import { LockIcon } from "../../components/Icons";
import OrderHistory from "./OrderHistory";
import "./Account.css";

// Where to go after signing in. Only our own checkout page is allowed (a ?next= that could point
// anywhere would let someone craft a link that bounces people to another site).
const AFTER_SIGN_IN: Record<string, string> = { checkout: "/checkout" };

export default function AccountPage() {
  const [params] = useSearchParams();
  const afterSignIn = AFTER_SIGN_IN[params.get("next") ?? ""] ?? "/account";

  useEffect(() => {
    // Signing in here is a customer sign-in, not an admin one (see AdminPage)
    sessionStorage.removeItem("dg-admin-signin-attempt");
    document.title = "Account | DripGalore";
    return () => {
      document.title = "DripGalore | Demo Streetwear Store";
    };
  }, []);

  return (
    <div className="container account">
      <ClerkLoading>
        <LoadingBlock label="Loading sign-in…" />
      </ClerkLoading>

      <Show when="signed-out">
        <div className="auth-centre">
          <h1 className="page-title">Sign in</h1>
          <p className="account-intro">
            Sign in or create an account. This is a demo store: accounts are free and nothing is really sold.
          </p>
          <div className="account-signin">
            {/* withSignUp keeps sign-up in this same box, on our site */}
            <SignIn routing="hash" withSignUp forceRedirectUrl={afterSignIn} signUpForceRedirectUrl={afterSignIn} />
          </div>
          <AdminLock />
        </div>
      </Show>

      <Show when="signed-in">
        {/* Came from checkout? Go straight back. (Done here because the sign-in box disappears
            the moment you're signed in, sometimes before Clerk's own redirect runs.) */}
        {afterSignIn !== "/account" ? (
          <Navigate to={afterSignIn} replace />
        ) : (
          <>
            <SignedInAccount />
            <AdminLock />
          </>
        )}
      </Show>
    </div>
  );
}

// Discreet way in for the owner: just a small lock, named for screen readers
function AdminLock() {
  return (
    <Link to="/admin" className="account-admin-lock" aria-label="Admin login" title="Admin login">
      <LockIcon />
    </Link>
  );
}

function SignedInAccount() {
  const { user } = useUser();
  const { openUserProfile } = useClerk();
  if (!user) return null;

  return (
    <section aria-labelledby="account-title">
      <h1 id="account-title" className="page-title">Your account</h1>
      <p className="account-hello">
        Hi {user.firstName ?? "there"}! You're signed in as <strong>{user.primaryEmailAddress?.emailAddress}</strong>.
      </p>

      <OrderHistory />

      <div className="account-actions">
        <Link to="/shop" className="btn">Continue shopping</Link>
        <button type="button" className="btn btn-outline" onClick={() => openUserProfile()}>Manage account</button>
        <SignOutButton redirectUrl="/account">
          <button type="button" className="btn btn-outline">Sign out</button>
        </SignOutButton>
      </div>
    </section>
  );
}
