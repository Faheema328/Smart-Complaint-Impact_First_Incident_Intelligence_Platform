import React, { Suspense, lazy, useState, useEffect } from 'react';
import { useAuth } from './context/AuthContext';
import Header from './components/layout/Header';
import Footer from './components/layout/Footer';
import LandingView from './views/LandingView';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { LoadingSkeleton } from './components/common/LoadingSkeleton';

const CitizenReportView = lazy(() => import('./views/CitizenReportView'));
const AdminPriorityQueueView = lazy(() => import('./views/AdminPriorityQueueView'));
const OperatorIncidentView = lazy(() => import('./views/OperatorIncidentView'));
const AdminStaffManagementView = lazy(() => import('./views/AdminStaffManagementView'));
const OperationsAnalyticsView = lazy(() => import('./views/OperationsAnalyticsView'));
const HealthCheckPage = lazy(() => import('./pages/HealthCheckPage'));

const App: React.FC = () => {
  const { currentRole, currentView, setCurrentView } = useAuth();
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | 'admin'>('login');

  const handleOpenAuthModal = (mode: 'login' | 'register' | 'admin' = 'login') => {
    setAuthModalMode(mode);
    setIsAuthModalOpen(true);
  };

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [currentView]);


  const handleNavigate = (viewStr: string) => {
    setCurrentView(viewStr);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
    }
  };

  const renderMainView = () => {
    // System Status is restricted to authenticated Admin and Operator roles
    if (currentView === 'health' && (currentRole === 'ROLE_ADMIN' || currentRole === 'ROLE_OPERATOR')) {
      return <HealthCheckPage onNavigate={handleNavigate} onOpenAuthModal={handleOpenAuthModal} />;
    }

    // Public visitors always see the public landing experience
    if (!currentRole) {
      return (
        <LandingView
          onOpenAuthModal={(mode?: any) => handleOpenAuthModal((mode || 'login') as any)}
        />
      );
    }

    // ROLE_USER: citizen/student/staff complaint submission and access to their own permitted complaint information only
    if (currentRole === 'ROLE_USER') {
      return <CitizenReportView />;
    }

    // ROLE_OPERATOR: operational workspace and authorized work on assigned incidents
    if (currentRole === 'ROLE_OPERATOR') {
      if (currentView === 'admin-analytics') {
        return <OperationsAnalyticsView onNavigateToQueue={() => handleNavigate('operator-incidents')} />;
      }
      return <OperatorIncidentView />;
    }

    // ROLE_ADMIN: administrative command center, staff management, analytics, and incident oversight
    if (currentRole === 'ROLE_ADMIN') {
      switch (currentView) {
        case 'admin-staff':
          return <AdminStaffManagementView />;
        case 'admin-analytics':
          return <OperationsAnalyticsView onNavigateToQueue={() => handleNavigate('admin-queue')} />;
        case 'citizen-report':
          return <CitizenReportView />;
        case 'admin-queue':
        default:
          return <AdminPriorityQueueView />;
      }
    }

    return (
      <LandingView
        onOpenAuthModal={(mode?: any) => handleOpenAuthModal((mode || 'login') as any)}
      />
    );
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', backgroundColor: 'var(--bg-base)', color: 'var(--text-main)', fontFamily: 'Inter, system-ui, sans-serif' }}>
      <Header
        currentView={currentView}
        onNavigate={handleNavigate}
        onOpenAuthModal={handleOpenAuthModal}
      />
      <main style={{ flex: '1 0 auto', maxWidth: '1280px', margin: '0 auto', padding: '1rem 1.25rem 3rem', width: '100%', boxSizing: 'border-box' }}>
        <ErrorBoundary>
          <Suspense fallback={<LoadingSkeleton count={4} />}>
            {renderMainView()}
          </Suspense>
        </ErrorBoundary>
      </main>
      <Footer onNavigate={handleNavigate} />
      {isAuthModalOpen && (
        <AuthModal
          initialMode={authModalMode}
          onClose={() => setIsAuthModalOpen(false)}
        />
      )}
    </div>
  );
};

export default App;
