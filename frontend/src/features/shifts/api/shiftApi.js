
import api from "../../../services/api/axios";

// =====================================================
// Shift Management
// =====================================================

// Get shifts accessible to the logged-in user
export const getShifts = async (params = {}) => {
  const response = await api.get("/shifts", { params });
  return response.data;
};

// Get a specific shift
export const getShiftById = async (shiftId) => {
  const response = await api.get(`/shifts/${shiftId}`);
  return response.data;
};

// Create a shift
export const createShift = async (data) => {
  const response = await api.post("/shifts", data);
  return response.data;
};

// Update a shift
export const updateShift = async (shiftId, data) => {
  const response = await api.patch(`/shifts/${shiftId}`, data);
  return response.data;
};

// Delete a shift
export const deleteShift = async (shiftId) => {
  const response = await api.delete(`/shifts/${shiftId}`);
  return response.data;
};

// =====================================================
// Employee Shift Assignments
// =====================================================

// Get employees available for shift assignment
export const getEmployeesForShiftAssignment = async () => {
  const response = await api.get("/shifts/employees");
  return response.data;
};

// Assign or unassign an employee
export const assignEmployeeShift = async (employeeId, shiftId) => {
  const response = await api.patch(
    `/shifts/employees/${employeeId}/assignment`,
    { shiftId }
  );
  return response.data;
};

// Get all active shifts available within the user's branch/company scope
export const getAvailableShifts = async () => {
  const response = await api.get("/shifts/available");
  return response.data;
};

// Get the logged-in employee's or manager's own assigned shift
export const getMyShift = async () => {
  const response = await api.get("/shifts/my-shift");
  return response.data;
};
