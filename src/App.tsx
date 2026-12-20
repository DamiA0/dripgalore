import { lazy, Suspense, useEffect } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import DemoBanner from "./components/DemoBanner";
import AppStatus from "./components/AppStatus";
import Header from "./components/Header";
import Footer from "./components/Footer";
import Home from "./pages/Home";
import Shop from "./pages/Shop";
import ProductPage from "./pages/ProductPage";
import NotFound from "./pages/NotFound";
import BasketPage from "./pages/BasketPage";
import CheckoutPage from "./pages/CheckoutPage";
import HelpLauncher from "./components/HelpLauncher";
import HelpPage from "./pages/HelpPage";
import { AboutPage, CreditsPage, PrivacyPage } from "./pages/InfoPages";
import CheckoutSuccess from "./pages/CheckoutSuccess";
import { LoadingBlock } from "./components/Status";

// Sign-in pages are loaded only when opened, so shoppers never download Clerk's code
const AuthLayout = lazy(() => import("./auth/AuthLayout"));
const AccountPage = lazy(() => import("./pages/account/AccountPage"));
const CompleteAccountPage = lazy(() => import("./pages/account/CompleteAccountPage"));
const SsoCallbackPage = lazy(() => import("./pages/account/SsoCallbackPage"));
const ProfilePage = lazy(() => import("./pages/account/ProfilePage"));
const SignInPage = lazy(() => import("./pages/account/SignInPage"));
const SignUpPage = lazy(() => import("./pages/account/SignUpPage"));
const AdminPage = lazy(() => import("./pages/admin/AdminPage"));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <a className="skip-link" href="#main">Skip to content</a>
      <DemoBanner />
      <AppStatus />
      <Header />
      <main id="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/shop/:gender" element={<Shop />} />
          <Route path="/shop/:gender/:category" element={<Shop />} />
          <Route path="/product/:slug" element={<ProductPage />} />
          <Route path="/basket" element={<BasketPage />} />
          <Route path="/checkout/success" element={<CheckoutSuccess />} />
          <Route path="/help" element={<HelpPage />} />
          <Route path="/help/:topic" element={<HelpPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/credits" element={<CreditsPage />} />
          <Route
            element={
              <Suspense fallback={<div className="container"><LoadingBlock /></div>}>
                <AuthLayout />
              </Suspense>
            }
          >
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/account/profile" element={<ProfilePage />} />
            <Route path="/account/complete" element={<CompleteAccountPage />} />
            <Route path="/sso-callback" element={<SsoCallbackPage />} />
            <Route path="/sign-in" element={<SignInPage />} />
            <Route path="/sign-up" element={<SignUpPage />} />
            <Route path="/admin" element={<AdminPage />} />
          </Route>
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
      <HelpLauncher />
    </>
  );
}