import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { AdminRoute } from './components/AdminRoute'
import { ProtectedRoute } from './components/ProtectedRoute'
import { Landing } from './pages/Landing'

// Code-split everything except the landing page itself — most visitors
// (Instagram bio link, mobile) only ever load "/", so none of this (the QR
// scanner, admin tooling, booking flow) should be in that initial bundle.
const Admin = lazy(() => import('./pages/Admin').then((m) => ({ default: m.Admin })))
const AdminBookings = lazy(() =>
  import('./pages/AdminBookings').then((m) => ({ default: m.AdminBookings })),
)
const AdminGallery = lazy(() =>
  import('./pages/AdminGallery').then((m) => ({ default: m.AdminGallery })),
)
const AdminOrders = lazy(() => import('./pages/AdminOrders').then((m) => ({ default: m.AdminOrders })))
const AdminPayments = lazy(() =>
  import('./pages/AdminPayments').then((m) => ({ default: m.AdminPayments })),
)
const AdminScan = lazy(() => import('./pages/AdminScan').then((m) => ({ default: m.AdminScan })))
const AdminSlotDetail = lazy(() =>
  import('./pages/AdminSlotDetail').then((m) => ({ default: m.AdminSlotDetail })),
)
const AdminWorkshopForm = lazy(() =>
  import('./pages/AdminWorkshopForm').then((m) => ({ default: m.AdminWorkshopForm })),
)
const AdminWorkshops = lazy(() =>
  import('./pages/AdminWorkshops').then((m) => ({ default: m.AdminWorkshops })),
)
const Dashboard = lazy(() => import('./pages/Dashboard').then((m) => ({ default: m.Dashboard })))
const Login = lazy(() => import('./pages/Login').then((m) => ({ default: m.Login })))
const MyBookings = lazy(() => import('./pages/MyBookings').then((m) => ({ default: m.MyBookings })))
const MyOrders = lazy(() => import('./pages/MyOrders').then((m) => ({ default: m.MyOrders })))
const Register = lazy(() => import('./pages/Register').then((m) => ({ default: m.Register })))
const WorkshopDetail = lazy(() =>
  import('./pages/WorkshopDetail').then((m) => ({ default: m.WorkshopDetail })),
)
const Workshops = lazy(() => import('./pages/Workshops').then((m) => ({ default: m.Workshops })))

function App() {
  return (
    <Suspense fallback={<p className="p-6">Loading...</p>}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/workshops" element={<Workshops />} />
        <Route path="/workshops/:id" element={<WorkshopDetail />} />
        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/my-bookings" element={<MyBookings />} />
          <Route path="/my-orders" element={<MyOrders />} />
        </Route>
        <Route element={<AdminRoute />}>
          <Route path="/admin" element={<Admin />} />
          <Route path="/admin/workshops" element={<AdminWorkshops />} />
          <Route path="/admin/workshops/new" element={<AdminWorkshopForm />} />
          <Route path="/admin/workshops/:id" element={<AdminWorkshopForm />} />
          <Route path="/admin/bookings" element={<AdminBookings />} />
          <Route path="/admin/orders" element={<AdminOrders />} />
          <Route path="/admin/payments" element={<AdminPayments />} />
          <Route path="/admin/scan" element={<AdminScan />} />
          <Route path="/admin/slots/:id" element={<AdminSlotDetail />} />
          <Route path="/admin/gallery" element={<AdminGallery />} />
        </Route>
      </Routes>
    </Suspense>
  )
}

export default App
