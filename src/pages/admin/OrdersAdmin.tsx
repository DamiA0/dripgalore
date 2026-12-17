import { useEffect, useState } from "react";
import { LoadingBlock } from "../../components/Status";
import { COLOURS, type ColourKey } from "../../data/options";
import { formatPrice } from "../../utils/catalogue";
import { type AdminError, type AdminOrder, formatDate, useAdminApi } from "./adminApi";

interface OrdersPage {
  page: number;
  totalPages: number;
  totalOrders: number;
  orders: AdminOrder[];
}

const STATUS_LABELS: Record<string, string> = { pending: "Pending", paid_test: "Paid (test)" };

export default function OrdersAdmin() {
  const api = useAdminApi();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<OrdersPage | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const query = new URLSearchParams({ page: String(page), ...(status ? { status } : {}) });
    api<OrdersPage>(`/orders?${query}`)
      .then(setData)
      .catch((e: AdminError) => setError(e.message));
  }, [api, page, status]);

  if (error) return <p className="admin-error" role="alert">{error}</p>;

  return (
    <section aria-labelledby="orders-title">
      <div className="admin-toolbar">
        <h2 id="orders-title">
          Orders {data && <span className="admin-count">({data.totalOrders})</span>}
        </h2>
        <label>
          Status{" "}
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All</option>
            <option value="paid_test">Paid (test)</option>
            <option value="pending">Pending</option>
          </select>
        </label>
      </div>
      <p className="admin-note">All orders are Stripe test-mode orders: no real money or goods.</p>

      {!data ? (
        <LoadingBlock label="Loading orders…" />
      ) : data.orders.length === 0 ? (
        <p>No orders yet.</p>
      ) : (
        <ul className="admin-orders">
          {data.orders.map((o) => (
            <li key={o.id}>
              <details>
                <summary>
                  <strong>{o.id}</strong>
                  <span>{formatDate(o.createdAt)}</span>
                  <span className={`admin-status ${o.status}`}>{STATUS_LABELS[o.status] ?? o.status}</span>
                  <span>{o.items.reduce((n, i) => n + i.qty, 0)} items</span>
                  <strong>{formatPrice(o.total)}</strong>
                </summary>
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th scope="col">Item</th>
                      <th scope="col">Colour</th>
                      <th scope="col">Size</th>
                      <th scope="col">Qty</th>
                      <th scope="col">Price</th>
                    </tr>
                  </thead>
                  <tbody>
                    {o.items.map((i, n) => (
                      <tr key={n}>
                        <td>{i.name}</td>
                        <td>{COLOURS[i.colour as ColourKey]?.name ?? i.colour}</td>
                        <td>{i.size}</td>
                        <td>{i.qty}</td>
                        <td>{formatPrice(i.unitPrice * i.qty)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="admin-order-totals">
                  Subtotal {formatPrice(o.subtotal)} · Delivery {o.delivery === 0 ? "free" : formatPrice(o.delivery)} ·
                  Total <strong>{formatPrice(o.total)}</strong>
                </p>
              </details>
            </li>
          ))}
        </ul>
      )}

      {data && data.totalPages > 1 && (
        <nav className="admin-pages" aria-label="Order pages">
          <button type="button" className="btn btn-outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {data.page} of {data.totalPages}</span>
          <button type="button" className="btn btn-outline" disabled={page >= data.totalPages} onClick={() => setPage(page + 1)}>Next</button>
        </nav>
      )}
    </section>
  );
}
