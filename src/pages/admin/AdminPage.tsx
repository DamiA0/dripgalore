// /admin: the owner-only area. Clerk is provided by src/auth/AuthLayout.tsx (shared with /account).
// Signing in here only proves who you are: the Worker decides whether you're an admin.
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ClerkLoading, Show, SignIn, SignOutButton, UserButton } from "@clerk/react";
import { LoadingBlock } from "../../components/Status";
import { AdminError, useAdminApi } from "./adminApi";
import ProductsAdmin from "./ProductsAdmin";
import OrdersAdmin from "./OrdersAdmin";
import "./Admin.css";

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
        <h1 className="page-title">Admin login</h1>
        <p className="admin-intro">This area is for the site owner only.</p>
        <div className="admin-signin">
          {/* Always come back to /admin after signing in (Clerk's default is the homepage) */}
          <SignIn routing="hash" withSignUp forceRedirectUrl="/admin" signUpForceRedirectUrl="/admin" />
        </div>
        <Link to="/account" className="btn btn-outline admin-back">
          <span aria-hidden="true">←</span> Sign in as a customer
        </Link>
      </Show>
      <Show when="signed-in">
        <AdminArea />
      </Show>
    </div>
  );
}

type Tab = "products" | "orders";

function AdminArea() {
  const api = useAdminApi();
  const [state, setState] = useState<{ email?: string; error?: AdminError }>({});
  const [tab, setTab] = useState<Tab>("products");

  // Ask the Worker whether this signed-in account is actually an admin
  useEffect(() => {
    api<{ admin: { email: string } }>("/me")
      .then((d) => setState({ email: d.admin.email }))
      .catch((error: AdminError) => setState({ error }));
  }, [api]);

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
