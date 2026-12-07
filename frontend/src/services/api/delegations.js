
import api from "./axios";

export const getDelegations = async () => {
  const response = await api.get("/delegations");
  return response.data;
};

export const getManagers = async (companyId) => {
  const response = await api.get("/delegations/managers", {
    params: { companyId },
  });
  return response.data;
};

export const createDelegation = async (payload) => {
  const response = await api.post("/delegations", payload);
  return response.data;
};

export const revokeDelegation = async (delegationId) => {
  const response = await api.patch(
    `/delegations/${delegationId}/revoke`
  );
  return response.data;
};

export const getCompanies = async () => {
  const response = await api.get("/companies");
  return response.data;
};

export const getBranches = async () => {
  const response = await api.get("/branches");
  return response.data;
};

export const getPermissions = async () => {
  const response = await api.get("/permissions");
  return response.data;
};
