import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { AppShell } from './components/AppShell';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { DashboardPage } from './pages/DashboardPage';
import { ProductsPage } from './pages/ProductsPage';
import { InventoryPage } from './pages/InventoryPage';
import { ImportsPage } from './pages/ImportsPage';
import { IntelligencePage } from './pages/IntelligencePage';
import { SalesAnalyticsPage } from './pages/SalesAnalyticsPage';
import { AIAssistantPage } from './pages/AIAssistantPage';
import { CrmCampaignsPage } from './pages/CrmCampaignsPage';
import { StoresSettingsPage } from './pages/StoresSettingsPage';
import { StorefrontPage } from './pages/StorefrontPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/s/:slug" element={<StorefrontPage />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/onboarding" element={<OnboardingPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/products" element={<ProductsPage />} />
              <Route path="/inventory" element={<InventoryPage />} />
              <Route path="/imports" element={<ImportsPage />} />
              <Route path="/intelligence" element={<IntelligencePage />} />
              <Route path="/sales" element={<SalesAnalyticsPage />} />
              <Route path="/assistant" element={<AIAssistantPage />} />
              <Route path="/crm" element={<CrmCampaignsPage />} />
              <Route path="/settings" element={<StoresSettingsPage />} />
            </Route>
          </Route>

          <Route element={<ProtectedRoute adminOnly />}>
            <Route element={<AppShell />}>
              <Route path="/admin" element={<AdminDashboardPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
