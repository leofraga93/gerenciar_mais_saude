import { MOCK_SERVICES_CATALOG } from './catalogData'

export const DEMO_CLINICS = Array.from(
  new Map(MOCK_SERVICES_CATALOG.map(({ clinic }) => [clinic.id, clinic])).values(),
  ({ id, name }) => ({
    id,
    email: `${id}@example.test`,
    tradeName: name,
    legalName: name,
    statusAprovacao: 'APROVADO',
    profileComplete: true,
    demo: true,
  }),
)
