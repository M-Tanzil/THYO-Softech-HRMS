
import { useMemo, useState } from "react";
import {
  Clock3,
  Hourglass,
  CalendarDays,
  ClipboardList,
  Coffee,
} from "lucide-react";
import { getCurrentUser } from "../../../services/storage/currentUser";

import {
  useMyShift,
  useAvailableShifts,
} from "../hooks/useShifts";

import {
  useCreateShiftChangeRequest,
  useShiftChangeRequests,
} from "../hooks/useShiftChangeRequests";

const getErrorMessage = (error) =>
  error?.response?.data?.message ||
  error?.response?.data?.error ||
  error?.message ||
  "Something went wrong.";

const getResponseData = (queryData) => queryData?.data ?? queryData;

const formatShiftTime = (time) => {
  if (!time) return "--";

  if (/^\d{2}:\d{2}$/.test(time)) return time;

  const date = new Date(time);

  return Number.isNaN(date.getTime())
    ? time
    : date.toISOString().slice(11, 16);
};

const formatRequestDate = (date) => {
  if (!date) return "--";

  const parsedDate = new Date(date);

  return Number.isNaN(parsedDate.getTime())
    ? "--"
    : parsedDate.toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
};

const getStatusClasses = (status) => {
  switch (status) {
    case "APPROVED":
      return "bg-emerald-50 text-emerald-700 ring-emerald-200";

    case "REJECTED":
      return "bg-red-50 text-red-700 ring-red-200";

    default:
      return "bg-amber-50 text-amber-700 ring-amber-200";
  }
};

