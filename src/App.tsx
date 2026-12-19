// Root CivicLens router wiring public, authentication, and role-protected Citizen, Officer, and Admin portals.

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { AuthProvider } from './context/AuthContext';
import { AdminPortal } from './pages/admin/AdminPortal';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { LoginPage } from './pages/auth/LoginPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { SignupPage } from './pages/auth/SignupPage';
import { CitizenPortal } from './pages/citizen/CitizenPortal';
import { LandingPage } from './pages/LandingPage';
import { OfficerPortal } from './pages/officer/OfficerPortal';
import { SecurityPrivacyPage } from './pages/shared/SecurityPrivacyPage';
import { TrackPublicPage } from './pages/shared/TrackPublicPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/privacy" element={<SecurityPrivacyPage />} />
          <Route path="/track" element={<TrackPublicPage />} />
          <Route path="/track/:trackingCode" element={<TrackPublicPage />} />

          <Route path="/citizen/*" element={<CitizenPortal />} />
          <Route
            path="/officer/*"
            element={
              <ProtectedRoute allowedRoles={['officer', 'admin']}>
                <OfficerPortal />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/*"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminPortal />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
