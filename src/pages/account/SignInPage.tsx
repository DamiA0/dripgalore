// /sign-in: customers sign in (Clerk handles passwords, Google and "Forgot password?").
// Creating an account is its own page, /sign-up. Admin sign-in is the small lock.
import { ClerkLoading, Show, SignIn } from "@clerk/react";
import { LoadingBlock } from "../../components/Status";
import { AdminLock, GoOn, useAfterSignIn, useCustomerAuthPage } from "./authShared";
import "./Account.css";

export default function SignInPage() {
  const { afterSignIn, nextQuery } = useAfterSignIn();
  useCustomerAuthPage("Sign in");

  return (
    <div className="container account">
      <ClerkLoading>
        <LoadingBlock label="Loading sign-in…" />
      </ClerkLoading>

      <Show when="signed-out">
        <div className="auth-centre">
          <h1 className="page-title">Sign in</h1>
          <p className="account-intro">
            Welcome back. This is a demo store: accounts are free and nothing is really sold.
          </p>
          <div className="account-signin">
            {/* Clerk's "Sign up" link goes to our separate sign-up page (keeping ?next=) */}
            <SignIn
              routing="hash"
              signUpUrl={`/sign-up${nextQuery}`}
              forceRedirectUrl={afterSignIn}
              signUpForceRedirectUrl={afterSignIn}
            />
          </div>
          <AdminLock />
        </div>
      </Show>

      <Show when="signed-in">
        {/* Already signed in (or just did): move on, via "Finish creating your account" if the
            account has no name or phone number yet (e.g. a new "Continue with Google"). Done here
            because the sign-in box disappears the moment you're signed in. */}
        <GoOn to={afterSignIn} nextQuery={nextQuery} />
      </Show>
    </div>
  );
}
