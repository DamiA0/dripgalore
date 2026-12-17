// Wraps the pages that use sign-in (/checkout, /account, /sign-in, /sign-up and /admin) in Clerk.
// Loaded only when one of those pages is opened, so browsing the shop never downloads Clerk's code.
// They share this one provider, so moving between them doesn't restart Clerk.
import { Suspense, useCallback, useContext } from "react";
import { Outlet, UNSAFE_NavigationContext } from "react-router-dom";
import { ClerkProvider } from "@clerk/react";
import { LoadingBlock } from "../components/Status";

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined;

export default function AuthLayout() {
  // Clerk keeps the first routerPush/routerReplace it's given. useNavigate() can't be used for this:
  // in development React draws components twice, and the navigate() Clerk kept from the first draw
  // is never "switched on", so it silently ignores every request (e.g. the "Sign up" link did nothing).
  // The router's navigator (its page history) has no such switch, so Clerk is given that instead.
  const { navigator } = useContext(UNSAFE_NavigationContext);
  const routerPush = useCallback((to: string) => navigator.push(toPath(to)), [navigator]);
  const routerReplace = useCallback((to: string) => navigator.replace(toPath(to)), [navigator]);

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
      afterSignOutUrl="/sign-in"
      // Our own pages, so any Clerk link to "sign in" or "sign up" lands on them
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      // Let Clerk move between pages using our router, instead of reloading the whole site
      routerPush={routerPush}
      routerReplace={routerReplace}
    >
      <Suspense fallback={<div className="container"><LoadingBlock /></div>}>
        <Outlet />
      </Suspense>
    </ClerkProvider>
  );
}

// Clerk sometimes passes a full address ("https://our-site/sign-up?next=checkout"), but the router
// only understands paths ("/sign-up?next=checkout"). Our own addresses become paths; anything else
// is left alone.
function toPath(to: string): string {
  try {
    const url = new URL(to, window.location.origin);
    return url.origin === window.location.origin ? url.pathname + url.search + url.hash : to;
  } catch {
    return to;
  }
}
