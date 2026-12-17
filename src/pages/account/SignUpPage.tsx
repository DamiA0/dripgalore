// /sign-up: customers create an account (Clerk checks the email address with a code).
// Signing in to an existing account is its own page, /sign-in.
import { Navigate } from "react-router-dom";
import { ClerkLoading, Show, SignUp } from "@clerk/react";
import { LoadingBlock } from "../../components/Status";
import { useAfterSignIn, useCustomerAuthPage } from "./authShared";
import "./Account.css";

export default function SignUpPage() {
  const { afterSignIn, nextQuery } = useAfterSignIn();
  useCustomerAuthPage("Create an account");

  return (
    <div className="container account">
      <ClerkLoading>
        <LoadingBlock label="Loading sign-up…" />
      </ClerkLoading>

      <Show when="signed-out">
        <div className="auth-centre">
          <h1 className="page-title">Create an account</h1>
          <p className="account-intro">
            Save your orders and see them any time. This is a demo store: accounts are free and nothing is
            really sold.
          </p>
          <div className="account-signin">
            {/* Clerk's "Sign in" link goes to our separate sign-in page (keeping ?next=) */}
            <SignUp
              routing="hash"
              signInUrl={`/sign-in${nextQuery}`}
              forceRedirectUrl={afterSignIn}
              signInForceRedirectUrl={afterSignIn}
            />
          </div>
        </div>
      </Show>

      <Show when="signed-in">
        <Navigate to={afterSignIn} replace />
      </Show>
    </div>
  );
}
