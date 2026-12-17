import { useState, type FormEvent } from "react";
import { SECTIONS } from "../../data/navigation";
import { COLOURS, SIZE_ORDER } from "../../data/options";
import { AdminError, type AdminProduct, useAdminApi } from "./adminApi";

interface Props {
  product: AdminProduct | null; // null = adding a new product
  onCancel: () => void;
  onSaved: (product: AdminProduct) => void;
}

// Prices are typed in pounds but stored in pence
const toPounds = (pence: number | undefined) => (pence === undefined ? "" : (pence / 100).toFixed(2));
const toPence = (pounds: string) => (pounds.trim() === "" ? null : Math.round(Number(pounds) * 100));

const slugify = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export default function ProductForm({ product, onCancel, onSaved }: Props) {
  const api = useAdminApi();
  const editing = product !== null;

  const [form, setForm] = useState({
    slug: product?.slug ?? "",
    name: product?.name ?? "",
    section: product?.section ?? "men",
    category: product?.category ?? "",
    price: toPounds(product?.price),
    wasPrice: toPounds(product?.wasPrice),
    colours: product?.colours ?? [],
    sizes: product?.sizes ?? [],
    description: product?.description ?? "",
    fit: product?.fit ?? "",
    fabric: product?.fabric ?? "",
    popularity: String(product?.popularity ?? 50),
    isNew: product?.isNew ?? true,
    active: product?.active ?? true,
  });
  const [slugTouched, setSlugTouched] = useState(editing);
  const [errors, setErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const toggleIn = (key: "colours" | "sizes", value: string) =>
    set(key, form[key].includes(value as never) ? form[key].filter((v) => v !== value) : [...form[key], value] as never);

  const categories = SECTIONS.find((s) => s.slug === form.section)?.categories ?? [];

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrors([]);
    const body = {
      ...(editing ? {} : { slug: form.slug }),
      name: form.name,
      section: form.section,
      category: form.category,
      price: toPence(form.price),
      wasPrice: toPence(form.wasPrice),
      colours: form.colours,
      sizes: form.sizes,
      description: form.description,
      fit: form.fit,
      fabric: form.fabric,
      popularity: Number(form.popularity),
      isNew: form.isNew,
      active: form.active,
    };
    try {
      const d = await api<{ product: AdminProduct }>(editing ? `/products/${product.id}` : "/products", {
        method: editing ? "PATCH" : "POST",
        body,
      });
      onSaved(d.product);
    } catch (err) {
      const e = err as AdminError;
      setErrors(e.errors?.length ? e.errors : [e.message]);
      setSaving(false);
    }
  }

  return (
    <form className="admin-form" onSubmit={submit} noValidate>
      <h2>{editing ? `Edit ${product.name}` : "Add a product"}</h2>

      {errors.length > 0 && (
        <div className="admin-error" role="alert">
          <p>Please fix these:</p>
          <ul>{errors.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      )}

      <div className="admin-grid">
        <label>
          Name
          <input
            required
            value={form.name}
            onChange={(e) => {
              set("name", e.target.value);
              if (!slugTouched) set("slug", slugify(`${form.section} ${e.target.value}`));
            }}
          />
        </label>
        <label>
          Slug (web address)
          <input
            required
            value={form.slug}
            disabled={editing}
            aria-describedby="slug-help"
            onChange={(e) => {
              setSlugTouched(true);
              set("slug", e.target.value);
            }}
          />
          <small id="slug-help">
            {editing ? "Can't be changed after creation." : "Photos are matched by this, e.g. src/assets/products/<slug>.webp"}
          </small>
        </label>
        <label>
          Section
          <select value={form.section} onChange={(e) => setForm((f) => ({ ...f, section: e.target.value as typeof f.section, category: "" }))}>
            {SECTIONS.map((s) => <option key={s.slug} value={s.slug}>{s.label}</option>)}
          </select>
        </label>
        <label>
          Category
          <select required value={form.category} onChange={(e) => set("category", e.target.value)}>
            <option value="">Choose…</option>
            {categories.map((c) => <option key={c.slug} value={c.slug}>{c.label}</option>)}
          </select>
        </label>
        <label>
          Price (£)
          <input required inputMode="decimal" value={form.price} onChange={(e) => set("price", e.target.value)} />
        </label>
        <label>
          Was price (£)
          <input inputMode="decimal" value={form.wasPrice} aria-describedby="was-help" onChange={(e) => set("wasPrice", e.target.value)} />
          <small id="was-help">Only when on sale. Leave empty otherwise.</small>
        </label>
        <label>
          Popularity (0–100)
          <input inputMode="numeric" value={form.popularity} onChange={(e) => set("popularity", e.target.value)} />
        </label>
      </div>

      <fieldset>
        <legend>Colours</legend>
        <div className="admin-checks">
          {Object.entries(COLOURS).map(([key, c]) => (
            <label key={key}>
              <input type="checkbox" checked={form.colours.includes(key as never)} onChange={() => toggleIn("colours", key)} />
              <span className="dot" style={{ background: c.hex }} aria-hidden="true" /> {c.name}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Sizes</legend>
        <div className="admin-checks">
          {SIZE_ORDER.map((s) => (
            <label key={s}>
              <input type="checkbox" checked={form.sizes.includes(s)} onChange={() => toggleIn("sizes", s)} /> {s}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="admin-wide">
        Description
        <textarea rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} />
      </label>
      <div className="admin-grid">
        <label>
          Fit
          <input value={form.fit} onChange={(e) => set("fit", e.target.value)} />
        </label>
        <label>
          Fabric
          <input value={form.fabric} onChange={(e) => set("fabric", e.target.value)} />
        </label>
      </div>

      <div className="admin-checks">
        <label><input type="checkbox" checked={form.isNew} onChange={(e) => set("isNew", e.target.checked)} /> Show “New” tag</label>
        <label><input type="checkbox" checked={form.active} onChange={(e) => set("active", e.target.checked)} /> Visible in the shop</label>
      </div>

      <div className="admin-actions">
        <button type="submit" className="btn btn-accent" disabled={saving}>{saving ? "Saving…" : "Save product"}</button>
        <button type="button" className="btn btn-outline" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}
