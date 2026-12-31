import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { PublicBooking } from './pages/PublicBooking.tsx'

// Basic Public Routing Logic
const path = window.location.pathname
const isBookingPage = path.startsWith('/book/')
const clinicId = isBookingPage ? path.split('/')[2] : null

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isBookingPage && clinicId ? (
      <PublicBooking clinicId={clinicId} />
    ) : (
      <App />
    )}
  </StrictMode>,
)