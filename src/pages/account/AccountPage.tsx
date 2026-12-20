// /account: a signed-in customer's account and order history.
// Signed out, it sends people to /sign-in (and /sign-up is linked from there).
import { Link, Navigate } from "react-router-dom";
import { ClerkLoading, Show, SignOutButton, useClerk, useUser } from "@clerk/react";
import { LoadingBlock } from "../../components/Status";
import OrderHistory from "./OrderHistory";
import { AdminLock, RequireComplete, useAfterSignIn, useCustomerAuthPage } from "./authShared";
import "./Account.css";

export default function AccountPage() {
  const { nextQuery } = useAfterSignIn();
  useCustomerAuthPage("Account");

  return (
    <div className="container account">
      <ClerkLoading>
        <LoadingBlock label="Loading your account…" />
      </ClerkLoading>

      <Show when="signed-out">
        {/* Keeps old links like /account?next=checkout working */}
        <Navigate to={`/sign-in${nextQuery}`} replace />
      </Show>

      <Show when="signed-in">
        {/* An account without a name or phone number isn't finished yet */}
        <RequireComplete>
          <SignedInAccount />
          <AdminLock />
        </RequireComplete>
      </Show>
    </div>
  );
}

function SignedInAccount() {
  const { user } = useUser();
  const { openUserProfile } = useClerk();
  if (!user) return null;

  return (
    <section aria-labelledby="account-title">
      <h1 id="account-title" className="page-title">Your account</h1>
      <p className="account-hello">Hi {user.firstName || "there"}!</p>

      <OrderHistory />

      <div className="account-actions">
        <Link to="/shop" className="btn">Continue shopping</Link>
        <Link to="/account/profile" className="btn btn-outline">Your profile</Link>
        <button type="button" className="btn btn-outline" onClick={() => openUserProfile()}>Manage account</button>
        <SignOutButton redirectUrl="/sign-in">
          <button type="button" className="btn btn-outline">Sign out</button>
        </SignOutButton>
      </div>
    </section>
  );
}
