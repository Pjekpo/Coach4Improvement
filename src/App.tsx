"use client";

import { useState } from "react";
import { BrowserRouter, Routes, Route, useNavigate } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { AuthProvider } from "./auth/AuthProvider";
import BookingPage from "./pages/BookingPage";
import ApiBookingPage from "./pages/ApiBookingPage";
import { bookingApiEnabled } from "./lib/bookingApi";
import { Header } from "./components/Header";
import { Footer } from "./components/Footer";
import { HomePage } from "./components/HomePage";
import { AboutPage } from "./components/AboutPage";
import { ServicesPage } from "./components/ServicesPage";
import { ContactPage } from "./components/ContactPage";
import { PrivacyPolicyPage } from "./components/PrivacyPolicyPage";
import { TermsOfServicePage } from "./components/TermsOfServicePage";
import ResourcesPage from "./components/ResourcesPage";
import { ArticlePage } from "./components/ArticlePage";
import { BookingModal } from "./components/BookingModal";
import { Toaster } from "./components/ui/sonner";
import AuthCallback from "./pages/AuthCallback";
import SetPassword from "./pages/SetPassword";

function RoutedApp() {
  const navigate = useNavigate();

  const handleNavigate = (page: string) => {
    // Map legacy page keys to paths so existing components work
    const map: Record<string, string> = {
      home: "/",
      about: "/about",
      services: "/services",
      resources: "/resources",
      contact: "/contact",
    };
    navigate(map[page] ?? "/");
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage onNavigate={handleNavigate} onOpenBooking={() => navigate('/booking')} />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/services" element={<ServicesPage onOpenBooking={() => navigate('/booking')} />} />
          <Route path="/resources" element={<ResourcesPage />} />
          <Route path="/resources/:slug" element={<ArticlePage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/terms-of-service" element={<TermsOfServicePage />} />
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/auth/set-password" element={<SetPassword />} />
          {/* VITE_BOOKING_API_URL switches booking to the .NET Booking API; otherwise Supabase is used. */}
          <Route path="/booking" element={bookingApiEnabled ? <ApiBookingPage /> : <BookingPage />} />
        </Routes>
      </main>
      <Footer />
      <Toaster />
    </div>
  );
}

export default function App() {
  return (
    <HelmetProvider>
      <AuthProvider>
        <BrowserRouter>
          <RoutedApp />
        </BrowserRouter>
      </AuthProvider>
    </HelmetProvider>
  );
}
