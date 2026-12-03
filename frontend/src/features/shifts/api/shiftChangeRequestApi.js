
import api from "../../../services/api/axios";

// =====================================================
// Shift Change Requests
// =====================================================

// Submit a new shift-change request
export const createShiftChangeRequest = async (data) => {
  const response = await api.post("/shift-change-requests", data);
  return response.data;
};

// Get requests with optional filters and pagination
export const getShiftChangeRequests = async (params = {}) => {
  const response = await api.get("/shift-change-requests", { params });
  return response.data;
};

// Get a specific request
export const getShiftChangeRequestById = async (requestId) => {
  const response = await api.get(`/shift-change-requests/${requestId}`);
  return response.data;
};

// Approve a pending request
export const approveShiftChangeRequest = async (requestId, data = {}) => {
  const response = await api.patch(
    `/shift-change-requests/${requestId}/approve`,
    data
  );
  return response.data;
};

// Reject a pending request
export const rejectShiftChangeRequest = async (requestId, data) => {
  const response = await api.patch(
    `/shift-change-requests/${requestId}/reject`,
    data
  );
  return response.data;
};
