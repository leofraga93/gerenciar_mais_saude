import { lazy, Suspense } from 'react'
import ExamRequestReviewModal from './ExamRequestReviewModal'

const ExamCartDrawer = lazy(() => import('./ExamCartDrawer'))

export default function ExamCheckoutDialogs({ drawer, review }) {
  if (review) return <ExamRequestReviewModal {...review} />
  if (!drawer) return null
  const draft = drawer.draftItem
  return (
    <Suspense fallback={<p role="status" className="fixed bottom-4 left-4 rounded-lg bg-white p-4 shadow">Carregando lista…</p>}>
      <ExamCartDrawer key={draft?.cartItemId || (draft ? 'new' : 'list')} {...drawer} />
    </Suspense>
  )
}
