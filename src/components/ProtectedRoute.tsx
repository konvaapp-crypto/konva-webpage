import React from 'react';
import { Navigate } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import type { Permission } from '../types/index.ts';
import { formatRoleLabel } from '../utils/format.ts';

interface ProtectedRouteProps {
  children: React.ReactNode;
  permission?: Permission;
  superAdminOnly?: boolean;
  moduleName?: string;
}

export function ProtectedRoute({
  children,
  permission,
  superAdminOnly = false,
  moduleName = 'this module',
}: ProtectedRouteProps) {
  const { isAuthenticated, isSuperAdmin, hasPermission, admin } = useAuth();

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace />;
  }

  if (superAdminOnly && !isSuperAdmin) {
    return (
      <div className="konva-panel rounded-xl p-8 max-w-xl mx-auto mt-10 text-center space-y-3">
        <ShieldAlert className="w-10 h-10 text-[#E52DEB] mx-auto" />
        <h2 className="font-display text-xl font-semibold text-white">
          Super Admin Authorization Required
        </h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          {moduleName} is strictly restricted to the Super Admin role. Your current role (
          <strong className="text-white">{formatRoleLabel(admin?.role || '')}</strong>) is blocked at both
          the interface and backend API layers.
        </p>
      </div>
    );
  }

  if (permission && !hasPermission(permission)) {
    return (
      <div className="konva-panel rounded-xl p-8 max-w-xl mx-auto mt-10 text-center space-y-3">
        <ShieldAlert className="w-10 h-10 text-amber-400 mx-auto" />
        <h2 className="font-display text-xl font-semibold text-white">Access Restricted</h2>
        <p className="text-sm text-slate-300 leading-relaxed">
          Your administrator role (
          <strong className="text-white">{formatRoleLabel(admin?.role || '')}</strong>) does not include
          permission to access {moduleName}.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
