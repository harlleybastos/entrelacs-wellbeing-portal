import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth';
import { PortalLayout } from './components/PortalLayout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AssessmentPage } from './pages/AssessmentPage';
import { EmployeeDashboard } from './pages/EmployeeDashboard';
import { HRDashboard } from './pages/HRDashboard';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { ResultsPage } from './pages/ResultsPage';

function IndexRedirect() {
  const { user, loading } = useAuth();
  if (loading)
    return (
      <div className="page-loading" role="status">
        Loading workspace...
      </div>
    );
  return <Navigate to={user ? (user.role === 'hr_admin' ? '/hr' : '/employee') : '/login'} replace />;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<PortalLayout />}>
          <Route index element={<IndexRedirect />} />
          <Route element={<ProtectedRoute role="employee" />}>
            <Route path="employee" element={<EmployeeDashboard />} />
            <Route path="employee/assessment" element={<AssessmentPage />} />
            <Route path="employee/results/:id" element={<ResultsPage />} />
          </Route>
          <Route element={<ProtectedRoute role="hr_admin" />}>
            <Route path="hr" element={<HRDashboard />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
