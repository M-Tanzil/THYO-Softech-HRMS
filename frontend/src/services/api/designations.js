
import api from "./axios";

export const getDesignations = async () => {
  const response = await api.get("/designations");
  return response.data?.data ?? [];
};

export const createDesignation = async (payload) => {
  const response = await api.post("/designations", payload);
  return response.data;
};

export const updateDesignation = async (id, payload) => {
  const response = await api.put(`/designations/${id}`, payload);
  return response.data;
};

export const updateDesignationStatus = async (id, status) => {
  const response = await api.patch(`/designations/${id}/status`, {
    status,
  });
  return response.data;
};
