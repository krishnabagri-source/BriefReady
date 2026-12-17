import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { ThemeProvider } from './context/ThemeContext';
import { BriefProvider } from './context/BriefContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppLayout } from './layouts/AppLayout';
import { LandingPage } from './pages/LandingPage';
import { DashboardPage } from './pages/DashboardPage';
import { InputPage } from './pages/InputPage';
import { AnalyzePage } from './pages/AnalyzePage';
import { ClarifyPage } from './pages/ClarifyPage';
import { ChecklistPage } from './pages/ChecklistPage';
import { ExportPage } from './pages/ExportPage';
import { BriefsListPage } from './pages/BriefsListPage';
import { SettingsPage } from './pages/SettingsPage';

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <BriefProvider>
          <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route element={<AppLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/brief/new" element={<InputPage />} />
              <Route path="/brief/:id/analyze" element={<AnalyzePage />} />
              <Route path="/brief/:id/clarify" element={<ClarifyPage />} />
              <Route path="/brief/:id/checklist" element={<ChecklistPage />} />
              <Route path="/brief/:id/export" element={<ExportPage />} />
              <Route
                path="/briefs"
                element={
                  <BriefsListPage
                    title="My Briefs"
                    subtitle="Browse, reopen, duplicate, or manage your saved project briefs."
                  />
                }
              />
              <Route
                path="/history"
                element={
                  <BriefsListPage
                    title="History"
                    subtitle="Revisit past briefs, continue pending clarifications, edit, or re-export PDFs."
                    showStepper
                  />
                }
              />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 2800,
            style: {
              background: 'var(--navy-900)',
              color: '#FFFFFF',
              border: '1px solid rgba(227, 193, 112, 0.35)',
              borderRadius: '10px',
              fontSize: '0.875rem',
            },
          }}
        />
        </BriefProvider>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
