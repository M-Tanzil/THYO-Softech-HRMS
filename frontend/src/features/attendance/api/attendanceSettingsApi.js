import api from "../../../services/api/axios";

export const getAttendanceConfirmationSettings = async () => {
  const response = await api.get("/attendance/settings/confirmation");
  return response.data.data;
};

export const updateAttendanceConfirmationSettings = async (payload) => {
  const response = await api.patch("/attendance/settings/confirmation", payload);
  return response.data.data;
};
