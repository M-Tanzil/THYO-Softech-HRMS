import api from "./axios";

export const getShifts = async () => {
  const response = await api.get("/shifts");
  return response.data?.data ?? [];
};

export const createShift = async (payload) => {
  const response = await api.post("/shifts", payload);
  return response.data;
};

export const updateShift = async (id, payload) => {
  const response = await api.put(`/shifts/${id}`, payload);
  return response.data;
};

export const updateShiftStatus = async (id, status) => {
  const response = await api.patch(`/shifts/${id}/status`, {
    status,
  });
  return response.data;
};