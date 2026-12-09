import { Routes, Route, Navigate } from "react-router-dom";
import Home from "./public/pages/Home";
import NotFound from "./public/pages/NotFound";
import Login from "./admin/pages/Login";
import Dashboard from "./admin/pages/Dashboard";
import OrderDetail from "./admin/pages/OrderDetail";
import Products from "./admin/pages/Products";
import ProductForm from "./admin/pages/ProductForm";
import { AdminAuthProvider } from "./admin/lib/admin-auth-context";
import { ProtectedRoute } from "./admin/components/ProtectedRoute";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/producto/:slug" element={<Home />} />
      <Route
        path="/admin/*"
        element={
          <AdminAuthProvider>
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
                path="orders/:id"
                element={
                  <ProtectedRoute>
                    <OrderDetail />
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
              <Route path="*" element={<Navigate to="/admin" replace />} />
            </Routes>
          </AdminAuthProvider>
        }
      />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
