import React from 'react';
import { Routes, Route } from 'react-router-dom';

// Pages
import HomePage from '../pages/HomePage';
import ShopPage from '../pages/ShopPage';
import CategoryPage from '../pages/CategoryPage';
import ProductDetailsPage from '../pages/ProductDetailsPage';
import SearchPage from '../pages/SearchPage';
import WishlistPage from '../pages/WishlistPage';
import CartPage from '../pages/CartPage';
import CheckoutPage from '../pages/CheckoutPage';
import MyOrdersPage from '../pages/MyOrdersPage';
import AccountPage from '../pages/AccountPage';
import AboutPage from '../pages/AboutPage';
import ContactPage from '../pages/ContactPage';
import FAQPage from '../pages/FAQPage';
import OffersPage from '../pages/OffersPage';
import BlogPage from '../pages/BlogPage';
import PrivacyPolicyPage from '../pages/PrivacyPolicyPage';
import TermsPage from '../pages/TermsPage';
import ShippingPolicyPage from '../pages/ShippingPolicyPage';
import ReturnPolicyPage from '../pages/ReturnPolicyPage';
import NotFoundPage from '../pages/NotFoundPage';
import OrderConfirmationPage from '../pages/OrderConfirmationPage';
import OfferLandingPage from '../pages/OfferLandingPage';
import QROfferClaimPage from '../pages/QROfferClaimPage';
import StoresPage from '../pages/StoresPage';

export default function AppRouter() {
  return (
    <Routes>
      {/* 1. Core Commerce Routes */}
      <Route path="/" element={<HomePage />} />
      <Route path="/shop" element={<ShopPage />} />
      <Route path="/categories/:slug" element={<CategoryPage />} />
      <Route path="/product/:slug" element={<ProductDetailsPage />} />
      <Route path="/search" element={<SearchPage />} />
      <Route path="/wishlist" element={<WishlistPage />} />
      <Route path="/cart" element={<CartPage />} />

      {/* 2. Customer & Checkout Flow Routes */}
      <Route path="/checkout" element={<CheckoutPage />} />
      <Route path="/my-orders" element={<MyOrdersPage />} />
      <Route path="/order-confirmation/:orderId" element={<OrderConfirmationPage />} />
      <Route path="/profile" element={<AccountPage />} />
      <Route path="/account" element={<AccountPage />} />

      {/* 3. Brand & Informational Routes */}
      <Route path="/about" element={<AboutPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/stores" element={<StoresPage />} />
      <Route path="/faq" element={<FAQPage />} />
      <Route path="/offers" element={<OffersPage />} />
      <Route path="/offers/:offerId" element={<OfferLandingPage />} />

      {/* QR Offer Claim — dynamic token from QR code scan */}
      <Route path="/offer/claim/:token" element={<QROfferClaimPage />} />
      <Route path="/blog" element={<BlogPage />} />

      {/* 4. Policy Routes */}
      <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
      <Route path="/terms-and-conditions" element={<TermsPage />} />
      <Route path="/shipping-policy" element={<ShippingPolicyPage />} />
      <Route path="/return-policy" element={<ReturnPolicyPage />} />

      {/* 5. 404 Wildcard Fallback */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
