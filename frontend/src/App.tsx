import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { ToastContainer } from '@/components/ToastContainer';
import { AppLayout } from '@/layouts/AppLayout';
import { DashboardPage } from '@/pages/DashboardPage';
import { FilesPage } from '@/pages/FilesPage';
import { LoginPage } from '@/pages/LoginPage';
import { MobileUploadPage } from '@/pages/MobileUploadPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { ShareTargetPage } from '@/pages/ShareTargetPage';

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<DashboardPage />} />
          <Route path="/files" element={<FilesPage />} />
          <Route path="/files/:category" element={<FilesPage />} />
          <Route path="/upload" element={<MobileUploadPage />} />
          <Route path="/share" element={<ShareTargetPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ToastContainer />
    </BrowserRouter>
  );
}
