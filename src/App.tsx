"use client";

import type { ReactNode } from "react";
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { AuthProvider } from "./auth/AuthProvider";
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
import { Toaster } from "./components/ui/sonner";
import AuthCallback from "./pages/AuthCallback";
import SetPassword from "./pages/SetPassword";
import UpdatesPage from "./pages/UpdatesPage";
import { UpdatesProvider } from "./features/updates/UpdatesProvider";

/** Header, page and footer. Shared with src/entry-server.tsx. */
export function RoutedApp() {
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
          <Route path="/" element={<HomePage onNavigate={handleNavigate} />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/services" element={<ServicesPage onNavigate={handleNavigate} />} />
          <Route path="/resources" element={<ResourcesPage />} />
          <Route path="/resources/:slug" element={<ArticlePage />} />
          <Route path="/updates" element={<UpdatesPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/terms-of-service" element={<TermsOfServicePage />} />
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/auth/set-password" element={<SetPassword />} />
          {/* The booking page was removed. Old links and bookmarks go to the contact form. */}
          <Route path="/booking" element={<Navigate to="/contact" replace />} />
        </Routes>
      </main>
      <Footer />
      <Toaster />
    </div>
  );
}

export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <UpdatesProvider>{children}</UpdatesProvider>
    </AuthProvider>
  );
}

export default function App() {
  return (
    <HelmetProvider>
      <AppProviders>
        <BrowserRouter>
          <RoutedApp />
        </BrowserRouter>
      </AppProviders>
    </HelmetProvider>
  );
}
