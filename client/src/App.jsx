// All the pages in the app and which URL shows each one.

import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import ProtectedRoute from './components/ProtectedRoute'
import AppLayout from './components/AppLayout'
import NotFound from './pages/NotFound'
import ScrollToTop from './components/ScrollToTop'
import Loader from './components/Loader'

// Every page is loaded only when it's opened, so a guest opening their invitation downloads the
// invitation page and nothing of the editor, dashboard or admin page (and the reverse)
const SignIn = lazy(() => import('./pages/SignIn'))
const SignUp = lazy(() => import('./pages/SignUp'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Templates = lazy(() => import('./pages/Templates'))
const InvitationEditor = lazy(() => import('./pages/InvitationEditor'))
const InvitationPreview = lazy(() => import('./pages/InvitationPreview'))
const ManageGuests = lazy(() => import('./pages/ManageGuests'))
const MyGuests = lazy(() => import('./pages/MyGuests'))
const GuestInvite = lazy(() => import('./pages/GuestInvite'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'))
const ResetPassword = lazy(() => import('./pages/ResetPassword'))
const TemplateDemo = lazy(() => import('./pages/TemplateDemo'))
const InvitationQr = lazy(() => import('./pages/InvitationQr'))
const Home = lazy(() => import('./pages/Home'))
const Help = lazy(() => import('./pages/Help'))
const WeddingServices = lazy(() => import('./pages/WeddingServices'))
const PrivacyPolicy = lazy(() => import('./pages/Legal').then((m) => ({ default: m.PrivacyPolicy })))
const TermsOfUse = lazy(() => import('./pages/Legal').then((m) => ({ default: m.TermsOfUse })))
const ComingSoon = lazy(() => import('./pages/ComingSoon'))
const Admin = lazy(() => import('./pages/Admin'))
// The spreadsheet libraries are large and most visitors never need them
const ImportGuests = lazy(() => import('./pages/ImportGuests'))
const GuestAgenda = lazy(() => import('./pages/GuestAgenda'))
const QrReply = lazy(() => import('./pages/QrReply'))
const AgendaPreview = lazy(() => import('./pages/AgendaPreview'))
const TemplateAgendaDemo = lazy(() => import('./pages/TemplateAgendaDemo'))

const loading = (
  <Loader label="Loading" full />
)

export default function App() {
  return (
    <>
    <ScrollToTop />
    {/* Pages inside the site layout have their own (smaller) loading state, see AppLayout */}
    <Suspense fallback={loading}>
    <Routes>
      <Route path="/signin" element={<SignIn />} />
      <Route path="/signup" element={<SignUp />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password/:token" element={<ResetPassword />} />

      <Route element={<AppLayout />}>
        {/* Public pages */}
        <Route path="/" element={<Home />} />
        <Route path="/templates" element={<Templates />} />
        <Route path="/help" element={<Help />} />
        <Route path="/wedding-services" element={<WeddingServices />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route path="/terms" element={<TermsOfUse />} />
        <Route
          path="/custom-design"
          element={
            <ComingSoon
              eyebrow="Custom design service"
              title="Custom invitations are coming soon"
              message="Soon you’ll be able to choose a package and send us your ideas for an invitation designed just for you."
            />
          }
        />

        {/* Signed-in only */}
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/invitations/new" element={<Navigate to="/templates" replace />} />
          <Route path="/invitations/:id/edit" element={<InvitationEditor />} />
          <Route path="/invitations/:id/guests" element={<ManageGuests />} />
          <Route path="/invitations/:id/qr" element={<InvitationQr />} />
          <Route
            path="/invitations/:id/guests/import"
            element={
              <Suspense fallback={loading}>
                <ImportGuests />
              </Suspense>
            }
          />
          <Route path="/guests" element={<MyGuests />} />
        </Route>

        {/* Admin only: accounts and publish credits */}
        <Route element={<ProtectedRoute role="admin" />}>
          <Route path="/admin" element={<Admin />} />
        </Route>
      </Route>

      {/* Full-screen preview, without the site menu */}
      <Route element={<ProtectedRoute />}>
        <Route path="/invitations/:id/preview" element={<InvitationPreview />} />
        <Route path="/invitations/:id/preview/agenda" element={<Suspense fallback={loading}><AgendaPreview /></Suspense>} />
      </Route>

      {/* Full-screen animated demo of a design (from the gallery) */}
      <Route path="/templates/:key/preview" element={<TemplateDemo />} />
      <Route path="/templates/:key/preview/agenda" element={<Suspense fallback={loading}><TemplateAgendaDemo /></Suspense>} />

      {/* A guest's personal invitation link */}
      <Route path="/i/:token" element={<GuestInvite />} />
      <Route path="/i/:token/agenda" element={<Suspense fallback={loading}><GuestAgenda /></Suspense>} />
      {/* Printed cards: the QR code on the card opens this reply page */}
      <Route path="/r/:code" element={<Suspense fallback={loading}><QrReply /></Suspense>} />

      <Route path="*" element={<NotFound />} />
    </Routes>
    </Suspense>
    </>
  )
}