function MyShiftPage() {
  const user = useMemo(() => getCurrentUser(), []);

  const roles = user?.roles || [];

  const isPersonalShiftUser = roles.some((role) =>
    ["EMPLOYEE", "EMPLOYEE ROLE", "MANAGER", "MANAGER ROLE"].includes(role)
  );

  const isManager = roles.some((role) =>
    ["MANAGER", "MANAGER ROLE"].includes(role)
  );
  const myShiftQuery = useMyShift(isPersonalShiftUser);

  const availableShiftsQuery =
    useAvailableShifts(isPersonalShiftUser);

  const requestsQuery = useShiftChangeRequests(
    {
      page: 1,
      limit: 20,
      ...(isManager ? { mine: "true" } : {}),
    },
    isPersonalShiftUser
  );

  const createRequestMutation =
    useCreateShiftChangeRequest();

  const currentShift =
    getResponseData(myShiftQuery.data) || null;

  const availableShifts =
    getResponseData(availableShiftsQuery.data) || [];

  const requests =
    getResponseData(requestsQuery.data) || [];

  const isNoShiftAssigned =
    myShiftQuery.error?.response?.status === 404;

  const [requestedShiftId, setRequestedShiftId] =
    useState("");

  const [requestReason, setRequestReason] =
    useState("");

  const [notice, setNotice] = useState(null);

  const showNotice = (type, message) => {
    setNotice({ type, message });
    window.setTimeout(() => setNotice(null), 4000);
  };

  const handleShiftChangeRequest = async (event) => {
    event.preventDefault();

    if (!requestedShiftId) {
      showNotice("error", "Please select a shift.");
      return;
    }

    if (
      !requestReason.trim() ||
      requestReason.trim().length < 3
    ) {
      showNotice(
        "error",
        "Please provide a reason of at least 3 characters."
      );
      return;
    }

    if (requestedShiftId === currentShift?.id) {
      showNotice(
        "error",
        "You are already assigned to this shift."
      );
      return;
    }

    try {
      await createRequestMutation.mutateAsync({
        requestedShiftId,
        reason: requestReason.trim(),
      });

      showNotice(
        "success",
        "Shift change request submitted successfully."
      );

      setRequestedShiftId("");
      setRequestReason("");
    } catch (error) {
      showNotice("error", getErrorMessage(error));
    }
  };

  if (myShiftQuery.isLoading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <div className="text-sm font-medium text-slate-500">
          Loading your shift...
        </div>
      </div>
    );
  }

  if (myShiftQuery.isError && !isNoShiftAssigned) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700">
        {getErrorMessage(myShiftQuery.error)}

        <button
          onClick={() => myShiftQuery.refetch()}
          className="ml-3 font-semibold underline"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}

      <div>
        <h1 className="text-2xl font-bold text-slate-800">
          My Shift
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          View your assigned shift and request a shift change.
        </p>
      </div>

      {/* Notifications */}

      {notice && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${notice.type === "success"
              ? "border-green-200 bg-green-50 text-green-700"
              : "border-red-200 bg-red-50 text-red-700"
            }`}
        >
          {notice.message}
        </div>
      )}

      {/* Current Assignment */}

      <div className="overflow-hidden rounded-xl border border-indigo-100 bg-white shadow-sm">
        <div className="bg-indigo-600 px-6 py-5 text-white">
          <p className="text-sm font-medium text-indigo-100">
            YOUR CURRENT ASSIGNMENT
          </p>

          <h2 className="mt-2 text-2xl font-bold">
            {currentShift?.name || "No Shift Assigned"}
          </h2>

          <p className="mt-2 text-sm text-indigo-100">
            {currentShift
              ? `${formatShiftTime(currentShift.startTime)} – ${formatShiftTime(currentShift.endTime)}`
              : "Please contact your manager or administrator."}
          </p>
        </div>

        {currentShift && (
          <div className="grid gap-4 p-6 sm:grid-cols-2 xl:grid-cols-4">

            {/* Regular Hours */}

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-lg shadow-indigo-300/40">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">
                  Regular Hours
                </p>

                <div className="rounded-xl bg-indigo-50 p-3 text-indigo-600 shadow-md shadow-indigo-200/60">
                  <Clock3 size={20} />
                </div>
              </div>

              <p className="mt-4 text-3xl font-bold text-slate-900">
                {currentShift.regularHours} hrs
              </p>
            </div>

            {/* Grace Period */}

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-lg shadow-amber-300/40">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">
                  Grace Period
                </p>

                <div className="rounded-xl bg-amber-50 p-3 text-amber-600 shadow-md shadow-amber-200/60">
                  <Hourglass size={20} />
                </div>
              </div>

              <p className="mt-4 text-3xl font-bold text-slate-900">
                {currentShift.graceMinutes} min
              </p>
            </div>

            {/* Lunch Duration */}

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-lg shadow-orange-300/40">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">
                  Lunch Duration
                </p>

                <div className="rounded-xl bg-orange-50 p-3 text-orange-600 shadow-md shadow-orange-200/60">
                  <Coffee size={20} />
                </div>
              </div>

              <p className="mt-4 text-3xl font-bold text-slate-900">
                {currentShift.lunchDurationMinutes ?? 60} min
              </p>

              <p className="mt-1 text-xs text-slate-500">
                You can start your one lunch break at any time during your shift.
              </p>
            </div>

            {/* Weekly Off */}

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-lg shadow-emerald-300/40">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">
                  Weekly Off
                </p>

                <div className="rounded-xl bg-emerald-50 p-3 text-emerald-600 shadow-md shadow-emerald-200/60">
                  <CalendarDays size={20} />
                </div>
              </div>

              <p className="mt-4 text-lg font-bold text-slate-900">
                {(currentShift.weeklyOffDays || [])
                  .map(
                    (day) =>
                      day.charAt(0) +
                      day.slice(1).toLowerCase()
                  )
                  .join(", ") || "None"}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Request Shift Change */}

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5">
          <h2 className="text-lg font-semibold text-slate-800">
            Request Shift Change
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            Select your preferred shift and provide a reason.
            Your request will be reviewed by your branch manager
            or administrator.
          </p>
        </div>

        {availableShiftsQuery.isLoading ? (
          <p className="text-sm text-slate-500">
            Loading available shifts...
          </p>
        ) : availableShiftsQuery.isError ? (
          <div className="text-sm text-red-600">
            {getErrorMessage(availableShiftsQuery.error)}

            <button
              type="button"
              onClick={() => availableShiftsQuery.refetch()}
              className="ml-2 font-semibold underline"
            >
              Try again
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleShiftChangeRequest}
            className="space-y-4"
          >
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Requested Shift *
              </label>

              <select
                value={requestedShiftId}
                onChange={(event) =>
                  setRequestedShiftId(event.target.value)
                }
                required
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
              >
                <option value="">Select a shift</option>

                {availableShifts
                  .filter(
                    (shift) => shift.id !== currentShift?.id
                  )
                  .map((shift) => (
                    <option key={shift.id} value={shift.id}>
                      {shift.name} (
                      {formatShiftTime(shift.startTime)} –{" "}
                      {formatShiftTime(shift.endTime)})
                    </option>
                  ))}
              </select>

              {availableShifts.filter(
                (shift) => shift.id !== currentShift?.id
              ).length === 0 && (
                  <p className="mt-2 text-xs text-amber-600">
                    No other active shifts are currently available.
                  </p>
                )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Reason for Request *
              </label>

              <textarea
                value={requestReason}
                onChange={(event) =>
                  setRequestReason(event.target.value)
                }
                rows={4}
                maxLength={500}
                required
                minLength={3}
                placeholder="Explain why you are requesting this shift change..."
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-indigo-500"
              />

              <p className="mt-1 text-right text-xs text-slate-400">
                {requestReason.length}/500 characters
              </p>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={
                  createRequestMutation.isPending ||
                  !requestedShiftId ||
                  !requestReason.trim()
                }
                className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {createRequestMutation.isPending
                  ? "Submitting..."
                  : "Submit Request"}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Shift Change Request History */}

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <ClipboardList
              size={21}
              className="shrink-0 text-indigo-600"
            />

            <div>
              <h2 className="font-semibold text-slate-900">
                Shift Change Requests
              </h2>

              <p className="mt-0.5 text-xs text-slate-500">
                {requests.length} total{" "}
                {requests.length === 1 ? "request" : "requests"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-8 text-xs font-medium sm:pl-0">
            <span className="text-amber-600">
              Pending:{" "}
              {requests.filter(
                (r) => r.status === "PENDING"
              ).length}
            </span>

            <span className="text-emerald-600">
              Approved:{" "}
              {requests.filter(
                (r) => r.status === "APPROVED"
              ).length}
            </span>

            <span className="text-red-600">
              Rejected:{" "}
              {requests.filter(
                (r) => r.status === "REJECTED"
              ).length}
            </span>
          </div>
        </div>

        {requestsQuery.isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Loading request history...
          </div>
        ) : requestsQuery.isError ? (
          <div className="p-6 text-sm text-red-600">
            {getErrorMessage(requestsQuery.error)}

            <button
              type="button"
              onClick={() => requestsQuery.refetch()}
              className="ml-2 font-semibold underline"
            >
              Try again
            </button>
          </div>
        ) : requests.length === 0 ? (
          <div className="p-8 text-center">
            <p className="font-medium text-slate-700">
              No shift-change requests yet.
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Your submitted requests will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-4">Date</th>
                  <th className="px-5 py-4">Shift Change</th>
                  <th className="px-5 py-4">Status</th>
                  <th className="px-5 py-4">Reviewer</th>
                  <th className="px-5 py-4">Details</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100">
                {requests.map((request) => {
                  const reviewerName =
                    request.reviewer?.employee
                      ? `${request.reviewer.employee.firstName} ${request.reviewer.employee.lastName}`
                      : request.reviewer?.email || null;

                  return (
                    <tr
                      key={request.id}
                      className="align-top transition-colors hover:bg-slate-50/60"
                    >
                      <td className="whitespace-nowrap px-5 py-5 text-slate-700">
                        {formatRequestDate(request.createdAt)}
                      </td>

                      <td className="min-w-[250px] px-5 py-5">
                        <p className="font-semibold text-slate-800">
                          {request.currentShift?.name ||
                            "No current shift"}

                          <span className="px-1.5 text-slate-400">
                            →
                          </span>

                          {request.requestedShift?.name ||
                            "Requested shift"}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {request.currentShift
                            ? `${formatShiftTime(request.currentShift.startTime)} – ${formatShiftTime(request.currentShift.endTime)}`
                            : "No current shift"}

                          <span className="px-1.5">→</span>

                          {request.requestedShift
                            ? `${formatShiftTime(request.requestedShift.startTime)} – ${formatShiftTime(request.requestedShift.endTime)}`
                            : "--"}
                        </p>
                      </td>

                      <td className="px-5 py-5">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ${getStatusClasses(request.status)}`}
                        >
                          {request.status}
                        </span>
                      </td>

                      <td className="min-w-[150px] px-5 py-5">
                        {reviewerName ? (
                          <>
                            <p className="font-medium text-slate-800">
                              {reviewerName}
                            </p>

                            {request.reviewedAt && (
                              <p className="mt-1 text-xs text-slate-500">
                                {formatRequestDate(request.reviewedAt)}
                              </p>
                            )}
                          </>
                        ) : (
                          <span className="text-sm text-slate-400">
                            {request.status === "PENDING"
                              ? "Awaiting review"
                              : "—"}
                          </span>
                        )}
                      </td>

                      <td className="min-w-[240px] max-w-sm px-5 py-5 text-sm leading-5 text-slate-500">
                        <p>{request.reason || "—"}</p>

                        {request.reviewerComments && (
                          <p className="mt-2 text-slate-600">
                            <span className="font-medium text-slate-700">
                              Review:{" "}
                            </span>
                            {request.reviewerComments}
                          </p>
                        )}

                        {request.rejectionReason && (
                          <p className="mt-2 text-red-600">
                            <span className="font-medium">
                              Rejection:{" "}
                            </span>
                            {request.rejectionReason}
                          </p>
                        )}

                        {request.status === "PENDING" && (
                          <p className="mt-2 text-xs text-amber-700">
                            Your current shift remains unchanged until approval.
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default MyShiftPage;
