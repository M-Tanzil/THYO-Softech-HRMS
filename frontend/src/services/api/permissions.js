
import api from "./axios";

export const getPermissions = async () => {
  const response = await api.get("/permissions");
  return response.data?.data ?? [];
};

export const createPermission = async (payload) => {
  const response = await api.post("/permissions", payload);
  return response.data;
};
