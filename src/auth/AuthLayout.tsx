// Wraps the pages that use sign-in (/checkout, /account and /admin) in Clerk.
// Loaded only when one of those pages is opened, so browsing the shop never downloads Clerk's code.
// They share this one provider, so moving between them doesn't restart Clerk.
import { Suspense } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import { ClerkProvider } from "@clerk/react";
import { LoadingBlock } from "../components/Status";

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined;

export default function AuthLayout() {
  const navigate = useNavigate();

  if (!PUBLISHABLE_KEY) {
    return (
      <section className="container placeholder">
        <h1 className="page-title">Sign in</h1>
        <p>Signing in isn't available right now.</p>
      </section>
    );
  }

  return (
    <ClerkProvider
      publishableKey={PUBLISHABLE_KEY}
      afterSignOutUrl="/account"
      // Let Clerk move between pages using our router, instead of reloading the whole site
      routerPush={(to) => navigate(to)}
      routerReplace={(to) => navigate(to, { replace: true })}
    >
      <Suspense fallback={<div className="container"><LoadingBlock /></div>}>
        <Outlet />
      </Suspense>
    </ClerkProvider>
  );
}
