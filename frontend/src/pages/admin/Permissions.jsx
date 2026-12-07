
import { useEffect, useMemo, useState } from "react";
import {
  KeyRound,
  ShieldCheck,
  Search,
  Plus,
  CheckCircle2,
  X,
  Users,
  LockKeyhole,
  Save,
  RefreshCw,
  AlertCircle,
} from "lucide-react";

import {
  getPermissions,
  createPermission,
} from "../../services/api/permissions";

import {
  getRoles,
  updateRolePermissions,
} from "../../services/api/roles";

function Permissions() {
  const [permissions, setPermissions] = useState([]);
  const [roles, setRoles] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [showCreate, setShowCreate] = useState(false);
  const [showAssign, setShowAssign] = useState(false);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    module: "",
    action: "read",
    description: "",
  });

  const [selectedRole, setSelectedRole] = useState("");
  const [selectedPermissions, setSelectedPermissions] = useState([]);

  const loadData = async () => {
    setLoading(true);
    setError("");

    try {
      const [permissionData, roleData] = await Promise.all([
        getPermissions(),
        getRoles(),
      ]);

      setPermissions(Array.isArray(permissionData) ? permissionData : []);
      setRoles(Array.isArray(roleData) ? roleData : []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load permissions. Please check your access and backend."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const modules = useMemo(
    () => new Set(permissions.map((item) => item.module)).size,
    [permissions]
  );

  const filteredPermissions = useMemo(() => {
    const term = search.toLowerCase().trim();

    return permissions.filter((item) =>
      [
        item.name,
        item.module,
        item.action,
        item.description,
      ].some((value) => String(value || "").toLowerCase().includes(term))
    );
  }, [permissions, search]);

  const closeCreate = () => {
    setShowCreate(false);
    setForm({
      module: "",
      action: "read",
      description: "",
    });
  };

  const handleCreate = async (event) => {
    event.preventDefault();

    const module = form.module.trim().toLowerCase();
    const action = form.action.trim().toLowerCase();

    if (!module || !action) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await createPermission({
        name: `${module}:${action}`,
        module,
        action,
        description: form.description.trim(),
      });

      closeCreate();
      setSuccess("Permission created successfully.");
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to create permission."
      );
    } finally {
      setSaving(false);
    }
  };

  const openAssign = (role) => {
    setSelectedRole(role.id);

    const currentIds = (role.permissions || []).map((item) =>
      item.permissionId || item.permission?.id || item.id
    );

    setSelectedPermissions(currentIds.filter(Boolean));
    setShowAssign(true);
    setError("");
    setSuccess("");
  };

  const togglePermission = (permissionId) => {
    setSelectedPermissions((current) =>
      current.includes(permissionId)
        ? current.filter((id) => id !== permissionId)
        : [...current, permissionId]
    );
  };

  const handleAssign = async (event) => {
    event.preventDefault();

    if (!selectedRole) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      await updateRolePermissions(selectedRole, selectedPermissions);

      setShowAssign(false);
      setSuccess("Role permissions updated successfully.");
      await loadData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to update role permissions."
      );
    } finally {
      setSaving(false);
    }
  };

  const selectedRoleData = roles.find(
    (role) => role.id === selectedRole
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
            Management
          </p>
          <h1 className="mt-1 text-3xl font-bold text-gray-950">
            Permissions
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Manage system permissions and control role-based access.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={loadData}
            className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh
          </button>

          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Add Permission
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          <CheckCircle2 className="h-5 w-5" />
          {success}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SummaryCard
          icon={<KeyRound className="h-5 w-5 text-indigo-600" />}
          label="Total Permissions"
          value={permissions.length}
          color="bg-indigo-50"
        />
        <SummaryCard
          icon={<ShieldCheck className="h-5 w-5 text-purple-600" />}
          label="Available Roles"
          value={roles.length}
          color="bg-purple-50"
        />
        <SummaryCard
          icon={<LockKeyhole className="h-5 w-5 text-orange-600" />}
          label="Permission Modules"
          value={modules}
          color="bg-orange-50"
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-gray-100 p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              Permission Directory
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Permissions retrieved from your database.
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search permissions..."
              className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-indigo-500 focus:bg-white"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-gray-500">
            Loading permissions...
          </div>
        ) : filteredPermissions.length === 0 ? (
          <div className="p-12 text-center">
            <KeyRound className="mx-auto h-9 w-9 text-gray-300" />
            <p className="mt-3 font-semibold text-gray-700">
              No permissions found
            </p>
            <p className="mt-1 text-sm text-gray-500">
              Try another search or create a permission.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px]">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50/70 text-left">
                  {["Permission", "Module", "Action", "Description", "Status"].map((heading) => (
                    <th
                      key={heading}
                      className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody>
                {filteredPermissions.map((permission) => (
                  <tr
                    key={permission.id || permission.name}
                    className="border-b border-gray-100 last:border-0 hover:bg-gray-50"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-50">
                          <KeyRound className="h-4 w-4 text-indigo-600" />
                        </div>
                        <span className="font-mono text-sm font-semibold text-gray-900">
                          {permission.name}
                        </span>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <span className="rounded-lg bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-700">
                        {permission.module}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-sm font-medium capitalize text-gray-700">
                      {permission.action}
                    </td>

                    <td className="px-6 py-4 text-sm text-gray-500">
                      {permission.description || "—"}
                    </td>

                    <td className="px-6 py-4">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Available
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="border-t border-gray-100 px-5 py-3 text-xs text-gray-500">
          Showing {filteredPermissions.length} of {permissions.length} permissions
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b border-gray-100 p-5">
          <h2 className="text-lg font-bold text-gray-900">
            Role Permission Assignment
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            Select a role to manage the permissions assigned to it.
          </p>
        </div>

        {roles.length === 0 ? (
          <p className="p-6 text-sm text-gray-500">
            No roles are available.
          </p>
        ) : (
          <div className="divide-y divide-gray-100">
            {roles.map((role) => (
              <div
                key={role.id}
                className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-50">
                    <Users className="h-5 w-5 text-purple-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-900">
                      {role.name}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {role._count?.userRoles ?? 0} users ·{" "}
                      {role.permissions?.length ?? role._count?.permissions ?? 0} permissions
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => openAssign(role)}
                  className="rounded-xl border border-indigo-200 px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-50"
                >
                  Manage Permissions
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {showCreate && (
        <Modal
          title="Create Permission"
          subtitle="Add a new system permission."
          onClose={closeCreate}
        >
          <form onSubmit={handleCreate} className="space-y-5">
            <div>
              <label className="mb-2 block text-sm font-semibold text-gray-700">
                Module Name
              </label>
              <input
                required
                value={form.module}
                onChange={(e) =>
                  setForm({ ...form, module: e.target.value })
                }
                placeholder="Example: employees"
                className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-gray-700">
                Action
              </label>
              <select
                value={form.action}
                onChange={(e) =>
                  setForm({ ...form, action: e.target.value })
                }
                className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-indigo-500"
              >
                {["create", "read", "update", "delete", "approve", "reject"].map((action) => (
                  <option key={action} value={action}>
                    {action.charAt(0).toUpperCase() + action.slice(1)}
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-xl bg-indigo-50 p-4">
              <p className="text-xs font-semibold uppercase text-indigo-600">
                Permission name preview
              </p>
              <p className="mt-2 font-mono font-bold text-indigo-900">
                {form.module.trim().toLowerCase() || "module"}:{form.action}
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-semibold text-gray-700">
                Description
              </label>
              <textarea
                rows={3}
                maxLength={300}
                value={form.description}
                onChange={(e) =>
                  setForm({ ...form, description: e.target.value })
                }
                placeholder="Describe what this permission allows..."
                className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex justify-end gap-3 border-t border-gray-100 pt-5">
              <button
                type="button"
                onClick={closeCreate}
                className="rounded-xl border border-gray-200 px-5 py-2.5 text-sm font-semibold text-gray-700"
              >
                Cancel
              </button>
              <button
                disabled={saving || !form.module.trim()}
                className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                {saving ? "Creating..." : "Create Permission"}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showAssign && (
        <Modal
          title="Manage Role Permissions"
          subtitle={`Assign permissions to ${selectedRoleData?.name || "this role"}.`}
          onClose={() => setShowAssign(false)}
          wide
        >
          <form onSubmit={handleAssign} className="space-y-5">
            <div className="flex items-center justify-between rounded-xl bg-indigo-50 p-4">
              <div>
                <p className="text-xs font-semibold uppercase text-indigo-600">
                  Selected role
                </p>
                <p className="mt-1 font-bold text-indigo-950">
                  {selectedRoleData?.name}
                </p>
              </div>
              <span className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-indigo-700">
                {selectedPermissions.length} selected
              </span>
            </div>

            <p className="text-xs text-amber-700">
              Saving replaces this role's existing permission assignments with the selections below.
            </p>

            <div className="max-h-[50vh] space-y-2 overflow-y-auto pr-1">
              {permissions.map((permission) => (
                <label
                  key={permission.id}
                  className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3 hover:border-indigo-300 hover:bg-indigo-50/40"
                >
                  <input
                    type="checkbox"
                    checked={selectedPermissions.includes(permission.id)}
                    onChange={() => togglePermission(permission.id)}
                    className="mt-1 h-4 w-4 accent-indigo-600"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-sm font-semibold text-gray-900">
                      {permission.name}
                    </p>
                    <p className="mt-1 text-xs text-gray-500">
                      {permission.description || permission.module}
                    </p>
                  </div>
                </label>
              ))}
            </div>

            <div className="flex justify-end gap-3 border-t border-gray-100 pt-5">
              <button
                type="button"
                onClick={() => setShowAssign(false)}
                className="rounded-xl border border-gray-200 px-5 py-2.5 text-sm font-semibold text-gray-700"
              >
                Cancel
              </button>
              <button
                disabled={saving}
                className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-50"
              >
                <Save className="h-4 w-4" />
                {saving ? "Saving..." : "Save Assignments"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

function SummaryCard({ icon, label, value, color }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${color}`}>
        {icon}
      </div>
      <p className="mt-4 text-sm text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-gray-950">{value}</p>
    </div>
  );
}

function Modal({ title, subtitle, onClose, children, wide = false }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/50 p-4 backdrop-blur-sm">
      <div className={`my-auto w-full ${wide ? "max-w-2xl" : "max-w-lg"} overflow-hidden rounded-2xl bg-white shadow-2xl`}>
        <div className="flex items-start justify-between bg-gradient-to-r from-indigo-600 to-violet-600 p-6 text-white">
          <div>
            <h2 className="text-xl font-bold">{title}</h2>
            <p className="mt-1 text-sm text-indigo-100">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-white/80 hover:bg-white/15 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

export default Permissions;
