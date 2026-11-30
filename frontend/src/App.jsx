import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import HomePage from './pages/public/HomePage';
import TurfDiscoveryPage from './pages/public/TurfDiscoveryPage';
import TurfDetailPage from './pages/public/TurfDetailPage';
import RegisterPage from './pages/auth/RegisterPage';
import LoginPage from './pages/auth/LoginPage';
import OwnerDashboardPage from './pages/owner/OwnerDashboardPage';
import SlotBookingPage from './pages/customer/SlotBookingPage';
export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/turfs" element={<TurfDiscoveryPage />} />
        <Route path="/turfs/:id" element={<TurfDetailPage />} />
        <Route path="/turfs/:id/book" element={<SlotBookingPage />} />
        <Route path="/signup" element={<RegisterPage />} />
        <Route path="/register" element={<Navigate to="/signup" replace />} />
        <Route path="/login" element={<LoginPage />} />

        {/* Owner Portal Routes */}
        <Route path="/owner" element={<Navigate to="/owner/dashboard" replace />} />
        <Route path="/owner/dashboard" element={<OwnerDashboardPage />} />

        {/* Fallback route for all navigation */}
        <Route path="*" element={<HomePage />} />
      </Routes>
    </Router>
  );
}
