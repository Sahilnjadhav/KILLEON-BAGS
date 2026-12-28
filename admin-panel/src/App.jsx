import { Routes, Route, Navigate } from 'react-router-dom';
import { AdminProvider, useAdmin } from './context/AdminContext';
import { DataProvider } from './context/DataContext';
import AdminLayout from './components/layout/AdminLayout';

// Auth
import LoginPage from './pages/LoginPage';

// Pages
import DashboardPage from './pages/DashboardPage';
import CategoriesPage from './pages/CategoriesPage';
import SubcategoriesPage from './pages/SubcategoriesPage';
import ProductsPage from './pages/ProductsPage';
import InventoryPage from './pages/InventoryPage';
import OrdersPage from './pages/OrdersPage';
import CustomersPage from './pages/CustomersPage';
import StoresPage from './pages/StoresPage';
import OffersPage from './pages/OffersPage';
import QRCardsPage from './pages/QRCardsPage';
import NotFoundPage from './pages/NotFoundPage';

// Content & Policies
import HomepageContentPage from './pages/content/HomepageContentPage';
import AboutUsContentPage from './pages/content/AboutUsContentPage';
import ContactUsContentPage from './pages/content/ContactUsContentPage';
import PrivacyPolicyContentPage from './pages/content/PrivacyPolicyContentPage';
import TermsContentPage from './pages/content/TermsContentPage';
import ShippingContentPage from './pages/content/ShippingContentPage';
import ReturnContentPage from './pages/content/ReturnContentPage';
import FAQsContentPage from './pages/content/FAQsContentPage';
import FooterContentPage from './pages/content/FooterContentPage';
import SettingsPage from './pages/SettingsPage';

function ProtectedRoute({ children }) {
  const { isAuthenticated, authLoading } = useAdmin();

  if (authLoading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: 'var(--color-cream-bg)' }}>
        <div style={{ color: 'var(--color-primary-chocolate)', fontWeight: 600 }}>Loading administration portal...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <AdminLayout>{children}</AdminLayout>;
}

export default function App() {
  return (
    <AdminProvider>
      <DataProvider>
        <Routes>
          {/* Public Login Route */}
          <Route path="/login" element={<LoginPage />} />

          {/* Redirect root → dashboard */}
          <Route path="/" element={<Navigate to="/dashboard" replace />} />

          {/* Protected Admin Routes */}
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/categories"
            element={
              <ProtectedRoute>
                <CategoriesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/subcategories"
            element={
              <ProtectedRoute>
                <SubcategoriesPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/products"
            element={
              <ProtectedRoute>
                <ProductsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/inventory"
            element={
              <ProtectedRoute>
                <InventoryPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/orders"
            element={
              <ProtectedRoute>
                <OrdersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/customers"
            element={
              <ProtectedRoute>
                <CustomersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/offers"
            element={
              <ProtectedRoute>
                <OffersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/qr-cards"
            element={
              <ProtectedRoute>
                <QRCardsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/stores"
            element={
              <ProtectedRoute>
                <StoresPage />
              </ProtectedRoute>
            }
          />

          {/* Website Content Management */}
          <Route
            path="/content/homepage"
            element={
              <ProtectedRoute>
                <HomepageContentPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/content/about"
            element={
              <ProtectedRoute>
                <AboutUsContentPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/content/contact"
            element={
              <ProtectedRoute>
                <ContactUsContentPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/content/privacy-policy"
            element={
              <ProtectedRoute>
                <PrivacyPolicyContentPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/content/terms"
            element={
              <ProtectedRoute>
                <TermsContentPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/content/shipping"
            element={
              <ProtectedRoute>
                <ShippingContentPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/content/returns"
            element={
              <ProtectedRoute>
                <ReturnContentPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/content/faqs"
            element={
              <ProtectedRoute>
                <FAQsContentPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/content/footer"
            element={
              <ProtectedRoute>
                <FooterContentPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <SettingsPage />
              </ProtectedRoute>
            }
          />

          {/* Catch-all 404 */}
          <Route
            path="*"
            element={
              <ProtectedRoute>
                <NotFoundPage />
              </ProtectedRoute>
            }
          />
        </Routes>
      </DataProvider>
    </AdminProvider>
  );
}
