import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AdminLayout } from "../components/AdminLayout";
import { Card, Empty, ErrorText, Loading, PageHeader, cx, fmtAgo, inputClass, useLoad } from "../components/ui";
import { fetchCustomers } from "../lib/admin-api";
import { formatPrice } from "../../lib/format";

export default function Customers() {
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const t = window.setTimeout(() => setQ(text.trim()), 300);
    return () => window.clearTimeout(t);
  }, [text]);
  const { data, error, loading } = useLoad(() => fetchCustomers(q), [q]);

  return (
    <AdminLayout>
      <PageHeader title="Clientas" subtitle="Se crean solas con cada pedido, reconocidas por el teléfono." />
      <input
        type="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Buscar por nombre o teléfono…"
        className={cx(inputClass, "mb-4 max-w-md")}
      />
      <ErrorText>{error}</ErrorText>
      <Card padded={false}>
        {loading && !data && <Loading />}
        {data && data.length === 0 && <Empty>No hay clientas con esa búsqueda.</Empty>}
        {data && data.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/60 text-xs text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Clienta</th>
                  <th className="hidden px-4 py-2.5 font-medium sm:table-cell">Zona</th>
                  <th className="px-4 py-2.5 text-right font-medium">Compras</th>
                  <th className="px-4 py-2.5 text-right font-medium">Total</th>
                  <th className="hidden px-4 py-2.5 font-medium md:table-cell">Última</th>
                </tr>
              </thead>
              <tbody>
                {data.map((c) => (
                  <tr key={c.id} onClick={() => navigate(`/admin/customers/${c.id}`)} className="cursor-pointer border-b border-slate-100 last:border-0 hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{c.name}</p>
                      <p className="text-xs text-slate-400">{c.phone}</p>
                    </td>
                    <td className="hidden px-4 py-3 text-slate-600 sm:table-cell">{[c.city, c.department].filter(Boolean).join(", ") || "—"}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{c.orders}</td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums">{formatPrice(c.spentCents)}</td>
                    <td className="hidden px-4 py-3 text-slate-500 md:table-cell">{c.lastOrderAt ? fmtAgo(c.lastOrderAt) : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </AdminLayout>
  );
}
