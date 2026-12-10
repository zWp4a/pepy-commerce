import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import Home from "./public/pages/Home";
import NotFound from "./public/pages/NotFound";
import { AdminAuthProvider } from "./admin/lib/admin-auth-context";
import { ProtectedRoute } from "./admin/components/ProtectedRoute";

// El panel se baja aparte: quien entra a la tienda no carga nada del backoffice.
const Login = lazy(() => import("./admin/pages/Login"));
const Dashboard = lazy(() => import("./admin/pages/Dashboard"));
const Orders = lazy(() => import("./admin/pages/Orders"));
const OrderNew = lazy(() => import("./admin/pages/OrderNew"));
const OrderDetail = lazy(() => import("./admin/pages/OrderDetail"));
const Deliveries = lazy(() => import("./admin/pages/Deliveries"));
const Customers = lazy(() => import("./admin/pages/Customers"));
const CustomerDetail = lazy(() => import("./admin/pages/CustomerDetail"));
const Users = lazy(() => import("./admin/pages/Users"));
const Integrations = lazy(() => import("./admin/pages/Integrations"));
const Products = lazy(() => import("./admin/pages/Products"));
const ProductForm = lazy(() => import("./admin/pages/ProductForm"));
const Account = lazy(() => import("./admin/pages/Account"));
const Activity = lazy(() => import("./admin/pages/Activity"));
const DataIO = lazy(() => import("./admin/pages/DataIO"));

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/producto/:slug" element={<Home />} />
      <Route
        path="/admin/*"
        element={
          <AdminAuthProvider>
            <Suspense fallback={<p className="py-16 text-center text-sm text-slate-400">Cargando…</p>}>
            <Routes>
              <Route path="login" element={<Login />} />
              <Route
                index
                element={
                  <ProtectedRoute>
                    <Dashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="orders"
                element={
                  <ProtectedRoute>
                    <Orders />
                  </ProtectedRoute>
                }
              />
              <Route
                path="orders/new"
                element={
                  <ProtectedRoute>
                    <OrderNew />
                  </ProtectedRoute>
                }
              />
              <Route
                path="orders/:id"
                element={
                  <ProtectedRoute>
                    <OrderDetail />
                  </ProtectedRoute>
                }
              />
              <Route
                path="deliveries"
                element={
                  <ProtectedRoute>
                    <Deliveries />
                  </ProtectedRoute>
                }
              />
              <Route
                path="customers"
                element={
                  <ProtectedRoute>
                    <Customers />
                  </ProtectedRoute>
                }
              />
              <Route
                path="customers/:id"
                element={
                  <ProtectedRoute>
                    <CustomerDetail />
                  </ProtectedRoute>
                }
              />
              <Route
                path="users"
                element={
                  <ProtectedRoute>
                    <Users />
                  </ProtectedRoute>
                }
              />
              <Route
                path="integrations"
                element={
                  <ProtectedRoute>
                    <Integrations />
                  </ProtectedRoute>
                }
              />
              <Route
                path="products"
                element={
                  <ProtectedRoute>
                    <Products />
                  </ProtectedRoute>
                }
              />
              <Route
                path="products/:id"
                element={
                  <ProtectedRoute>
                    <ProductForm />
                  </ProtectedRoute>
                }
              />
              <Route
                path="account"
                element={
                  <ProtectedRoute>
                    <Account />
                  </ProtectedRoute>
                }
              />
              <Route
                path="activity"
                element={
                  <ProtectedRoute>
                    <Activity />
                  </ProtectedRoute>
                }
              />
              <Route
                path="data"
                element={
                  <ProtectedRoute>
                    <DataIO />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Routes>
            </Suspense>
          </AdminAuthProvider>
        }
      />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
