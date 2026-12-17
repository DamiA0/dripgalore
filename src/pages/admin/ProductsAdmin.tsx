import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { LoadingBlock } from "../../components/Status";
import { useProducts } from "../../context/ProductsContext";
import { categoryLabel, formatPrice, sectionLabel } from "../../utils/catalogue";
import { type AdminError, type AdminProduct, useAdminApi } from "./adminApi";
import ProductForm from "./ProductForm";

export default function ProductsAdmin() {
  const api = useAdminApi();
  const { reload: reloadShop } = useProducts();
  const [products, setProducts] = useState<AdminProduct[] | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<AdminProduct | "new" | null>(null);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");

  const load = useCallback(() => {
    api<{ products: AdminProduct[] }>("/products")
      .then((d) => setProducts(d.products))
      .catch((e: AdminError) => setError(e.message));
  }, [api]);

  useEffect(load, [load]);

  // Put an updated product into the list and refresh the shop's copy
  function saved(product: AdminProduct, note: string) {
    setProducts((list) => {
      const others = (list ?? []).filter((p) => p.id !== product.id);
      return [...others, product].sort((a, b) => Number(a.id) - Number(b.id));
    });
    setMessage(note);
    reloadShop();
  }

  async function toggle(product: AdminProduct, field: "active" | "isNew") {
    setMessage("");
    try {
      const d = await api<{ product: AdminProduct }>(`/products/${product.id}`, {
        method: "PATCH",
        body: { [field]: !product[field] },
      });
      saved(d.product, `Updated ${d.product.name}.`);
    } catch (e) {
      setError((e as AdminError).message);
    }
  }

  if (editing) {
    return (
      <ProductForm
        product={editing === "new" ? null : editing}
        onCancel={() => setEditing(null)}
        onSaved={(p) => {
          saved(p, `Saved ${p.name}.`);
          setEditing(null);
        }}
      />
    );
  }

  if (error) return <p className="admin-error" role="alert">{error}</p>;
  if (!products) return <LoadingBlock label="Loading products…" />;

  const term = search.trim().toLowerCase();
  const shown = term
    ? products.filter((p) => `${p.name} ${p.slug} ${p.category}`.toLowerCase().includes(term))
    : products;
  const hidden = products.filter((p) => !p.active).length;

  return (
    <section aria-labelledby="products-title">
      <div className="admin-toolbar">
        <h2 id="products-title">
          Products <span className="admin-count">({products.length}, {hidden} hidden)</span>
        </h2>
        <label className="admin-search">
          <span className="sr-only">Search products</span>
          <input type="search" placeholder="Search products" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <button type="button" className="btn btn-accent" onClick={() => setEditing("new")}>Add product</button>
      </div>

      <p className="admin-note" role="status">{message}</p>

      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th scope="col">Product</th>
              <th scope="col">Section</th>
              <th scope="col">Price</th>
              <th scope="col">New</th>
              <th scope="col">Visible</th>
              <th scope="col"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((p) => (
              <tr key={p.id} className={p.active ? "" : "is-hidden"}>
                <td>
                  {p.active ? <Link to={`/product/${p.slug}`}>{p.name}</Link> : p.name}
                  <span className="admin-slug">{p.slug}</span>
                </td>
                <td>{sectionLabel(p.section)} · {categoryLabel(p.category)}</td>
                <td>
                  {formatPrice(p.price)}
                  {p.wasPrice !== undefined && <s className="admin-was">{formatPrice(p.wasPrice)}</s>}
                </td>
                <td>
                  <input type="checkbox" checked={p.isNew} onChange={() => toggle(p, "isNew")} aria-label={`${p.name} is new`} />
                </td>
                <td>
                  <input type="checkbox" checked={p.active} onChange={() => toggle(p, "active")} aria-label={`${p.name} is visible in the shop`} />
                </td>
                <td>
                  <button type="button" className="link-btn" onClick={() => setEditing(p)}>
                    Edit<span className="sr-only"> {p.name}</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {shown.length === 0 && <p>No products match “{search}”.</p>}
    </section>
  );
}
