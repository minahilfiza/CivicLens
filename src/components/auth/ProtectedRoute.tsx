// Route guard redirecting unauthenticated or unauthorized users to login or their own portal.

import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getPortalHome } from '../../lib/auth/roles';
import type { UserRole } from '../../types/database';
import { LoadingState } from '../ui/Primitives';

interface ProtectedRouteProps {
  allowedRoles: UserRole[];
  children: ReactNode;
}

export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { loading, profile, config } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F6F8] flex items-center justify-center p-6">
        <LoadingState label="Verifying your session..." />
      </div>
    );
  }

  if (!config?.supabaseConfigured) {
    return <Navigate to="/login" state={{ from: location.pathname, needsSetup: true }} replace />;
  }

  if (!profile) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (profile.account_status !== 'active') {
    return (
      <div className="min-h-screen bg-[#F4F6F8] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E2E7EE] rounded-xl p-8 text-center">
          <h1 className="text-xl font-bold text-[#14243B]">Account Inactive</h1>
          <p className="mt-2 text-sm text-[#657184]">
            Your account status is currently <strong>{profile.account_status}</strong>. Contact an administrator if you believe this is an error.
          </p>
        </div>
      </div>
    );
  }

  if (!allowedRoles.includes(profile.role)) {
    return <Navigate to={getPortalHome(profile.role)} replace />;
  }

  if (profile.role === 'officer' && allowedRoles.includes('officer') && !allowedRoles.includes('citizen')) {
    if (!profile.officer_verified || !profile.department_id) {
      return (
        <div className="min-h-screen bg-[#F4F6F8] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E2E7EE] rounded-xl p-8 text-center">
            <h1 className="text-xl font-bold text-[#14243B]">Officer Authorization Pending</h1>
            <p className="mt-2 text-sm text-[#657184]">
              An administrator must verify your officer account and assign a department before you can access the Government Officer Portal.
            </p>
          </div>
        </div>
      );
    }
  }

  return <>{children}</>;
}
