
import {
  BrowserRouter,
  Navigate,
  Route,
  Routes,
} from "react-router-dom";

import Login from "./features/auth/Login";
import ProtectedRoute from "./routes/ProtectedRoute";

import AdminLayout from "./layouts/admin/AdminLayout";

// Admin pages
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminProfile from "./pages/admin/AdminProfile";
import Attendance from "./pages/admin/Attendance";
import Delegations from "./pages/admin/Delegations";
import Departments from "./pages/admin/Departments";
import Designations from "./pages/admin/Designations";
import Employees from "./pages/admin/Employees";
import Leave from "./pages/admin/Leave";
import Organization from "./pages/admin/Organization";
import Permissions from "./pages/admin/Permissions";
import AdminSettings from "./pages/admin/Settings";
import Shifts from "./pages/admin/Shifts";
import UsersRoles from "./pages/admin/UsersRoles";

// Admin shared features
import OvertimePage from "./features/overtime/pages/OvertimePage";
import PayrollPage from "./features/payroll/pages/PayrollPage.jsx";

const adminRoles = [
  "SUPER ADMIN",
  "HR ADMIN",
  "HR EXECUTIVE",
  "ADMIN",
];

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />

        <Route
          path="/admin"
          element={
            <ProtectedRoute allowedRoles={adminRoles}>
              <AdminLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboard />} />
          <Route path="profile" element={<AdminProfile />} />
          <Route path="employees" element={<Employees />} />
          <Route path="attendance" element={<Attendance />} />
          <Route path="leave" element={<Leave />} />
          <Route path="organization" element={<Organization />} />
          <Route path="departments" element={<Departments />} />
          <Route path="designations" element={<Designations />} />
          <Route path="shifts" element={<Shifts />} />
          <Route path="users-roles" element={<UsersRoles />} />
          <Route path="permissions" element={<Permissions />} />
          <Route path="delegations" element={<Delegations />} />
          <Route path="settings" element={<AdminSettings />} />
          <Route path="overtime" element={<OvertimePage />} />
          <Route path="payroll" element={<PayrollPage />} />
          <Route path="payroll/:payrollId" element={<PayrollPage />} />
        </Route>

        {/* Preserve existing payroll URLs */}
        <Route
          path="/payroll"
          element={
            <ProtectedRoute allowedRoles={adminRoles}>
              <Navigate to="/admin/payroll" replace />
            </ProtectedRoute>
          }
        />

        <Route
          path="/payroll/:payrollId"
          element={
            <ProtectedRoute allowedRoles={adminRoles}>
              <PayrollPage />
            </ProtectedRoute>
          }
        />

        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
