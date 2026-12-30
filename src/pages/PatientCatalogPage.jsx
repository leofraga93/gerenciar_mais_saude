import { Navigate, useLocation } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import ServiceCatalog from '../components/catalog/ServiceCatalog'
import PatientHeader from '../components/patient/PatientHeader'
import useExamCheckout from '../hooks/useExamCheckout'
import { getRegisteredPatient } from '../services/patientService'

export default function PatientCatalogPage() {
  const { data: patient, isPending } = useQuery({
    queryKey: ['patient', 'catalog-session'],
    queryFn: getRegisteredPatient,
    gcTime: 0,
  })
  if (isPending) return <p role="status" className="p-6">Carregando catálogo…</p>
  if (!patient?.id || sessionStorage.getItem('gms_patient_authenticated') !== 'true') {
    return <Navigate to="/?nicho=paciente#catalogo-paciente" replace />
  }
  return <PatientCatalog patient={patient} />
}

function PatientCatalog({ patient }) {
  const { state } = useLocation()
  const { cartButton, dialogs, beginExamRequest } = useExamCheckout(patient, undefined, {
    startWithList: state?.editDraft === true,
  })
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <PatientHeader fullName={patient.fullName} cartButton={cartButton} />
      <main className="mx-auto max-w-6xl px-3 py-6 md:px-6">
        <h1 className="sr-only">Catálogo de exames e serviços</h1>
        <ServiceCatalog onAddToCart={beginExamRequest} />
      </main>
      {dialogs}
    </div>
  )
}
