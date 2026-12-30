import { lazy, Suspense } from 'react'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import LandingPage from './pages/LandingPage'
import AdminRoute from './components/admin/AdminRoute'

const ClinicShell = lazy(() => import('./components/clinic/ClinicShell'))
const AboutPage = lazy(() => import('./pages/AboutPage'))
const ClinicSignupPage = lazy(() => import('./pages/ClinicSignupPage'))
const PatientSignupPage = lazy(() => import('./pages/PatientSignupPage'))
const PatientCatalogPage = lazy(() => import('./pages/PatientCatalogPage'))
const PatientWelcomePage = lazy(() => import('./pages/PatientWelcomePage'))
const ClinicDashboardPage = lazy(() => import('./pages/clinic/ClinicDashboardPage'))
const ClinicAgendaPage = lazy(() => import('./pages/clinic/ClinicAgendaPage'))
const ClinicServicesPage = lazy(() => import('./pages/clinic/ClinicServicesPage'))
const ClinicFinancePage = lazy(() => import('./pages/clinic/ClinicFinancePage'))
const ClinicProfilePage = lazy(() => import('./pages/clinic/ClinicProfilePage'))
const AdminClinicsPage = lazy(() => import('./pages/admin/AdminClinicsPage'))

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<p role="status" className="p-6 text-center text-slate-600">Carregando página…</p>}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/sobre" element={<AboutPage />} />
          <Route path="/cadastro-clinica" element={<ClinicSignupPage />} />
          <Route path="/cadastro-paciente" element={<PatientSignupPage />} />
          <Route path="/paciente/catalogo" element={<PatientCatalogPage />} />
          <Route path="/paciente/inicio" element={<PatientWelcomePage />} />
          <Route path="/admin/clinicas" element={<AdminRoute><AdminClinicsPage /></AdminRoute>} />

          <Route path="/dashboard" element={<ClinicShell />}>
            <Route index element={<ClinicDashboardPage />} />
            <Route path="agenda" element={<ClinicAgendaPage />} />
            <Route path="servicos" element={<ClinicServicesPage />} />
            <Route path="financeiro" element={<ClinicFinancePage />} />
            <Route path="perfil" element={<ClinicProfilePage />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}

export default App
