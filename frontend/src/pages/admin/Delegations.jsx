
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Building2,
  Users,
  ShieldCheck,
  Clock,
  Plus,
  RefreshCw,
  Search,
  CheckCircle2,
  XCircle,
  CalendarDays,
  Loader2,
} from "lucide-react";

import {
  getDelegations,
  getManagers,
  createDelegation,
  revokeDelegation,
  getCompanies,
  getBranches,
  getPermissions,
} from "../../services/api/delegations";

const ALLOWED_PERMISSIONS = [
  "branches:read",
  "branches:update",
  "branches:delete",
  "departments:create",
  "departments:read",
  "departments:update",
  "departments:delete",
  "designations:create",
  "designations:read",
  "designations:update",
  "designations:delete",
  "shifts:create",
  "shifts:read",
  "shifts:update",
  "shifts:delete",
];

const getErrorMessage = (error) =>
  error.response?.data?.message ||
  error.message ||
  "Something went wrong";

const formatDate = (value) => {
  if (!value) return "—";

  return new Date(value).toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
};

const getLocalDateTime = (date) => {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset)
    .toISOString()
    .slice(0, 16);
};

function Delegations() {
  const [companies, setCompanies] = useState([]);
  const [branches, setBranches] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [managers, setManagers] = useState([]);
  const [delegations, setDelegations] = useState([]);

  const [companyId, setCompanyId] = useState("");
  const [managerId, setManagerId] = useState("");
  const [branchIds, setBranchIds] = useState([]);
  const [permissionIds, setPermissionIds] = useState([]);

  const [startsAt, setStartsAt] = useState(
    getLocalDateTime(new Date())
  );

  const [endsAt, setEndsAt] = useState(
    getLocalDateTime(
      new Date(Date.now() + 24 * 60 * 60 * 1000)
    )
  );

  const [reason, setReason] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [revokingId, setRevokingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [search, setSearch] = useState("");

  const activeBranches = useMemo(
    () =>
      branches.filter(
        (branch) =>
          branch.companyId === companyId &&
          branch.status === "ACTIVE"
      ),
    [branches, companyId]
  );

  const allowedPermissions = useMemo(
    () =>
      permissions.filter((permission) =>
        ALLOWED_PERMISSIONS.includes(permission.name)
      ),
    [permissions]
  );

  const groupedPermissions = useMemo(() => {
    return allowedPermissions.reduce((groups, permission) => {
      const moduleName = permission.module || "Other";

      if (!groups[moduleName]) {
        groups[moduleName] = [];
      }

      groups[moduleName].push(permission);

      return groups;
    }, {});
  }, [allowedPermissions]);

  const filteredDelegations = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return delegations;

    return delegations.filter((item) => {
      const managerName = [
        item.manager?.employee?.firstName,
        item.manager?.employee?.lastName,
        item.manager?.email,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      return (
        managerName.includes(query) ||
        item.company?.name?.toLowerCase().includes(query) ||
        item.reason?.toLowerCase().includes(query)
      );
    });
  }, [delegations, search]);

  const activeCount = delegations.filter(
    (item) => item.status === "ACTIVE"
  ).length;

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const [
        companyResponse,
        branchResponse,
        permissionResponse,
        delegationResponse,
      ] = await Promise.all([
        getCompanies(),
        getBranches(),
        getPermissions(),
        getDelegations(),
      ]);

      setCompanies(companyResponse.data || []);
      setBranches(branchResponse.data || []);
      setPermissions(permissionResponse.data || []);
      setDelegations(delegationResponse.data || []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    setManagerId("");
    setBranchIds([]);
  }, [companyId]);

  useEffect(() => {
    if (!companyId) {
      setManagers([]);
      return;
    }

    let cancelled = false;

    const loadManagers = async () => {
      setManagerId("");
      setManagers([]);
      setError("");

      try {
        const response = await getManagers(companyId);

        if (!cancelled) {
          setManagers(response.data || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(getErrorMessage(err));
        }
      }
    };

    loadManagers();

    return () => {
      cancelled = true;
    };
  }, [companyId]);

  const toggleBranch = (id) => {
    setBranchIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    );
  };

  const togglePermission = (id) => {
    setPermissionIds((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    );
  };

  const handleCreate = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    if (!companyId || !managerId) {
      setError("Please select a company and Manager.");
      return;
    }

    if (!branchIds.length || !permissionIds.length) {
      setError("Select at least one branch and permission.");
      return;
    }

    const startDate = new Date(startsAt);
    const endDate = new Date(endsAt);

    if (
      Number.isNaN(startDate.getTime()) ||
      Number.isNaN(endDate.getTime()) ||
      endDate <= startDate
    ) {
      setError("End date and time must be after the start date.");
      return;
    }

    if (reason.trim().length < 5) {
      setError("Please enter a reason of at least 5 characters.");
      return;
    }

    const payload = {
      companyId,
      managerId,
      branchIds,
      permissionIds,
      startsAt: startDate.toISOString(),
      endsAt: endDate.toISOString(),
      reason: reason.trim(),
    };

    setSaving(true);

    try {
      await createDelegation(payload);

      setSuccess("Delegation created successfully.");

      setManagerId("");
      setBranchIds([]);
      setPermissionIds([]);
      setReason("");

      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleRevoke = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to revoke this delegation? The Manager will lose the delegated access."
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");
    setRevokingId(id);

    try {
      await revokeDelegation(id);

      setSuccess("Delegation revoked successfully.");
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setRevokingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
            Management
          </p>

          <h1 className="mt-1 text-3xl font-bold text-gray-950">
            Delegations
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Temporarily hand over selected administrative permissions
            to a Manager when Admin is unavailable.
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
          />
          Refresh
        </button>
      </div>

      {/* Alerts */}
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <XCircle className="mt-0.5 h-5 w-5 shrink-0" />
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          {success}
        </div>
      )}

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          icon={ArrowLeftRight}
          label="Total Delegations"
          value={delegations.length}
          color="indigo"
        />

        <SummaryCard
          icon={CheckCircle2}
          label="Active Delegations"
          value={activeCount}
          color="emerald"
        />

        <SummaryCard
          icon={Building2}
          label="Companies"
          value={companies.length}
          color="purple"
        />

        <SummaryCard
          icon={ShieldCheck}
          label="Available Permissions"
          value={allowedPermissions.length}
          color="orange"
        />
      </div>

      {/* Create Delegation */}
      <form
        onSubmit={handleCreate}
        className="space-y-6 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm md:p-6"
      >
        <div className="flex items-center gap-3 border-b border-gray-100 pb-5">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50">
            <Plus className="h-5 w-5 text-indigo-600" />
          </div>

          <div>
            <h2 className="text-lg font-bold text-gray-900">
              Create New Handover
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Select who receives access and what they can manage.
            </p>
          </div>
        </div>

        {/* Company and Manager */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              Company
            </label>

            <select
              value={companyId}
              onChange={(event) => setCompanyId(event.target.value)}
              required
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            >
              <option value="">Select company</option>

              {companies
                .filter((company) => company.status === "ACTIVE")
                .map((company) => (
                  <option key={company.id} value={company.id}>
                    {company.name}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              Manager
            </label>

            <select
              value={managerId}
              onChange={(event) => setManagerId(event.target.value)}
              required
              disabled={!companyId}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="">
                {!companyId
                  ? "Select company first"
                  : "Select Manager"}
              </option>

              {managers.map((manager) => {
                const employee = manager.employee;
                const name = [
                  employee?.firstName,
                  employee?.lastName,
                ]
                  .filter(Boolean)
                  .join(" ");

                return (
                  <option key={manager.id} value={manager.id}>
                    {name || manager.email}
                    {employee?.employeeCode
                      ? ` (${employee.employeeCode})`
                      : ""}
                  </option>
                );
              })}
            </select>

            {companyId && managers.length === 0 && (
              <p className="mt-2 text-xs text-orange-600">
                No active Managers found for this company.
              </p>
            )}
          </div>
        </div>

        {/* Branch Selection */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-gray-900">
                Branch Access
              </h3>
              <p className="mt-1 text-xs text-gray-500">
                Choose the branches the Manager can access.
              </p>
            </div>

            <span className="rounded-lg bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
              {branchIds.length} selected
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 rounded-xl border border-gray-200 bg-gray-50/60 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {!companyId ? (
              <p className="text-sm text-gray-500">
                Select a company to view its branches.
              </p>
            ) : activeBranches.length === 0 ? (
              <p className="text-sm text-gray-500">
                No active branches found for this company.
              </p>
            ) : (
              activeBranches.map((branch) => (
                <label
                  key={branch.id}
                  className="flex cursor-pointer items-center gap-3 rounded-lg border border-gray-200 bg-white p-3 transition hover:border-indigo-300"
                >
                  <input
                    type="checkbox"
                    checked={branchIds.includes(branch.id)}
                    onChange={() => toggleBranch(branch.id)}
                    className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                  />

                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-gray-800">
                      {branch.name}
                    </span>
                    <span className="text-xs text-gray-500">
                      {branch.code || "Branch"}
                    </span>
                  </span>
                </label>
              ))
            )}
          </div>
        </div>

        {/* Permission Selection */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-gray-900">
                Delegated Permissions
              </h3>
              <p className="mt-1 text-xs text-gray-500">
                Select only the permissions needed for the handover.
              </p>
            </div>

            <span className="rounded-lg bg-purple-50 px-3 py-1 text-xs font-semibold text-purple-700">
              {permissionIds.length} selected
            </span>
          </div>

          <div className="space-y-4">
            {Object.entries(groupedPermissions).map(
              ([moduleName, modulePermissions]) => (
                <div
                  key={moduleName}
                  className="overflow-hidden rounded-xl border border-gray-200"
                >
                  <div className="border-b border-gray-100 bg-gray-50 px-4 py-3">
                    <h4 className="text-sm font-bold capitalize text-gray-800">
                      {moduleName}
                    </h4>
                  </div>

                  <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
                    {modulePermissions.map((permission) => (
                      <label
                        key={permission.id}
                        className="flex cursor-pointer items-center gap-2 text-sm text-gray-700"
                      >
                        <input
                          type="checkbox"
                          checked={permissionIds.includes(permission.id)}
                          onChange={() =>
                            togglePermission(permission.id)
                          }
                          className="h-4 w-4 rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                        />

                        <span className="font-medium">
                          {permission.action || permission.name}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )
            )}

            {allowedPermissions.length === 0 && (
              <p className="rounded-xl border border-orange-200 bg-orange-50 p-4 text-sm text-orange-700">
                No delegatable permissions were returned by the API.
              </p>
            )}
          </div>
        </div>

        {/* Dates */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div>
            <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-700">
              <CalendarDays className="h-4 w-4 text-indigo-600" />
              Start Date & Time
            </label>

            <input
              type="datetime-local"
              value={startsAt}
              onChange={(event) => setStartsAt(event.target.value)}
              required
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-700">
              <Clock className="h-4 w-4 text-indigo-600" />
              End Date & Time
            </label>

            <input
              type="datetime-local"
              value={endsAt}
              onChange={(event) => setEndsAt(event.target.value)}
              required
              min={startsAt}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </div>

        {/* Reason */}
        <div>
          <label className="mb-2 block text-sm font-semibold text-gray-700">
            Reason for Handover
          </label>

          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            required
            minLength={5}
            maxLength={500}
            rows={3}
            placeholder="Explain why these permissions are being handed over..."
            className="w-full resize-y rounded-xl border border-gray-200 bg-gray-50 px-4 py-3 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
          />

          <p className="mt-1 text-right text-xs text-gray-400">
            {reason.length}/500
          </p>
        </div>

        {/* Submit */}
        <div className="flex justify-end border-t border-gray-100 pt-5">
          <button
            type="submit"
            disabled={saving || loading}
            className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Plus className="h-4 w-4" />
            )}

            {saving ? "Creating..." : "Create Handover"}
          </button>
        </div>
      </form>

      {/* Delegation Directory */}
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-gray-100 p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              Delegation Directory
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Review and revoke temporary Manager access.
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search Manager or company..."
              className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center gap-2 p-12 text-sm text-gray-500">
            <Loader2 className="h-5 w-5 animate-spin" />
            Loading delegations...
          </div>
        ) : filteredDelegations.length === 0 ? (
          <div className="p-12 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50">
              <ArrowLeftRight className="h-6 w-6 text-indigo-600" />
            </div>

            <h3 className="mt-4 font-bold text-gray-900">
              No delegations found
            </h3>

            <p className="mt-1 text-sm text-gray-500">
              Created handovers will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1000px]">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/70 text-left">
                  {[
                    "Manager",
                    "Company",
                    "Branches",
                    "Permissions",
                    "Duration",
                    "Status",
                    "Action",
                  ].map((heading) => (
                    <th
                      key={heading}
                      className="px-5 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {filteredDelegations.map((item) => {
                  const employee = item.manager?.employee;

                  const managerName = [
                    employee?.firstName,
                    employee?.lastName,
                  ]
                    .filter(Boolean)
                    .join(" ");

                  return (
                    <tr
                      key={item.id}
                      className="border-b border-gray-100 last:border-0 hover:bg-gray-50"
                    >
                      <td className="px-5 py-4">
                        <div className="font-semibold text-gray-900">
                          {managerName || item.manager?.email || "Manager"}
                        </div>
                        <div className="mt-1 text-xs text-gray-500">
                          {item.manager?.email}
                        </div>
                      </td>

                      <td className="px-5 py-4 text-sm text-gray-700">
                        {item.company?.name || "—"}
                      </td>

                      <td className="px-5 py-4 text-sm text-gray-700">
                        {item.branches?.length || 0} branches
                      </td>

                      <td className="px-5 py-4 text-sm text-gray-700">
                        {item.permissions?.length || 0} permissions
                      </td>

                      <td className="px-5 py-4">
                        <div className="text-xs text-gray-700">
                          <span className="font-semibold">From:</span>{" "}
                          {formatDate(item.startsAt)}
                        </div>
                        <div className="mt-1 text-xs text-gray-500">
                          <span className="font-semibold">To:</span>{" "}
                          {formatDate(item.endsAt)}
                        </div>
                      </td>

                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                            item.status === "ACTIVE"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {item.status === "ACTIVE" ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5" />
                          )}
                          {item.status || "UNKNOWN"}
                        </span>
                      </td>

                      <td className="px-5 py-4">
                        {item.status === "ACTIVE" ? (
                          <button
                            type="button"
                            onClick={() => handleRevoke(item.id)}
                            disabled={revokingId === item.id}
                            className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                          >
                            {revokingId === item.id
                              ? "Revoking..."
                              : "Revoke"}
                          </button>
                        ) : (
                          <span className="text-xs text-gray-400">
                            No action
                          </span>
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

function SummaryCard({ icon: Icon, label, value, color }) {
  const styles = {
    indigo: "bg-indigo-50 text-indigo-600",
    emerald: "bg-emerald-50 text-emerald-600",
    purple: "bg-purple-50 text-purple-600",
    orange: "bg-orange-50 text-orange-600",
  };

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div
        className={`flex h-11 w-11 items-center justify-center rounded-xl ${styles[color]}`}
      >
        <Icon className="h-5 w-5" />
      </div>

      <p className="mt-4 text-sm text-gray-500">{label}</p>

      <p className="mt-1 text-2xl font-bold text-gray-950">
        {value}
      </p>
    </div>
  );
}

export default Delegations;
