import React, { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Sidebar from '../features/navigation/Sidebar';
import AgencyDashboard from '../features/dashboard/AgencyDashboard';
import BrandOnboardingPage from '../features/brands/BrandOnboardingPage';
import ContentPlanner from '../features/content-planner/ContentPlanner';
import BrandSettingsPage from '../features/settings/BrandSettingsPage';
import TrendsPage from '../features/trends/TrendsPage';
import { PostReadyRoutePage } from '../features/publish/PostReadyModal';
import AgencyLoginScreen from '../features/authentication/AgencyLoginScreen';
import { usePlannerStore } from '../store/usePlannerStore';
import { api } from '../services/api';
import styles from './App.module.css';

const toastConfig = {
  duration: 3500,
  style: {
    background: '#14213D',
    color: '#FFFFFF',
    border: '1px solid rgba(252, 163, 17, 0.45)',
    fontSize: '0.85rem',
    fontWeight: '600',
    borderRadius: '10px',
    boxShadow: '0 12px 28px -4px rgba(0, 0, 0, 0.25)',
  },
  success: {
    iconTheme: {
      primary: '#FCA311',
      secondary: '#14213D',
    },
  },
  error: {
    iconTheme: {
      primary: '#EF4444',
      secondary: '#FFFFFF',
    },
  },
};

export default function App() {
  const { currentUser, setCurrentUser, logoutUser, fetchBrands } = usePlannerStore();

  const isAuthenticated = Boolean(currentUser);

  // Sync latest user status & brands from MongoDB on launch
  useEffect(() => {
    if (isAuthenticated) {
      api.auth
        .getMe()
        .then((res) => {
          if (res.data?.user) {
            setCurrentUser(res.data.user);
          }
        })
        .catch(() => {
          logoutUser();
        });

      if (fetchBrands) fetchBrands();
    }
  }, [isAuthenticated]);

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
          <Route path="/trends" element={<TrendsPage />} />
          <Route path="/publish/:contentId" element={<PostReadyRoutePage />} />
          <Route path="/brand-onboard" element={<BrandOnboardingPage />} />
          <Route path="/:brandSlug/content-planner" element={<ContentPlanner />} />
          <Route path="/:brandSlug/setting" element={<BrandSettingsPage />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </main>
    </div>
  );
}
