import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AdminLayout } from "../components/AdminLayout";
import { fetchAdminProducts, type AdminProduct } from "../lib/admin-products-api";
import { formatPrice } from "../../lib/format";
import { CATEGORY_LABELS } from "../../lib/types";
import { resolveImageUrl } from "../../../shared/image";

export default function Products() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");

  useEffect(() => {
    fetchAdminProducts()
      .then((data) => {
        setProducts(data);
        setStatus("ok");
      })
      .catch(() => setStatus("error"));
  }, []);

  return (
    <AdminLayout>
      <div className="flex items-center justify-between">
        <h1 className="font-serif text-2xl text-ink">Catálogo</h1>
        <Link
          to="/admin/products/new"
          className="rounded-full bg-ink px-4 py-2 text-sm font-medium text-white hover:opacity-90"
        >
          Nuevo producto
        </Link>
      </div>

      {status === "loading" && <p className="mt-6 text-sm text-ink/50">Cargando…</p>}
      {status === "error" && <p className="mt-6 text-sm text-red-600">No se pudo cargar el catálogo.</p>}

      {status === "ok" && (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p) => (
            <Link
              key={p.id}
              to={`/admin/products/${p.id}`}
              className={`rounded-2xl border border-ink/10 bg-white p-4 transition hover:border-ink/30 ${!p.active ? "opacity-50" : ""}`}
            >
              <div className="aspect-square overflow-hidden rounded-xl bg-ink/5">
                {p.images[0] && (
                  <img src={resolveImageUrl(p.images[0].r2Key)} alt={p.name} className="h-full w-full object-cover" />
                )}
              </div>
              <p className="mt-3 text-xs font-medium tracking-wide text-pepy uppercase">
                {CATEGORY_LABELS[p.category]}
              </p>
              <p className="font-serif text-lg text-ink">{p.name}</p>
              <div className="mt-1 flex items-center justify-between text-sm text-ink/60">
                <span>{formatPrice(p.priceCents)}</span>
                <span>{p.active ? "Activo" : "Inactivo"}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </AdminLayout>
  );
}
