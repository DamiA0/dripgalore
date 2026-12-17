// /admin: the owner-only area. Clerk is provided by src/auth/AuthLayout.tsx (shared with /account).
// Signing in only proves who you are: the Worker decides whether you're an admin. If someone signs
// in on this page with an account that isn't an admin, they're signed straight back out.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ClerkLoading, Show, SignIn, SignOutButton, UserButton, useClerk } from "@clerk/react";
import { LoadingBlock } from "../../components/Status";
import { AdminError, useAdminApi } from "./adminApi";
import ProductsAdmin from "./ProductsAdmin";
import OrdersAdmin from "./OrdersAdmin";
import "./Admin.css";

// Remembered for this browser tab only (sessionStorage), across Clerk's sign-in redirects:
// ATTEMPT = a sign-in was started on the admin login; DENIED = the last attempt wasn't an admin
const ATTEMPT_KEY = "dg-admin-signin-attempt";
const DENIED_KEY = "dg-admin-denied";
const ATTEMPT_EXPIRES_MS = 10 * 60 * 1000;

export default function AdminPage() {
  useEffect(() => {
    document.title = "Admin | DripGalore";
    // Keep the admin page out of search results
    const robots = document.createElement("meta");
    robots.name = "robots";
    robots.content = "noindex";
    document.head.appendChild(robots);
    return () => {
      robots.remove();
      document.title = "DripGalore | Demo Streetwear Store";
    };
  }, []);

  return (
    <div className="container admin">
      <ClerkLoading>
        <LoadingBlock label="Loading sign-in…" />
      </ClerkLoading>
      <Show when="signed-out">
        <AdminSignIn />
      </Show>
      <Show when="signed-in">
        <AdminArea />
      </Show>
    </div>
  );
}

function AdminSignIn() {
  // Read (and clear) the "not an admin" message once, so it shows after the forced sign-out
  const [denied] = useState(() => {
    const value = sessionStorage.getItem(DENIED_KEY) === "1";
    sessionStorage.removeItem(DENIED_KEY);
    return value;
  });

  // Anyone who signs in from this box is checked straight away and signed out if not an admin
  useEffect(() => {
    sessionStorage.setItem(ATTEMPT_KEY, String(Date.now()));
  }, []);

  return (
    <div className="auth-centre">
      <h1 className="page-title">Admin login</h1>
      <p className="admin-intro">This area is for the site owner only.</p>
      {denied && (
        <p className="admin-error" role="alert">
          That account doesn't have admin access, so it hasn't been signed in.
        </p>
      )}
      <div className="admin-signin">
        {/* Existing accounts only: the "Sign up" link is hidden. Always come back to /admin
            after signing in (Clerk's default is the homepage). */}
        <SignIn
          routing="hash"
          forceRedirectUrl="/admin"
          appearance={{ elements: { footerAction: { display: "none" } } }}
        />
      </div>
      <Link to="/account" className="btn btn-outline admin-back">
        <span aria-hidden="true">←</span> Sign in as a customer
      </Link>
    </div>
  );
}

type Tab = "products" | "orders";

function AdminArea() {
  const api = useAdminApi();
  const { signOut } = useClerk();
  const [state, setState] = useState<{ email?: string; error?: AdminError }>({});
  const [tab, setTab] = useState<Tab>("products");

  // Ask the Worker whether this signed-in account is actually an admin
  useEffect(() => {
    const startedAt = Number(sessionStorage.getItem(ATTEMPT_KEY));
    const startedHere = startedAt > 0 && Date.now() - startedAt < ATTEMPT_EXPIRES_MS;
    sessionStorage.removeItem(ATTEMPT_KEY);

    api<{ admin: { email: string } }>("/me")
      .then((d) => setState({ email: d.admin.email }))
      .catch((error: AdminError) => {
        if (startedHere && error.status === 403) {
          // Signed in on the admin login with the wrong account: undo the sign-in immediately
          sessionStorage.setItem(DENIED_KEY, "1");
          void signOut({ redirectUrl: "/admin" });
          return;
        }
        // e.g. a customer who was already signed in on /account: tell them, don't sign them out
        setState({ error });
      });
  }, [api, signOut]);

  if (state.error) {
    return (
      <section className="admin-denied">
        <h1 className="page-title">No access</h1>
        <p role="alert">{state.error.message}</p>
        <div className="admin-account">
          <Link to="/account" className="btn">Go to your account</Link>
          <SignOutButton redirectUrl="/admin">
            <button type="button" className="btn btn-outline">Sign out</button>
          </SignOutButton>
        </div>
      </section>
    );
  }
  if (!state.email) return <LoadingBlock label="Checking access…" />;

  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="page-title">Admin</h1>
          <p className="admin-who">Signed in as {state.email}</p>
        </div>
        <div className="admin-account">
          <UserButton />
          <SignOutButton redirectUrl="/admin">
            <button type="button" className="btn btn-outline">Sign out</button>
          </SignOutButton>
        </div>
      </header>

      <nav className="admin-tabs" aria-label="Admin sections">
        {(["products", "orders"] as const).map((t) => (
          <button
            key={t}
            type="button"
            className={`admin-tab ${tab === t ? "on" : ""}`}
            aria-current={tab === t ? "page" : undefined}
            onClick={() => setTab(t)}
          >
            {t === "products" ? "Products" : "Orders"}
          </button>
        ))}
      </nav>

      {tab === "products" ? <ProductsAdmin /> : <OrdersAdmin />}
    </>
  );
}
