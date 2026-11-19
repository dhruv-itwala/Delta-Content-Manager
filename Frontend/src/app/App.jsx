import React, { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Sidebar from '../features/navigation/Sidebar';
import AgencyDashboard from '../features/dashboard/AgencyDashboard';
import BrandOnboardingPage from '../features/brands/BrandOnboardingPage';
import ContentPlanner from '../features/content-planner/ContentPlanner';
import DeliverablesPage from '../features/deliverables/DeliverablesPage';
import BrandSettingsPage from '../features/settings/BrandSettingsPage';
import TeamManagement from '../features/team/TeamManagement';
import AuthModal from '../features/authentication/AuthModal';
import AgencyLoginScreen from '../features/authentication/AgencyLoginScreen';
import { usePlannerStore } from '../store/usePlannerStore';
import styles from './App.module.css';

const toastConfig = {
  duration: 3500,
  style: {
    background: '#252824',
    color: '#F4F0E8',
    border: '1px solid rgba(229, 222, 210, 0.25)',
    fontSize: '0.85rem',
    fontWeight: '500',
    borderRadius: '10px',
    boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)',
  },
  success: {
    iconTheme: {
      primary: '#647568',
      secondary: '#F4F0E8',
    },
  },
  error: {
    iconTheme: {
      primary: '#B66B45',
      secondary: '#F4F0E8',
    },
  },
};

export default function App() {
  const { currentAgency, currentUser, fetchBrands, fetchTeamMembers } = usePlannerStore();

  const isAuthenticated = Boolean(currentAgency || currentUser);

  // Sync latest brands and team members from database on launch
  useEffect(() => {
    if (isAuthenticated) {
      if (fetchBrands) fetchBrands();
      if (fetchTeamMembers) fetchTeamMembers();
    }
  }, [isAuthenticated, fetchBrands, fetchTeamMembers]);

  // Authentication Gate: No one can access the workspace without agency login
  if (!isAuthenticated) {
    return (
      <>
        <Toaster position="top-right" toastOptions={toastConfig} />
        <AgencyLoginScreen />
      </>
    );
  }

  return (
    <div className={styles.appRoot}>
      <Toaster position="top-right" toastOptions={toastConfig} />
      <Sidebar />
      <main className={styles.mainContent}>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<AgencyDashboard />} />
          <Route path="/brand-onboard" element={<BrandOnboardingPage />} />
          <Route path="/:brandSlug/content-planner" element={<ContentPlanner />} />
          <Route path="/:brandSlug/deliverables" element={<DeliverablesPage />} />
          <Route path="/:brandSlug/setting" element={<BrandSettingsPage />} />
          <Route path="/team" element={<TeamManagement />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </main>
      <AuthModal />
    </div>
  );
}
