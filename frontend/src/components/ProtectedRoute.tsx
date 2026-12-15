import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../auth';
import type { UserRole } from '../types';

export function ProtectedRoute({ role }: { role?: UserRole }) {
  const { user, loading } = useAuth();
  if (loading)
    return (
      <div className="page-loading" role="status">
        Loading your workspace...
      </div>
    );
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) {
    return <Navigate to={user.role === 'hr_admin' ? '/hr' : '/employee'} replace />;
  }
  return <Outlet />;
}
