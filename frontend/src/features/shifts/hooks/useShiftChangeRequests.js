
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  createShiftChangeRequest,
  getShiftChangeRequests,
  getShiftChangeRequestById,
  approveShiftChangeRequest,
  rejectShiftChangeRequest,
} from "../api/shiftChangeRequestApi";

// Query keys
export const shiftChangeRequestKeys = {
  all: ["shiftChangeRequests"],
  lists: () => [...shiftChangeRequestKeys.all, "list"],
  list: (params) => [...shiftChangeRequestKeys.lists(), params],
  details: () => [...shiftChangeRequestKeys.all, "detail"],
  detail: (id) => [...shiftChangeRequestKeys.details(), id],
};

// Queries
export const useShiftChangeRequests = (params = {}, enabled = true) => {
  return useQuery({
    queryKey: shiftChangeRequestKeys.list(params),
    queryFn: () => getShiftChangeRequests(params),
    enabled,
  });
};

export const useShiftChangeRequestById = (requestId, enabled = true) => {
  return useQuery({
    queryKey: shiftChangeRequestKeys.detail(requestId),
    queryFn: () => getShiftChangeRequestById(requestId),
    enabled: Boolean(requestId) && enabled,
  });
};

// Mutations
export const useCreateShiftChangeRequest = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createShiftChangeRequest,
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: shiftChangeRequestKeys.all,
      });
      queryClient.invalidateQueries({
        queryKey: ["shifts"],
      });
    },
  });
};

export const useApproveShiftChangeRequest = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ requestId, data }) =>
      approveShiftChangeRequest(requestId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: shiftChangeRequestKeys.all,
      });
      queryClient.invalidateQueries({
        queryKey: ["shifts"],
      });
    },
  });
};

export const useRejectShiftChangeRequest = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ requestId, data }) =>
      rejectShiftChangeRequest(requestId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: shiftChangeRequestKeys.all,
      });
    },
  });
};
