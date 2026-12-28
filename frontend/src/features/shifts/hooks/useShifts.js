
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  getShifts,
  getShiftById,
  getAvailableShifts,
  getMyShift,
  createShift,
  updateShift,
  deleteShift,
  getEmployeesForShiftAssignment,
  assignEmployeeShift,
} from "../api/shiftApi";
// =====================================================
// Query Keys
// =====================================================

export const shiftKeys = {
  all: ["shifts"],
  lists: () => [...shiftKeys.all, "list"],
  list: (params) => [...shiftKeys.lists(), params],
  details: () => [...shiftKeys.all, "detail"],
  detail: (id) => [...shiftKeys.details(), id],
  employees: () => [...shiftKeys.all, "employees"],
  available: () => [...shiftKeys.all, "available"],
  myShift: () => [...shiftKeys.all, "my-shift"],
};

// =====================================================
// Queries
// =====================================================

export const useShifts = (params = {}) => {
  return useQuery({
    queryKey: shiftKeys.list(params),
    queryFn: () => getShifts(params),
  });
};
export const useAvailableShifts = (enabled = true) => {
  return useQuery({
    queryKey: shiftKeys.available(),
    queryFn: getAvailableShifts,
    enabled,
  });
};
export const useMyShift = (enabled = true) => {
  return useQuery({
    queryKey: shiftKeys.myShift(),
    queryFn: getMyShift,
    enabled,
  });
};

export const useShiftById = (shiftId, enabled = true) => {
  return useQuery({
    queryKey: shiftKeys.detail(shiftId),
    queryFn: () => getShiftById(shiftId),
    enabled: Boolean(shiftId) && enabled,
  });
};

export const useEmployeesForShiftAssignment = (enabled = true) => {
  return useQuery({
    queryKey: shiftKeys.employees(),
    queryFn: getEmployeesForShiftAssignment,
    enabled,
  });
};

// =====================================================
// Mutations
// =====================================================

export const useCreateShift = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createShift,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: shiftKeys.all,
      });
    },
  });
};

export const useUpdateShift = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ shiftId, data }) =>
      updateShift(shiftId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: shiftKeys.all,
      });
    },
  });
};

export const useDeleteShift = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteShift,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: shiftKeys.all,
      });
    },
  });
};

export const useAssignEmployeeShift = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ employeeId, shiftId }) =>
      assignEmployeeShift(employeeId, shiftId),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: shiftKeys.all,
      });
    },
  });
};
