
import { useEffect, useMemo, useState } from "react";
import {
  Users,
  ShieldCheck,
  UserPlus,
  Search,
  CheckCircle2,
  XCircle,
  Mail,
  Plus,
  Pencil,
  Power,
  Trash2,
  X,
  KeyRound,
  AlertCircle,
  RefreshCw,
  LoaderCircle,
} from "lucide-react";

import {
  getUsers,
  createUser,
  updateUser,
  updateUserStatus,
  deleteUser,
} from "../../services/api/users";

import {
  getRoles,
  createRole,
  updateRole,
} from "../../services/api/roles";

const emptyUserForm = {
  email: "",
  employeeId: "",
  password: "",
  roleId: "",
};

const emptyRoleForm = {
  name: "",
  description: "",
};

const getErrorMessage = (error) =>
  error.response?.data?.message ||
  error.message ||
  "Something went wrong";

function UsersRoles() {
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [userModal, setUserModal] = useState(false);
  const [roleModal, setRoleModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [editingRole, setEditingRole] = useState(null);

  const [userForm, setUserForm] = useState(emptyUserForm);
  const [roleForm, setRoleForm] = useState(emptyRoleForm);

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      const [userData, roleData] = await Promise.all([
        getUsers(),
        getRoles(),
      ]);

      setUsers(userData);
      setRoles(roleData);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return users;

    return users.filter((user) =>
      [
        user.email,
        user.employeeId,
        ...(user.roles || []).map((role) => role.name),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [users, search]);

  const activeUsers = users.filter((user) => user.isActive).length;
  const inactiveUsers = users.length - activeUsers;

  const openAddUser = () => {
    setEditingUser(null);
    setUserForm({
      ...emptyUserForm,
      roleId: roles[0]?.id || "",
    });
    setError("");
    setUserModal(true);
  };

  const openEditUser = (user) => {
    setEditingUser(user);
    setUserForm({
      email: user.email || "",
      employeeId: user.employeeId || "",
      password: "",
      roleId: "",
    });
    setError("");
    setUserModal(true);
  };

  const closeUserModal = () => {
    if (saving) return;
    setUserModal(false);
    setEditingUser(null);
    setUserForm(emptyUserForm);
  };

  const handleUserSubmit = async (event) => {
    event.preventDefault();

    if (!userForm.email.trim()) {
      setError("Please enter a valid email address.");
      return;
    }

    if (!editingUser && userForm.password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (!editingUser && !userForm.roleId) {
      setError("Please select a role.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const payload = {
        email: userForm.email.trim(),
        employeeId: userForm.employeeId.trim() || undefined,
      };

      if (userForm.password) {
        payload.password = userForm.password;
      }

      if (!editingUser) {
        payload.roleId = userForm.roleId;
        await createUser(payload);
        setSuccess("User account created successfully.");
      } else {
        // The backend adds the selected role without removing
        // the user's existing role assignments.
        if (userForm.roleId) {
          payload.roleId = userForm.roleId;
        }

        await updateUser(editingUser.id, payload);
        setSuccess("User account updated successfully.");
      }

      closeUserModal();
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleUserStatus = async (user) => {
    const nextStatus = !user.isActive;

    if (
      !window.confirm(
        `${nextStatus ? "Activate" : "Deactivate"} ${user.email}?`
      )
    ) {
      return;
    }

    try {
      setError("");
      await updateUserStatus(user.id, nextStatus);
      setSuccess("User status updated successfully.");
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleDeleteUser = async (user) => {
    if (
      !window.confirm(
        `Permanently delete the account ${user.email}? This action cannot be undone.`
      )
    ) {
      return;
    }

    try {
      setError("");
      await deleteUser(user.id);
      setSuccess("User account deleted successfully.");
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const openAddRole = () => {
    setEditingRole(null);
    setRoleForm(emptyRoleForm);
    setError("");
    setRoleModal(true);
  };

  const openEditRole = (role) => {
    setEditingRole(role);
    setRoleForm({
      name: role.name || "",
      description: role.description || "",
    });
    setError("");
    setRoleModal(true);
  };

  const closeRoleModal = () => {
    if (saving) return;
    setRoleModal(false);
    setEditingRole(null);
    setRoleForm(emptyRoleForm);
  };

  const handleRoleSubmit = async (event) => {
    event.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const payload = {
        name: roleForm.name.trim(),
        description: roleForm.description.trim() || null,
      };

      if (editingRole) {
        await updateRole(editingRole.id, payload);
        setSuccess("Role updated successfully.");
      } else {
        await createRole(payload);
        setSuccess("Role created successfully.");
      }

      closeRoleModal();
      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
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
            Users & Roles
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Manage system accounts, roles and access levels.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={loadData}
            disabled={loading}
            className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>

          <button
            onClick={openAddRole}
            className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 hover:bg-indigo-50"
          >
            <ShieldCheck className="h-4 w-4" />
            Add Role
          </button>

          <button
            onClick={openAddUser}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            <UserPlus className="h-4 w-4" />
            Add User
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            {success}
          </span>
          <button onClick={() => setSuccess("")}>
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          icon={<Users className="h-5 w-5 text-indigo-600" />}
          label="Total Users"
          value={users.length}
        />
        <SummaryCard
          icon={<CheckCircle2 className="h-5 w-5 text-emerald-600" />}
          label="Active Users"
          value={activeUsers}
        />
        <SummaryCard
          icon={<ShieldCheck className="h-5 w-5 text-purple-600" />}
          label="Total Roles"
          value={roles.length}
        />
        <SummaryCard
          icon={<KeyRound className="h-5 w-5 text-orange-600" />}
          label="Assigned Permissions"
          value={roles.reduce(
            (total, role) =>
              total + (role._count?.permissions ?? role.permissions?.length ?? 0),
            0
          )}
        />
      </div>

      {/* User Directory */}
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-gray-100 p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              System Users
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Live user accounts from your database.
            </p>
          </div>

          <div className="relative w-full md:w-80">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search email, employee ID or role..."
              className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/70 text-left">
                {["User Account", "Employee ID", "Assigned Roles", "Status", "Actions"].map((heading) => (
                  <th
                    key={heading}
                    className={`px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500 ${
                      heading === "Actions" ? "text-right" : ""
                    }`}
                  >
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                    <LoaderCircle className="mx-auto mb-2 h-6 w-6 animate-spin" />
                    Loading users...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-sm text-gray-500">
                    No users found.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((user) => (
                  <tr key={user.id} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-sm font-bold text-indigo-600">
                          {(user.email || "U").slice(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-gray-900">
                            {user.email}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1 text-xs text-gray-400">
                            <Mail className="h-3 w-3" />
                            Account
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4 text-sm text-gray-600">
                      {user.employeeId || "—"}
                    </td>

                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-1.5">
                        {(user.roles || []).length ? (
                          user.roles.map((role) => (
                            <span
                              key={role.id}
                              className="rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700"
                            >
                              {role.name}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-gray-400">
                            No role assigned
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                        user.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-red-50 text-red-700"
                      }`}>
                        {user.isActive ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5" />
                        )}
                        {user.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>

                    <td className="px-6 py-4">
                      <div className="flex justify-end gap-1">
                        <button
                          type="button"
                          title="Edit user"
                          onClick={() => openEditUser(user)}
                          className="rounded-lg p-2 text-indigo-600 hover:bg-indigo-50"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          title={user.isActive ? "Deactivate user" : "Activate user"}
                          onClick={() => handleUserStatus(user)}
                          className={`rounded-lg p-2 ${
                            user.isActive
                              ? "text-amber-600 hover:bg-amber-50"
                              : "text-emerald-600 hover:bg-emerald-50"
                          }`}
                        >
                          <Power className="h-4 w-4" />
                        </button>

                        <button
                          type="button"
                          title="Delete user"
                          onClick={() => handleDeleteUser(user)}
                          className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Role Directory */}
      <div className="rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b border-gray-100 p-5">
          <h2 className="text-lg font-bold text-gray-900">
            System Roles
          </h2>
          <p className="mt-1 text-sm text-gray-500">
            View and manage role definitions and assigned access.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2 xl:grid-cols-3">
          {roles.map((role) => (
            <div
              key={role.id}
              className="rounded-2xl border border-gray-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50">
                  <ShieldCheck className="h-5 w-5 text-indigo-600" />
                </div>

                <button
                  type="button"
                  onClick={() => openEditRole(role)}
                  title="Edit role"
                  className="rounded-lg p-2 text-indigo-600 hover:bg-indigo-50"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              </div>

              <h3 className="mt-4 text-sm font-bold text-gray-900">
                {role.name}
              </h3>

              <p className="mt-1 min-h-10 text-xs leading-5 text-gray-500">
                {role.description || "No description provided."}
              </p>

              <div className="mt-4 flex items-center justify-between border-t border-gray-100 pt-4">
                <div>
                  <p className="text-lg font-bold text-gray-900">
                    {role._count?.userRoles ?? "—"}
                  </p>
                  <p className="text-[10px] text-gray-400">Users</p>
                </div>

                <div className="text-right">
                  <p className="text-lg font-bold text-indigo-600">
                    {role._count?.permissions ?? role.permissions?.length ?? 0}
                  </p>
                  <p className="text-[10px] text-gray-400">Permissions</p>
                </div>
              </div>
            </div>
          ))}

          {!loading && roles.length === 0 && (
            <p className="col-span-full py-8 text-center text-sm text-gray-500">
              No roles found.
            </p>
          )}
        </div>
      </div>

      {/* PREMIUM USER MODAL */}
      {userModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-md sm:p-6">
          <div className="relative flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-[26px] border border-white/70 bg-white shadow-[0_30px_100px_-20px_rgba(15,23,42,0.45)]">

            <div className="h-1.5 shrink-0 bg-gradient-to-r from-indigo-600 via-violet-500 to-purple-500" />

            <div className="relative shrink-0 overflow-hidden border-b border-slate-100 bg-gradient-to-br from-slate-50 via-white to-indigo-50/70 px-6 py-6 sm:px-8">
              <div className="pointer-events-none absolute -right-12 -top-20 h-52 w-52 rounded-full bg-indigo-100/60 blur-3xl" />

              <div className="relative flex items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-200">
                    <UserPlus className="h-7 w-7" />
                  </div>
                  <div>
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-600">
                      Account Management
                    </p>
                    <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                      {editingUser ? "Edit User Account" : "Create New User"}
                    </h2>
                    <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                      Configure login details and role assignment.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={closeUserModal}
                  className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-500 shadow-sm hover:bg-red-50 hover:text-red-600"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <form onSubmit={handleUserSubmit} className="flex min-h-0 flex-1 flex-col">
              <div className="flex-1 space-y-5 overflow-y-auto bg-slate-50/60 px-5 py-6 sm:px-8">

                {error && (
                  <div className="rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">
                    {error}
                  </div>
                )}

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <div className="mb-5 flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                      <Mail className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Account Information
                      </h3>
                      <p className="text-xs text-slate-400">
                        User email and employee reference
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="mb-2 block text-xs font-semibold text-slate-700">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        value={userForm.email}
                        onChange={(event) =>
                          setUserForm({ ...userForm, email: event.target.value })
                        }
                        placeholder="user@thyosoft.com"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                      />
                    </div>

                    <div>
                      <label className="mb-2 block text-xs font-semibold text-slate-700">
                        Employee ID
                      </label>
                      <input
                        value={userForm.employeeId}
                        onChange={(event) =>
                          setUserForm({ ...userForm, employeeId: event.target.value })
                        }
                        placeholder="e.g. EMP005"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                      />
                    </div>

                    {!editingUser && (
                      <div>
                        <label className="mb-2 block text-xs font-semibold text-slate-700">
                          Initial Password *
                        </label>
                        <input
                          type="password"
                          required
                          minLength={8}
                          maxLength={100}
                          value={userForm.password}
                          onChange={(event) =>
                            setUserForm({ ...userForm, password: event.target.value })
                          }
                          placeholder="At least 8 characters"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                        />
                      </div>
                    )}
                  </div>
                </section>

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <div className="mb-5 flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                      <ShieldCheck className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Role Assignment
                      </h3>
                      <p className="text-xs text-slate-400">
                        Select the access role for this account
                      </p>
                    </div>
                  </div>

                  <select
                    required={!editingUser}
                    value={userForm.roleId}
                    onChange={(event) =>
                      setUserForm({ ...userForm, roleId: event.target.value })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                  >
                    <option value="">
                      {editingUser ? "Keep existing role assignments" : "Select role"}
                    </option>
                    {roles.map((role) => (
                      <option key={role.id} value={role.id}>
                        {role.name}
                      </option>
                    ))}
                  </select>

                  {editingUser && (
                    <p className="mt-2 text-xs leading-5 text-amber-700">
                      Selecting a role adds that role to the account. Existing role assignments are not removed by this API.
                    </p>
                  )}

                  <div className="mt-4 rounded-xl border border-indigo-100 bg-gradient-to-r from-indigo-50 to-violet-50 p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">
                      Account Preview
                    </p>
                    <p className="mt-2 break-all text-sm font-bold text-indigo-950">
                      {userForm.email || "user@thyosoft.com"}
                    </p>
                    <p className="mt-1 text-xs text-indigo-700">
                      {userForm.employeeId || "Employee ID not provided"}
                    </p>
                    <p className="mt-1 text-xs text-indigo-600">
                      {roles.find((role) => role.id === userForm.roleId)?.name ||
                        (editingUser ? "Existing role assignments" : "No role selected")}
                    </p>
                  </div>
                </section>
              </div>

              <div className="flex shrink-0 flex-col-reverse gap-3 border-t border-slate-100 bg-white px-5 py-4 sm:flex-row sm:justify-end sm:px-8">
                <button
                  type="button"
                  onClick={closeUserModal}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 hover:-translate-y-0.5 disabled:opacity-50"
                >
                  {saving ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  {saving ? "Saving..." : editingUser ? "Save Changes" : "Create User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PREMIUM ROLE MODAL */}
      {roleModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-md sm:p-6">
          <div className="relative flex max-h-[94vh] w-full max-w-xl flex-col overflow-hidden rounded-[26px] border border-white/70 bg-white shadow-[0_30px_100px_-20px_rgba(15,23,42,0.45)]">

            <div className="h-1.5 shrink-0 bg-gradient-to-r from-indigo-600 via-violet-500 to-purple-500" />

            <div className="relative shrink-0 overflow-hidden border-b border-slate-100 bg-gradient-to-br from-slate-50 via-white to-indigo-50/70 px-6 py-6 sm:px-8">
              <div className="pointer-events-none absolute -right-12 -top-20 h-52 w-52 rounded-full bg-indigo-100/60 blur-3xl" />

              <div className="relative flex items-start justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-200">
                    <ShieldCheck className="h-7 w-7" />
                  </div>
                  <div>
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-600">
                      Access Management
                    </p>
                    <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                      {editingRole ? "Edit Role" : "Create New Role"}
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Define a role for your HRMS users.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={closeRoleModal}
                  className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <form onSubmit={handleRoleSubmit} className="flex min-h-0 flex-1 flex-col">
              <div className="flex-1 space-y-5 overflow-y-auto bg-slate-50/60 px-5 py-6 sm:px-8">

                {error && (
                  <div className="rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-700">
                    {error}
                  </div>
                )}

                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
                  <div className="mb-5 flex items-center gap-3">
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                      <ShieldCheck className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Role Information
                      </h3>
                      <p className="text-xs text-slate-400">
                        Name and purpose of the role
                      </p>
                    </div>
                  </div>

                  <label className="mb-2 block text-xs font-semibold text-slate-700">
                    Role Name *
                  </label>

                  <input
                    required
                    minLength={2}
                    maxLength={50}
                    value={roleForm.name}
                    onChange={(event) =>
                      setRoleForm({ ...roleForm, name: event.target.value })
                    }
                    placeholder="e.g. HR ADMIN"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold uppercase outline-none focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                  />

                  <div className="mt-5">
                    <div className="mb-2 flex items-center justify-between">
                      <label className="text-xs font-semibold text-slate-700">
                        Role Description
                      </label>
                      <span className="text-[10px] text-slate-400">
                        {roleForm.description.length}/255
                      </span>
                    </div>

                    <textarea
                      rows={4}
                      maxLength={255}
                      value={roleForm.description}
                      onChange={(event) =>
                        setRoleForm({
                          ...roleForm,
                          description: event.target.value,
                        })
                      }
                      placeholder="Describe the responsibilities and access level of this role..."
                      className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                    />
                  </div>
                </section>

                <section className="rounded-xl border border-indigo-100 bg-gradient-to-r from-indigo-50 to-violet-50 p-5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">
                    Role Preview
                  </p>
                  <div className="mt-3 flex items-center gap-3">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm">
                      <ShieldCheck className="h-5 w-5" />
                    </div>
                    <div>
                      <p className="text-sm font-bold text-indigo-950">
                        {roleForm.name.trim().toUpperCase() || "ROLE NAME"}
                      </p>
                      <p className="mt-1 text-xs text-indigo-700">
                        {roleForm.description || "Role description preview"}
                      </p>
                    </div>
                  </div>
                </section>
              </div>

              <div className="flex shrink-0 flex-col-reverse gap-3 border-t border-slate-100 bg-white px-5 py-4 sm:flex-row sm:justify-end sm:px-8">
                <button
                  type="button"
                  onClick={closeRoleModal}
                  className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 hover:-translate-y-0.5 disabled:opacity-50"
                >
                  {saving ? (
                    <LoaderCircle className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  {saving ? "Saving..." : editingRole ? "Save Changes" : "Create Role"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function SummaryCard({ icon, label, value }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gray-50">
        {icon}
      </div>
      <p className="mt-4 text-sm text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-bold text-gray-950">{value}</p>
    </div>
  );
}

export default UsersRoles;
