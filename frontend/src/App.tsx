import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ProtectedRoute } from './components/Guards';
import { SVSChatbot } from './components/SVSChatbot';

// Load route screens only when visited to keep the initial JavaScript small.
const HomePage = lazy(() => import('./pages/HomePage').then((module) => ({ default: module.HomePage })));
const LoginPage = lazy(() => import('./pages/LoginPage').then((module) => ({ default: module.LoginPage })));
const RegisterPage = lazy(() => import('./pages/RegisterPage').then((module) => ({ default: module.RegisterPage })));
const AuthCallbackPage = lazy(() => import('./pages/AuthCallbackPage').then((module) => ({ default: module.AuthCallbackPage })));
const OnboardingPage = lazy(() => import('./pages/OnboardingPage').then((module) => ({ default: module.OnboardingPage })));
const BuyerMarketplace = lazy(() => import('./pages/BuyerMarketplace').then((module) => ({ default: module.BuyerMarketplace })));
const FarmerDashboard = lazy(() => import('./pages/FarmerDashboard').then((module) => ({ default: module.FarmerDashboard })));
const BuyerDashboard = lazy(() => import('./pages/BuyerDashboard').then((module) => ({ default: module.BuyerDashboard })));
const MyListingsPage = lazy(() => import('./pages/MyListingsPage').then((module) => ({ default: module.MyListingsPage })));
const CreateListingPage = lazy(() => import('./pages/CreateListingPage').then((module) => ({ default: module.CreateListingPage })));
const ListingOffersPage = lazy(() => import('./pages/ListingOffersPage').then((module) => ({ default: module.ListingOffersPage })));
const BuyerOffersPage = lazy(() => import('./pages/BuyerOffersPage').then((module) => ({ default: module.BuyerOffersPage })));
const OrdersPage = lazy(() => import('./pages/OrdersPage').then((module) => ({ default: module.OrdersPage })));
const TransportHubPage = lazy(() => import('./pages/TransportHubPage').then((module) => ({ default: module.TransportHubPage })));
const CurrentPricePage = lazy(() => import('./pages/CurrentPricePage').then((module) => ({ default: module.CurrentPricePage })));
const FuturePricePage = lazy(() => import('./pages/FuturePricePage').then((module) => ({ default: module.FuturePricePage })));

function DashboardRedirect() {
  const { user, isLoading, needsOnboarding } = useAuth();
  if (isLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (needsOnboarding) return <Navigate to="/onboarding" replace />;
  return <Navigate to={user.role === 'farmer' ? '/farmer/dashboard' : '/buyer/dashboard'} replace />;
}

function AppLayout() {
  return (
    <div className="flex flex-col min-h-screen bg-cream-50 text-forest-950">
      <Navbar />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer />
      {/* SVS – Smart Value System: Farmer-only Floating AI Price Assistant
           Renders nothing for buyers and unauthenticated users (self-guarded). */}
      <SVSChatbot />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <LanguageProvider>
        <AuthProvider>
          <Suspense fallback={<div className="min-h-[50vh] grid place-items-center text-forest-700">Loading FairFarm...</div>}>
          <Routes>
            <Route element={<AppLayout />}>
              {/* Public & Common Routes */}
              <Route path="/" element={<HomePage />} />
              <Route path="/marketplace" element={<BuyerMarketplace />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/auth/callback" element={<AuthCallbackPage />} />
              <Route path="/onboarding" element={<OnboardingPage />} />
              <Route path="/dashboard" element={<DashboardRedirect />} />

              {/* Agricultural Market Prices & Predictions */}
              <Route path="/prices/current" element={<CurrentPricePage />} />
              <Route path="/current-price" element={<Navigate to="/prices/current" replace />} />
              <Route path="/prices/future" element={<FuturePricePage />} />
              <Route path="/future-price" element={<Navigate to="/prices/future" replace />} />
              <Route path="/price-prediction" element={<Navigate to="/prices/future" replace />} />

              {/* Farmer Routes */}
              {/* Signed-in users of either role */}
              <Route element={<ProtectedRoute />}>
                <Route path="/orders" element={<OrdersPage />} />
              </Route>

              <Route element={<ProtectedRoute allowedRoles={['farmer']} />}>
                <Route path="/farmer/dashboard" element={<FarmerDashboard />} />
                <Route path="/farmer/listings" element={<MyListingsPage />} />
                <Route path="/farmer/listings/new" element={<CreateListingPage />} />
                <Route path="/farmer/listings/:id/offers" element={<ListingOffersPage />} />
                <Route path="/farmer/transport" element={<TransportHubPage />} />
              </Route>

              {/* Buyer Routes */}
              <Route element={<ProtectedRoute allowedRoles={['buyer']} />}>
                <Route path="/buyer/dashboard" element={<BuyerDashboard />} />
                <Route path="/buyer/offers" element={<BuyerOffersPage />} />
              </Route>

              {/* Catch-all fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
          </Suspense>
        </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
}
