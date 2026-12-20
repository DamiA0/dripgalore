import { useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { useAuth, useUser } from "@clerk/react";
import { useBasket } from "../context/BasketContext";
import { useProducts } from "../context/ProductsContext";
import { LoadingBlock } from "../components/Status";
import { COLOURS, type ColourKey } from "../data/products";
import { basketLines, basketTotals } from "../utils/basket";
import { formatPrice } from "../utils/catalogue";
import { isProfileComplete } from "../utils/profile";
import "./CheckoutPage.css";

export default function CheckoutPage() {
  const { items } = useBasket();
  const { products, loading } = useProducts();
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");
  const { isSignedIn, getToken } = useAuth();

  if (loading) return <div className="container"><LoadingBlock label="Loading checkout…" /></div>;

  const lines = basketLines(items, products);
  if (lines.length === 0) return <Navigate to="/basket" replace />;
  const totals = basketTotals(lines);

  async function pay() {
    setPaying(true);
    setError("");
    try {
      // Signed in? Send the Clerk token so the Worker can save the order to the account.
      // If it can't be fetched, checking out as a guest still works.
      const token = isSignedIn ? await getToken().catch(() => null) : null;
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({
          items: lines.map(({ productId, colour, size, qty }) => ({ productId, colour, size, qty })),
        }),
      });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) throw new Error(data.error || "Checkout failed. Please try again.");
      window.location.assign(data.url); // go to Stripe's checkout page
    } catch (err) {
      setError(err instanceof Error ? err.message : "Checkout failed. Please try again.");
      setPaying(false);
    }
  }

  return (
    <div className="container checkout">
      <h1 className="page-title">Checkout</h1>

      <div className="checkout-layout">
        <section className="test-card" aria-labelledby="test-title">
          <h2 id="test-title">Demo payment: use Stripe's test card</h2>
          <p>
            You'll go to Stripe's secure checkout page. This store runs in <strong>test mode</strong>,
            so no real money is ever taken and nothing is sent.
          </p>
          <dl>
            <dt>Card number</dt><dd>4242 4242 4242 4242</dd>
            <dt>Expiry</dt><dd>Any future date, e.g. 12/34</dd>
            <dt>CVC</dt><dd>Any 3 digits, e.g. 123</dd>
            <dt>Address</dt><dd>Any UK address</dd>
          </dl>
          <p className="test-note">Please don't enter real card details.</p>
        </section>

        <aside className="checkout-summary" aria-label="Order summary">
          <h2>Order summary</h2>
          <ul className="checkout-items">
            {lines.map((l) => (
              <li key={`${l.productId}-${l.colour}-${l.size}`}>
                <span>
                  {l.qty} × {l.product.name} ({COLOURS[l.colour as ColourKey]?.name ?? l.colour}, {l.size})
                </span>
                <span>{formatPrice(l.lineTotal)}</span>
              </li>
            ))}
          </ul>

          <dl className="checkout-totals">
            <div><dt>Subtotal</dt><dd>{formatPrice(totals.subtotal)}</dd></div>
            <div><dt>Delivery</dt><dd>{totals.delivery === 0 ? "Free" : formatPrice(totals.delivery)}</dd></div>
            <div className="total"><dt>Total</dt><dd>{formatPrice(totals.total)}</dd></div>
          </dl>

          <AccountNote />

          {error && <p className="checkout-error" role="alert">{error}</p>}

          <button type="button" className="btn btn-accent pay-btn" onClick={pay} disabled={paying}>
            {paying ? "Opening Stripe…" : `Pay ${formatPrice(totals.total)} with Stripe (test)`}
          </button>
          <Link to="/basket" className="back-link">← Back to basket</Link>
        </aside>
      </div>
    </div>
  );
}
// Tells the shopper whether this order will be saved to an account. Signing in is optional.
function AccountNote() {
  const { isLoaded, isSignedIn } = useAuth();
  const { user } = useUser();
  if (!isLoaded) return null;

  // Signed in, but the account has no name or phone number yet: the Worker won't save the order to it
  if (isSignedIn && !isProfileComplete(user)) {
    return (
      <p className="checkout-account">
        <Link to="/account/complete?next=checkout">Finish creating your account</Link> to save this order
        to it (optional). Otherwise it's placed as a guest order.
      </p>
    );
  }

  return isSignedIn ? (
    <p className="checkout-account">
      Signed in as <strong>{user?.primaryEmailAddress?.emailAddress}</strong>: this order will be saved to{" "}
      <Link to="/account">your account</Link>.
    </p>
  ) : (
    <p className="checkout-account">
      Checking out as a guest. <Link to="/sign-in?next=checkout">Sign in</Link> or{" "}
      <Link to="/sign-up?next=checkout">create an account</Link> to save this order (optional).
    </p>
  );
}
