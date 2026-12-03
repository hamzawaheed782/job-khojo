import { useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './auth/AuthContext.jsx';
import AccountMenu from './components/AccountMenu.jsx';
import LoginPage from './pages/LoginPage.jsx';
import OnboardingPage from './pages/OnboardingPage.jsx';
import ResumeEditPage from './pages/ResumeEditPage.jsx';
import ResumeReviewPage from './pages/ResumeReviewPage.jsx';
import JobsPage from './pages/JobsPage.jsx';
import { APP_NAME } from './config.js';

function destination(user) {
  return user?.hasResume ? '/jobs' : '/onboarding';
}

function AuthenticatedLayout({ children }) {
  const { loading, user, authError, refreshAuth } = useAuth();
  const [retryError, setRetryError] = useState('');
  if (loading) return <div className="page-loading" role="status">Loading {APP_NAME}…</div>;
  if (authError) {
    async function retryAuth() {
      try {
        await refreshAuth();
        setRetryError('');
      } catch (error) {
        setRetryError(error.message);
      }
    }

    return (
      <main className="narrow-page">
        <p className="inline-error" role="alert">{retryError || authError}</p>
        <button className="button button-secondary" type="button" onClick={retryAuth}>Retry</button>
      </main>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return (
    <div className="app-shell">
      <header className="topbar">
        <Link className="brand" to="/">{APP_NAME}</Link>
        <AccountMenu />
      </header>
      {children}
    </div>
  );
}

function AuthPage({ mode }) {
  const { loading, user } = useAuth();
  if (!loading && user) return <Navigate to={destination(user)} replace />;
  return <LoginPage mode={mode} />;
}

function AppRoutes() {
  const { loading, user } = useAuth();
  const location = useLocation();

  if (loading && location.pathname !== '/login' && location.pathname !== '/register') {
    return <div className="page-loading" role="status">Loading {APP_NAME}…</div>;
  }

  return (
    <Routes>
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route
        path="/"
        element={user ? <Navigate to={destination(user)} replace /> : <Navigate to="/login" replace />}
      />
      <Route path="/onboarding" element={<AuthenticatedLayout><OnboardingPage /></AuthenticatedLayout>} />
      <Route path="/onboarding/review" element={<AuthenticatedLayout><ResumeReviewPage /></AuthenticatedLayout>} />
      <Route path="/resume/edit" element={<AuthenticatedLayout><ResumeEditPage /></AuthenticatedLayout>} />
      <Route path="/jobs" element={<AuthenticatedLayout><JobsPage /></AuthenticatedLayout>} />
      <Route path="/jobs/:jobId" element={<AuthenticatedLayout><JobsPage /></AuthenticatedLayout>} />
      <Route path="*" element={<Navigate to={user ? destination(user) : '/login'} replace />} />
    </Routes>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}

export default App;
