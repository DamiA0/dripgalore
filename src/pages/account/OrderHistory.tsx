// The signed-in customer's past (test) orders, from GET /api/account/orders.
// The Worker works out who's asking from the Clerk token, so this only ever shows their own orders.
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@clerk/react";
import { LoadingBlock } from "../../components/Status";
import { COLOURS, type ColourKey } from "../../data/products";
import { formatPrice } from "../../utils/catalogue";

export interface AccountOrder {
  id: string;
  createdAt: string;
  status: string;
  subtotal: number;
  delivery: number;
  total: number;
  items: { productId: string; name: string; colour: string; size: string; qty: number; unitPrice: number }[];
}

// "2026-12-17 10:34:16" (UTC, from the database) -> "17 December 2026"
const formatOrderDate = (sqlDate: string) =>
  new Date(`${sqlDate.replace(" ", "T")}Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export default function OrderHistory() {
  const { getToken } = useAuth();
  const [orders, setOrders] = useState<AccountOrder[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const token = await getToken();
      const res = await fetch("/api/account/orders", { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error(String(res.status));
      setOrders(((await res.json()) as { orders: AccountOrder[] }).orders);
    } catch {
      setFailed(true);
    }
  }, [getToken]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <section className="account-orders" aria-labelledby="orders-title">
      <h2 id="orders-title">Your orders</h2>

      {failed ? (
        <p role="alert">
          Your orders couldn't be loaded.{" "}
          <button type="button" className="link-btn" onClick={() => void load()}>Try again</button>
        </p>
      ) : orders === null ? (
        <LoadingBlock label="Loading your orders…" />
      ) : orders.length === 0 ? (
        <p>
          No orders yet. Orders you place while signed in will appear here.{" "}
          <Link to="/shop">Start shopping</Link>
        </p>
      ) : (
        <ul className="order-list">
          {orders.map((o) => (
            <li key={o.id} className="order-card">
              <div className="order-head">
                <div>
                  <p className="order-id">Order {o.id}</p>
                  <p className="order-date">{formatOrderDate(o.createdAt)}</p>
                </div>
                <p className="order-total">
                  {formatPrice(o.total)}
                  <span className="order-status">Paid (test)</span>
                </p>
              </div>
              <ul className="order-items">
                {o.items.map((i, n) => (
                  <li key={n}>
                    <span>
                      {i.qty} × {i.name}{" "}
                      <span className="order-variant">
                        ({COLOURS[i.colour as ColourKey]?.name ?? i.colour}, {i.size})
                      </span>
                    </span>
                    <span>{formatPrice(i.unitPrice * i.qty)}</span>
                  </li>
                ))}
                <li className="order-delivery">
                  <span>Delivery</span>
                  <span>{o.delivery === 0 ? "Free" : formatPrice(o.delivery)}</span>
                </li>
              </ul>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
