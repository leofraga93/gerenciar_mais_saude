import { CLINIC_SESSION_KEY } from '../constants/clinicStorage'
import { DEMO_CLINICS } from '../data/demoClinics'

export function readClinicSession() {
  try {
    const session = JSON.parse(sessionStorage.getItem(CLINIC_SESSION_KEY))
    if (!session?.id || !session.email) return null
    const demo = DEMO_CLINICS.find(c => c.id === session.id && c.email === session.email)
    if (demo) return demo
    return session.id.startsWith('clinic-mock-') ? { ...session, demo: false } : null
  } catch {
    return null
  }
}
