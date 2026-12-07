import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useBasket } from "../context/BasketContext";
import { LoadingBlock } from "../components/Status";
import { formatPrice } from "../utils/catalogue";
import "./CheckoutPage.css";

interface OrderResponse {
  order: {
    id: string;
    status: string;
    subtotal: number;
    delivery: number;
    total: number;
    createdAt: string;
  };
  items: { name: string; colour: string; size: string; qty: number; unit_price: number }[];
}

export default function CheckoutSuccess() {
  const [params] = useSearchParams();
  const sessionId = params.get("session_id");
  const { clear } = useBasket();
  const [data, setData] = useState<OrderResponse | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!sessionId) return;
    let cancelled = false;
    fetch(`/api/checkout/session?session_id=${encodeURIComponent(sessionId)}`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<OrderResponse>;
      })
      .then((d) => {
        if (cancelled) return;
        setData(d);
        if (d.order.status === "paid_test") clear(); // empty the basket once paid
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  if (!sessionId || failed) {
    return (
      <section className="container placeholder">
        <h1 className="page-title">We couldn't find that order</h1>
        <p>If you've just paid, wait a moment and refresh this page.</p>
        <Link to="/basket" className="btn">Back to basket</Link>
      </section>
    );
  }

  if (!data) return <div className="container"><LoadingBlock label="Confirming your order…" /></div>;

  const { order, items } = data;
  const paid = order.status === "paid_test";

  return (
    <section className="container success">
      <span className="success-badge">{paid ? "✓ Test payment successful" : "Payment processing…"}</span>
      <h1 className="page-title">{paid ? "Thanks for your order!" : "Almost there"}</h1>
      <p className="order-id">Order number: <strong>{order.id}</strong></p>

      <div className="success-box">
        <ul className="checkout-items">
          {items.map((item, i) => (
            <li key={i}>
              <span>{item.qty} × {item.name} ({item.colour}, {item.size})</span>
              <span>{formatPrice(item.unit_price * item.qty)}</span>
            </li>
          ))}
        </ul>
        <dl className="checkout-totals">
          <div><dt>Subtotal</dt><dd>{formatPrice(order.subtotal)}</dd></div>
          <div><dt>Delivery</dt><dd>{order.delivery === 0 ? "Free" : formatPrice(order.delivery)}</dd></div>
          <div className="total"><dt>Total</dt><dd>{formatPrice(order.total)}</dd></div>
        </dl>
      </div>

      <p className="test-note">
        This was a Stripe <strong>test</strong> payment on a demo store: no money was taken and nothing will be sent.
      </p>
      <Link to="/shop" className="btn">Continue shopping</Link>
    </section>
  );
}