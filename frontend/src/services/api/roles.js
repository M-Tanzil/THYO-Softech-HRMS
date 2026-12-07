
import api from "./axios";

export const getRoles = async () => {
  const response = await api.get("/roles");
  return response.data?.data ?? [];
};

export const createRole = async (payload) => {
  const response = await api.post("/roles", payload);
  return response.data;
};

export const updateRole = async (id, payload) => {
  const response = await api.put(`/roles/${id}`, payload);
  return response.data;
};

export const updateRolePermissions = async (id, permissionIds) => {
  const response = await api.put(`/roles/${id}/permissions`, {
    permissionIds,
  });
  return response.data;
};
