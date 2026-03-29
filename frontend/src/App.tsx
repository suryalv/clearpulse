import { Routes, Route } from 'react-router-dom'
import AppLayout from './components/AppLayout'
import DashboardPage from './pages/DashboardPage'
import ModelsPage from './pages/ModelsPage'
import ModelDetailPage from './pages/ModelDetailPage'
import DriftPage from './pages/DriftPage'
import PerformancePage from './pages/PerformancePage'
import AlertsPage from './pages/AlertsPage'
import RulesPage from './pages/RulesPage'
import ExplainPage from './pages/ExplainPage'
import IntegratePage from './pages/IntegratePage'
import DataQualityPage from './pages/DataQualityPage'
import AnalyticsPage from './pages/AnalyticsPage'

export default function App() {
  return (
    <Routes>
      <Route
        path="/*"
        element={
          <AppLayout>
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/models" element={<ModelsPage />} />
              <Route path="/models/:id" element={<ModelDetailPage />} />
              <Route path="/performance" element={<PerformancePage />} />
              <Route path="/drift" element={<DriftPage />} />
              <Route path="/data-quality" element={<DataQualityPage />} />
              <Route path="/analytics" element={<AnalyticsPage />} />
              <Route path="/explainability" element={<ExplainPage />} />
              <Route path="/alerts" element={<AlertsPage />} />
              <Route path="/rules" element={<RulesPage />} />
              <Route path="/integrate" element={<IntegratePage />} />
            </Routes>
          </AppLayout>
        }
      />
    </Routes>
  )
}
