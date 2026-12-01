import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export default function ProtectedRoute({ children, roles }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#050B08] flex items-center justify-center text-emerald-400 gap-2 text-sm">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span>Verifying session...</span>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (roles && !roles.includes(user.role)) {
    const fallback =
      user.role === 'TURF_OWNER'
        ? '/owner/dashboard'
        : user.role === 'ADMIN'
          ? '/admin/dashboard'
          : '/turfs';
    return <Navigate to={fallback} replace />;
  }

  return children;
}
