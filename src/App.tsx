import '@/lib/sentry';
import { lazy, Suspense } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { ActionsProvider } from '@/context/ActionsContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ErrorBusProvider } from '@/components/ErrorBus';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import AdminPage from '@/pages/AdminPage';
import SpeisekartePage from '@/pages/SpeisekartePage';
import SpeisekarteDetailPage from '@/pages/SpeisekarteDetailPage';
import TeilnehmerPage from '@/pages/TeilnehmerPage';
import TeilnehmerDetailPage from '@/pages/TeilnehmerDetailPage';
import BestellungenPage from '@/pages/BestellungenPage';
import BestellungenDetailPage from '@/pages/BestellungenDetailPage';
import PublicFormSpeisekarte from '@/pages/public/PublicForm_Speisekarte';
import PublicFormTeilnehmer from '@/pages/public/PublicForm_Teilnehmer';
import PublicFormBestellungen from '@/pages/public/PublicForm_Bestellungen';
// <public:imports>
// </public:imports>
// <custom:imports>
const NeueBestellungPage = lazy(() => import('@/pages/intents/NeueBestellungPage'));
// </custom:imports>

export default function App() {
  return (
    <ErrorBoundary>
      <ErrorBusProvider>
        <HashRouter>
          <ActionsProvider>
            <Routes>
              <Route path="public/6a61f71df02c6f210ee18862" element={<PublicFormSpeisekarte />} />
              <Route path="public/6a61f722d7bf4988eb5598bd" element={<PublicFormTeilnehmer />} />
              <Route path="public/6a61f723e17489ccf71788e5" element={<PublicFormBestellungen />} />
              {/* <public:routes> */}
              {/* </public:routes> */}
              <Route element={<Layout />}>
                <Route index element={<DashboardOverview />} />
                <Route path="speisekarte" element={<SpeisekartePage />} />
                <Route path="speisekarte/:id" element={<SpeisekarteDetailPage />} />
                <Route path="teilnehmer" element={<TeilnehmerPage />} />
                <Route path="teilnehmer/:id" element={<TeilnehmerDetailPage />} />
                <Route path="bestellungen" element={<BestellungenPage />} />
                <Route path="bestellungen/:id" element={<BestellungenDetailPage />} />
                <Route path="admin" element={<AdminPage />} />
                {/* <custom:routes> */}
                <Route path="intents/neue-bestellung" element={<Suspense fallback={null}><NeueBestellungPage /></Suspense>} />
                {/* </custom:routes> */}
              </Route>
            </Routes>
          </ActionsProvider>
        </HashRouter>
      </ErrorBusProvider>
    </ErrorBoundary>
  );
}
