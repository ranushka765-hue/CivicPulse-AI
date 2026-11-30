import { Navigate, Route, Routes } from 'react-router-dom';
import CitizenPortal from './pages/CitizenPortal.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import ComplaintManagement from './pages/ComplaintManagement.jsx';
import AIIntelligence from './pages/AIIntelligence.jsx';
import Analytics from './pages/Analytics.jsx';
import InterventionSimulator from './pages/InterventionSimulator.jsx';

/**
 * Console routes. In the standalone project "/" redirects to the citizen portal;
 * when merged into the main app, call ConsoleRoutes() inside your existing <Routes> block
 * (your landing page keeps "/").
 */
export function ConsoleRoutes() {
  return (
    <>
      <Route path="/citizen-portal" element={<CitizenPortal />} />
      <Route path="/admin-dashboard" element={<AdminDashboard />} />
      <Route path="/complaint-management" element={<ComplaintManagement />} />
      <Route path="/ai-intelligence" element={<AIIntelligence />} />
      <Route path="/analytics" element={<Analytics />} />
      <Route path="/intervention-simulator" element={<InterventionSimulator />} />
    </>
  );
}

export default function App() {
  return (
    <Routes>
      {ConsoleRoutes()}
      <Route path="/" element={<Navigate to="/citizen-portal" replace />} />
      <Route path="*" element={<Navigate to="/citizen-portal" replace />} />
    </Routes>
  );
}
