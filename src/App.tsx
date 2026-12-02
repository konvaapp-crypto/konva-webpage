import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { ProtectedRoute } from './components/ProtectedRoute.tsx';
import { SplashScreen } from './components/SplashScreen.tsx';
import { AuthProvider, useAuth } from './contexts/AuthContext.tsx';
import { useRuntimeConfig } from './hooks/useRuntimeConfig.ts';
import { AdminLayout } from './layouts/AdminLayout.tsx';
import { AboutPage } from './pages/AboutPage.tsx';
import { AssistantPage } from './pages/AssistantPage.tsx';
import { ContactPage } from './pages/ContactPage.tsx';
import { DeepLinkFallbackPage } from './pages/DeepLinkFallbackPage.tsx';
import { DownloadPage } from './pages/DownloadPage.tsx';
import { FeaturesPage } from './pages/FeaturesPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { PrivacyPage } from './pages/PrivacyPage.tsx';
import { TermsPage } from './pages/TermsPage.tsx';
import { APP_ADMIN_ROUTES } from './routes/adminRoutes.tsx';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [pathname]);
  return null;
}

function ExternalRedirect({ url, fallbackTo }: { url: string | null; fallbackTo: string }) {
  useEffect(() => {
    if (url) {
      window.location.replace(url);
    }
  }, [url]);

  if (!url) {
    return <Navigate to={fallbackTo} replace />;
  }
  return (
    <div className="min-h-screen bg-[#0D0D20] text-slate-300 flex items-center justify-center p-6 text-sm">
      Redirecting to KONVA service...
    </div>
  );
}

function AppRoutes() {
  const { initializingApp } = useAuth();
  const { portalMode, adminPortalUrl } = useRuntimeConfig();
  const showPublicRoutes = portalMode !== 'admin';
  const showAdminRoutes = portalMode !== 'public';

  return (
    <>
      <SplashScreen ready={!initializingApp} />
      <BrowserRouter>
        <ScrollToTop />
        <Routes>
          {showPublicRoutes && (
            <>
              {/* Public KONVA Website */}
              <Route path="/" element={<HomePage />} />
              <Route path="/download" element={<DownloadPage />} />
              <Route path="/features" element={<FeaturesPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/assistant" element={<AssistantPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/terms" element={<TermsPage />} />

              {/* Android App Links Web Fallbacks */}
              <Route path="/u/:handle" element={<DeepLinkFallbackPage kind="profile" />} />
              <Route path="/post/:id" element={<DeepLinkFallbackPage kind="post" />} />
              <Route path="/plug/:handle" element={<DeepLinkFallbackPage kind="plug" />} />
              <Route path="/hidie/:id" element={<DeepLinkFallbackPage kind="hidie" />} />
              <Route path="/announcements/:id" element={<DeepLinkFallbackPage kind="announcement" />} />
            </>
          )}

          {showAdminRoutes ? (
            <>
              {/* Separate Protected Admin Portal */}
              <Route path="/admin/login" element={<LoginPage />} />
              <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="/login" element={<Navigate to="/admin/login" replace />} />
              <Route path="/overview" element={<Navigate to="/admin/dashboard" replace />} />

              <Route
                element={
                  <ProtectedRoute>
                    <AdminLayout />
                  </ProtectedRoute>
                }
              >
                {APP_ADMIN_ROUTES.map((route) => (
                  <Route
                    key={route.path}
                    path={route.path}
                    element={
                      <ProtectedRoute
                        permission={route.permission}
                        superAdminOnly={route.superAdminOnly}
                        moduleName={route.moduleName}
                      >
                        {route.element}
                      </ProtectedRoute>
                    }
                  />
                ))}
              </Route>
            </>
          ) : (
            <>
              <Route
                path="/admin/*"
                element={<ExternalRedirect url={adminPortalUrl} fallbackTo="/" />}
              />
              <Route
                path="/login"
                element={<ExternalRedirect url={adminPortalUrl} fallbackTo="/" />}
              />
            </>
          )}

          <Route
            path="*"
            element={
              <Navigate to={portalMode === 'admin' ? '/admin/dashboard' : '/'} replace />
            }
          />
        </Routes>
      </BrowserRouter>
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </ErrorBoundary>
  );
}
