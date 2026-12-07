
import { Navigate } from "react-router-dom";
import { getAccessToken } from "../services/storage/authStorage";

const normalizeRole = (role) =>
  String(role)
    .trim()
    .toUpperCase()
    .replace(/[_-]/g, " ");

const getUserRoles = (token) => {
  try {
    const payloadPart = token.split(".")[1];

    if (!payloadPart) return null;

    const base64 = payloadPart
      .replace(/-/g, "+")
      .replace(/_/g, "/");

    const paddedBase64 = base64.padEnd(
      Math.ceil(base64.length / 4) * 4,
      "="
    );

    const payload = JSON.parse(atob(paddedBase64));

    if (payload.exp && payload.exp * 1000 <= Date.now()) {
      return null;
    }

    const rawRoles = Array.isArray(payload.roles)
      ? payload.roles
      : payload.role
        ? [payload.role]
        : [];

    return rawRoles
      .map((role) =>
        typeof role === "string" ? role : role?.name
      )
      .filter(Boolean)
      .map(normalizeRole);
  } catch {
    return null;
  }
};

const getDashboardPath = (roles) => {
  if (
    roles.some((role) =>
      ["SUPER ADMIN", "HR ADMIN", "HR EXECUTIVE", "ADMIN"].includes(role)
    )
  ) {
    return "/admin/dashboard";
  }

  if (roles.some((role) => role.includes("MANAGER"))) {
    return "/manager/dashboard";
  }

  if (roles.some((role) => role.includes("EMPLOYEE"))) {
    return "/employee/dashboard";
  }

  return "/login";
};

function ProtectedRoute({ allowedRoles, children }) {
  const token = getAccessToken();

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  const roles = getUserRoles(token);

  if (!roles || roles.length === 0) {
    return <Navigate to="/login" replace />;
  }

  const normalizedAllowedRoles = allowedRoles.map(normalizeRole);

  const isAuthorized = roles.some((role) =>
    normalizedAllowedRoles.includes(role)
  );

  if (!isAuthorized) {
    return <Navigate to={getDashboardPath(roles)} replace />;
  }

  return children;
}

export default ProtectedRoute;
