import { Navigate, Route, Routes } from "react-router";
import { AdminAuthProvider } from "./auth";
import { AdminLayout } from "./AdminLayout";
import Login from "./pages/Login";
import Overview from "./pages/Overview";
import Bookings from "./pages/Bookings";
import FleetAdmin from "./pages/FleetAdmin";
import SettingsAdmin from "./pages/SettingsAdmin";
import Activity from "./pages/Activity";
import Security from "./pages/Security";

/** The whole admin area is a separate lazy chunk — it never loads for public visitors. */
export default function AdminApp() {
  return (
    <AdminAuthProvider>
      <Routes>
        <Route path="login" element={<Login />} />
        <Route element={<AdminLayout />}>
          <Route index element={<Overview />} />
          <Route path="bookings" element={<Bookings />} />
          <Route path="fleet" element={<FleetAdmin />} />
          <Route path="activity" element={<Activity />} />
          <Route path="settings" element={<SettingsAdmin />} />
          <Route path="security" element={<Security />} />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Route>
      </Routes>
    </AdminAuthProvider>
  );
}
