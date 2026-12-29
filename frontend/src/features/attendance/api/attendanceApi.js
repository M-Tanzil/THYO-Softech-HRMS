
import api from "../../../services/api/axios";

export const attendanceApi = {
  checkIn: async (payload) => {
    const response = await api.post("/attendance/check-in", payload);
    return response.data;
  },

  checkOut: async (payload) => {
    const response = await api.post("/attendance/check-out", payload);
    return response.data;
  },

  getHistory: async (params = {}) => {
    const response = await api.get("/attendance/history", { params });
    return response.data;
  },

  getLunchStatus: async () => {
    const response = await api.get("/attendance/lunch/status");
    return response.data;
  },

  startLunch: async () => {
    const response = await api.post("/attendance/lunch/start");
    return response.data;
  },

  endLunch: async () => {
    const response = await api.post("/attendance/lunch/end");
    return response.data;
  },

  dismissLunchAlert: async () => {
    const response = await api.post("/attendance/lunch/alert/dismiss");
    return response.data;
  },

  getPendingConfirmation: async () => {
    const response = await api.get("/attendance/confirmation/pending");
    return response.data;
  },

  getNextConfirmation: async () => {
    const response = await api.get("/attendance/confirmation/next");
    return response.data;
  },

  respondToConfirmation: async (confirmationId, responseValue) => {
    const response = await api.post(
      `/attendance/confirmation/${confirmationId}/respond`,
      { response: responseValue }
    );
    return response.data;
  },

  getTeamHistory: async (params = {}) => {
    const response = await api.get("/attendance/team-history", { params });
    return response.data;
  },

  getReviewQueue: async (params = {}) => {
    const response = await api.get("/attendance/review-queue", { params });
    return response.data;
  },

  resolveReview: async (attendanceId, payload) => {
    const response = await api.patch(
      `/attendance/${attendanceId}/review`,
      payload
    );
    return response.data;
  },
    // Manually mark employee attendance
  manualMark: async (payload) => {
    const response = await api.post("/attendance/manual-mark", payload);
    return response.data;
  },

  // Get Manager manual attendance permission (Admin only)
  getManagerManualAttendancePermission: async () => {
    const response = await api.get("/attendance/settings/manual-attendance");
    return response.data;
  },

  // Update Manager manual attendance permission (Admin only)
  updateManagerManualAttendancePermission: async (payload) => {
    const response = await api.patch(
      "/attendance/settings/manual-attendance",
      payload
    );
    return response.data;
  },

  getTeamAnalytics: async (params = {}) => {
    const response = await api.get("/attendance/team-analytics", {
      params,
    });
    return response.data;
  },

  exportMonthly: async (month, year) => {
    const response = await api.get("/attendance/export/monthly", {
      params: { month, year },
      responseType: "blob",
    });
    return response;
  },

  exportEmployee: async (employeeId, month, year) => {
    const response = await api.get(
      `/attendance/export/employee/${employeeId}`,
      { params: { month, year }, responseType: "blob" }
    );
    return response;
  },
};
