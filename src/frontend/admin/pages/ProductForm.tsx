import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AdminLayout } from "../components/AdminLayout";
import {
  fetchAdminProducts,
  createProduct,
  updateProduct,
  uploadProductImage,
  deleteProductImage,
  type AdminProduct,
} from "../lib/admin-products-api";
import { CATEGORY_LABELS, type ProductCategory } from "../../lib/types";
import { resolveImageUrl } from "../../../shared/image";
import { PRODUCT_CATEGORIES } from "../../../shared/product";
import { COLLECTIONS, type CollectionSlug } from "../../../shared/collections";

export default function ProductForm() {
  const { id } = useParams<{ id: string }>();
  const isNew = id === "new" || !id;
  const navigate = useNavigate();

  const [product, setProduct] = useState<AdminProduct | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState<ProductCategory>("conjuntos");
  const [collection, setCollection] = useState<CollectionSlug | "">("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [sizesText, setSizesText] = useState("");
  const [active, setActive] = useState(true);
  const [loadStatus, setLoadStatus] = useState<"loading" | "ok" | "error">(isNew ? "ok" : "loading");
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (isNew) return;
    fetchAdminProducts()
      .then((all) => {
        const found = all.find((p) => p.id === id);
        if (!found) throw new Error("no encontrado");
        setProduct(found);
        setName(found.name);
        setCategory(found.category);
        setCollection(found.collection ?? "");
        setDescription(found.description ?? "");
        setPrice((found.priceCents / 100).toString());
        setSizesText(found.sizes.join(", "));
        setActive(found.active);
        setLoadStatus("ok");
      })
      .catch(() => setLoadStatus("error"));
  }, [id, isNew]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveStatus("saving");
    setErrorMessage("");
    const sizes = sizesText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const priceCents = Math.round(Number(price) * 100);

    try {
      if (isNew) {
        const created = await createProduct({ name, category, collection: collection || null, description, priceCents, sizes, active });
        navigate(`/admin/products/${created.id}`, { replace: true });
      } else if (id) {
        await updateProduct(id, { name, category, collection: collection || null, description, priceCents, sizes, active });
        setSaveStatus("idle");
      }
    } catch (err) {
      setSaveStatus("error");
      setErrorMessage(err instanceof Error ? err.message : "No se pudo guardar");
    }
  };

  const handleUpload = async (file: File) => {
    if (!id || isNew) return;
    setUploading(true);
    try {
      await uploadProductImage(id, file);
      const all = await fetchAdminProducts();
      setProduct(all.find((p) => p.id === id) ?? null);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "No se pudo subir la imagen");
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteImage = async (imageId: string) => {
    if (!id) return;
    await deleteProductImage(id, imageId);
    const all = await fetchAdminProducts();
    setProduct(all.find((p) => p.id === id) ?? null);
  };

  if (loadStatus === "loading") return <AdminLayout><p className="text-sm text-ink/50">Cargando…</p></AdminLayout>;
  if (loadStatus === "error") return <AdminLayout><p className="text-sm text-red-600">Producto no encontrado.</p></AdminLayout>;

  return (
    <AdminLayout>
      <Link to="/admin/products" className="text-sm text-pepy hover:underline">
        ← Volver al catálogo
      </Link>

      <h1 className="mt-4 font-serif text-2xl text-ink">{isNew ? "Nuevo producto" : "Editar producto"}</h1>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-ink/10 bg-white p-6 lg:col-span-2">
          <div>
            <label className="text-sm text-ink/70" htmlFor="name">
              Nombre
            </label>
            <input
              id="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-ink/15 px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label className="text-sm text-ink/70" htmlFor="category">
              Categoría
            </label>
            <select
              id="category"
              value={category}
              onChange={(e) => setCategory(e.target.value as ProductCategory)}
              className="mt-1 w-full rounded-xl border border-ink/15 px-3 py-2 text-sm text-ink"
            >
              {PRODUCT_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm text-ink/70" htmlFor="collection">
              Colección
            </label>
            <select
              id="collection"
              value={collection}
              onChange={(e) => setCollection(e.target.value as CollectionSlug | "")}
              className="mt-1 w-full rounded-xl border border-ink/15 px-3 py-2 text-sm text-ink"
            >
              <option value="">Sin colección</option>
              {COLLECTIONS.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-sm text-ink/70" htmlFor="description">
              Descripción
            </label>
            <textarea
              id="description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-xl border border-ink/15 px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label className="text-sm text-ink/70" htmlFor="price">
              Precio ($)
            </label>
            <input
              id="price"
              type="number"
              min="0"
              step="1"
              required
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="mt-1 w-full rounded-xl border border-ink/15 px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label className="text-sm text-ink/70" htmlFor="sizes">
              Talles (separados por coma)
            </label>
            <input
              id="sizes"
              required
              value={sizesText}
              onChange={(e) => setSizesText(e.target.value)}
              placeholder="S, M, L, XL"
              className="mt-1 w-full rounded-xl border border-ink/15 px-3 py-2 text-sm text-ink"
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-ink/70">
            <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
            Visible en la tienda
          </label>

          {saveStatus === "error" && <p className="text-sm text-red-600">{errorMessage}</p>}

          <button
            type="submit"
            disabled={saveStatus === "saving"}
            className="rounded-full bg-ink px-6 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
          >
            {saveStatus === "saving" ? "Guardando…" : isNew ? "Crear producto" : "Guardar cambios"}
          </button>
        </form>

        <div className="rounded-2xl border border-ink/10 bg-white p-6">
          <h2 className="text-sm font-medium text-ink">Fotos</h2>
          {isNew && <p className="mt-2 text-sm text-ink/50">Guardá el producto para poder subir fotos.</p>}
          {!isNew && (
            <>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {product?.images.map((img) => (
                  <div key={img.id} className="group relative aspect-square overflow-hidden rounded-xl bg-ink/5">
                    <img src={resolveImageUrl(img.r2Key)} alt="" className="h-full w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => handleDeleteImage(img.id)}
                      className="absolute top-1 right-1 rounded-full bg-white/90 px-2 py-0.5 text-xs text-red-600 opacity-0 transition group-hover:opacity-100"
                    >
                      Quitar
                    </button>
                  </div>
                ))}
              </div>
              <label className="mt-3 block cursor-pointer rounded-xl border border-dashed border-ink/20 px-3 py-4 text-center text-sm text-ink/60 hover:border-ink/40">
                {uploading ? "Subiendo…" : "Subir foto (JPG, PNG o WEBP, máx 5MB)"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  disabled={uploading}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleUpload(file);
                    e.target.value = "";
                  }}
                />
              </label>
            </>
          )}
        </div>
      </div>
    </AdminLayout>
  );
}
