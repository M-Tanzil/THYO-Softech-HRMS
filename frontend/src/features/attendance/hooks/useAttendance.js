
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { attendanceApi } from "../api/attendanceApi";

export const attendanceKeys = {
  all: ["attendance"],
  history: (params) => [...attendanceKeys.all, "history", params],
  lunch: (employeeId) => [...attendanceKeys.all, "lunch", employeeId],
};

// Get attendance history of the logged-in employee
export const useAttendanceHistory = (params = {}) => {
  return useQuery({
    queryKey: attendanceKeys.history(params),
    queryFn: () => attendanceApi.getHistory(params),
  });
};

// Check in
export const useCheckIn = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload) => attendanceApi.checkIn(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: attendanceKeys.all,
      });
    },
  });
};

// Check out
export const useCheckOut = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload) => attendanceApi.checkOut(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: attendanceKeys.all,
      });
    },
  });
};

// Get lunch status
export const useLunchStatus = (employeeId) => {
  return useQuery({
    queryKey: attendanceKeys.lunch(employeeId),
    queryFn: () => attendanceApi.getLunchStatus(),
    enabled: Boolean(employeeId),
    refetchInterval: 10000,
  });
};

// Start lunch
export const useStartLunch = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => attendanceApi.startLunch(),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: attendanceKeys.all,
      });
    },
  });
};

// Manually end lunch
export const useEndLunch = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => attendanceApi.endLunch(),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: attendanceKeys.all,
      });
    },
  });
};
