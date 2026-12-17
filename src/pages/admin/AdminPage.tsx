// /admin: loaded only when someone visits it, so shoppers never download Clerk's code.
import { useEffect, useState } from "react";
import { ClerkLoading, ClerkProvider, Show, SignIn, SignOutButton, UserButton } from "@clerk/react";
import { LoadingBlock } from "../../components/Status";
import { AdminError, useAdminApi } from "./adminApi";
import ProductsAdmin from "./ProductsAdmin";
import OrdersAdmin from "./OrdersAdmin";
import "./Admin.css";

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined;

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

  if (!PUBLISHABLE_KEY) {
    return (
      <section className="container admin">
        <h1 className="page-title">Admin</h1>
        <p>Admin sign-in isn't set up yet.</p>
      </section>
    );
  }

  return (
    <ClerkProvider publishableKey={PUBLISHABLE_KEY} afterSignOutUrl="/admin">
      <div className="container admin">
        <ClerkLoading>
          <LoadingBlock label="Loading sign-in…" />
        </ClerkLoading>
        <Show when="signed-out">
          <h1 className="page-title">Admin</h1>
          <p className="admin-intro">This area is for the site owner only. Shoppers don't need an account.</p>
          <div className="admin-signin">
            <SignIn routing="hash" />
          </div>
        </Show>
        <Show when="signed-in">
          <AdminArea />
        </Show>
      </div>
    </ClerkProvider>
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
        <SignOutButton>
          <button type="button" className="btn">Sign out</button>
        </SignOutButton>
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
        <UserButton />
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
