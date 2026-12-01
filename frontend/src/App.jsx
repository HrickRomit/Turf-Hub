import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/layout/ProtectedRoute';
import HomePage from './pages/public/HomePage';
import TurfDiscoveryPage from './pages/public/TurfDiscoveryPage';
import TurfDetailPage from './pages/public/TurfDetailPage';
import RegisterPage from './pages/auth/RegisterPage';
import LoginPage from './pages/auth/LoginPage';
import OwnerDashboardPage from './pages/owner/OwnerDashboardPage';
import SlotBookingPage from './pages/customer/SlotBookingPage';
import CheckoutPage from './pages/customer/CheckoutPage';
import MyBookingsPage from './pages/customer/MyBookingsPage';

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/turfs" element={<TurfDiscoveryPage />} />
          <Route path="/turfs/:id" element={<TurfDetailPage />} />
          <Route path="/turfs/:id/book" element={<SlotBookingPage />} />
          <Route
            path="/checkout"
            element={
              <ProtectedRoute roles={['CUSTOMER']}>
                <CheckoutPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-bookings"
            element={
              <ProtectedRoute roles={['CUSTOMER']}>
                <MyBookingsPage />
              </ProtectedRoute>
            }
          />
          <Route path="/signup" element={<RegisterPage />} />
          <Route path="/register" element={<Navigate to="/signup" replace />} />
          <Route path="/login" element={<LoginPage />} />

          {/* Owner Portal Routes */}
          <Route path="/owner" element={<Navigate to="/owner/dashboard" replace />} />
          <Route
            path="/owner/dashboard"
            element={
              <ProtectedRoute roles={['TURF_OWNER', 'ADMIN']}>
                <OwnerDashboardPage initialTab="dashboard" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/owner/turfs/:id/slots"
            element={
              <ProtectedRoute roles={['TURF_OWNER', 'ADMIN']}>
                <OwnerDashboardPage initialTab="schedule" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/owner/bookings"
            element={
              <ProtectedRoute roles={['TURF_OWNER', 'ADMIN']}>
                <OwnerDashboardPage initialTab="bookings" />
              </ProtectedRoute>
            }
          />

          {/* Fallback route */}
          <Route path="*" element={<HomePage />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}
