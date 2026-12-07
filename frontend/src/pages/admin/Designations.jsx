
import { useEffect, useMemo, useState } from "react";
import {
  BriefcaseBusiness,
  Building2,
  Plus,
  Search,
  Pencil,
  Power,
  X,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  LoaderCircle,
} from "lucide-react";

import api from "../../services/api/axios";
import {
  getDesignations,
  createDesignation,
  updateDesignation,
  updateDesignationStatus,
} from "../../services/api/designations";

const initialForm = {
  companyId: "",
  name: "",
  description: "",
  level: "",
  status: "ACTIVE",
};

const getErrorMessage = (error) =>
  error.response?.data?.message ||
  error.message ||
  "Something went wrong";

function Designations() {
  const [designations, setDesignations] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [search, setSearch] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(initialForm);

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      const [designationData, companyResponse] = await Promise.all([
        getDesignations(),
        api.get("/companies"),
      ]);

      setDesignations(Array.isArray(designationData) ? designationData : []);
      setCompanies(
        Array.isArray(companyResponse.data?.data)
          ? companyResponse.data.data
          : []
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const activeCompanies = useMemo(
    () =>
      companies.filter(
        (company) =>
          String(company.status || "ACTIVE").toUpperCase() !== "INACTIVE"
      ),
    [companies]
  );

  const filteredDesignations = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return designations;

    return designations.filter((item) =>
      [
        item.name,
        item.description,
        item.company?.name,
        item.level,
        item.status,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [designations, search]);

  const activeCount = designations.filter(
    (item) =>
      String(item.status || "ACTIVE").toUpperCase() === "ACTIVE"
  ).length;

  const openCreate = () => {
    setEditingId(null);
    setForm({
      ...initialForm,
      companyId: activeCompanies[0]?.id || "",
    });
    setError("");
    setSuccess("");
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setForm({
      companyId: item.companyId || item.company?.id || "",
      name: item.name || "",
      description: item.description || "",
      level: item.level ?? "",
      status: item.status || "ACTIVE",
    });
    setError("");
    setSuccess("");
    setModalOpen(true);
  };

  const closeModal = () => {
    if (saving) return;
    setModalOpen(false);
    setEditingId(null);
    setForm(initialForm);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.companyId) {
      setError("Please select a company.");
      return;
    }

    if (form.name.trim().length < 2) {
      setError("Designation name must contain at least 2 characters.");
      return;
    }

    try {
      setSaving(true);
      setError("");

      const payload = {
        companyId: form.companyId,
        name: form.name.trim(),
        description: form.description.trim() || null,
        level: form.level === "" ? null : Number(form.level),
        status: form.status,
      };

      if (editingId) {
        await updateDesignation(editingId, payload);
        setSuccess("Designation updated successfully.");
      } else {
        await createDesignation(payload);
        setSuccess("Designation created successfully.");
      }

      setModalOpen(false);
      setEditingId(null);
      setForm(initialForm);

      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleStatus = async (item) => {
    const currentStatus = String(item.status || "ACTIVE").toUpperCase();
    const nextStatus =
      currentStatus === "ACTIVE" ? "INACTIVE" : "ACTIVE";

    const confirmed = window.confirm(
      `${nextStatus === "INACTIVE" ? "Deactivate" : "Activate"} ${item.name}?`
    );

    if (!confirmed) return;

    try {
      setError("");
      setSuccess("");

      await updateDesignationStatus(item.id, nextStatus);

      setSuccess(
        `${item.name} ${nextStatus === "ACTIVE" ? "activated" : "deactivated"} successfully.`
      );

      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
            Organization
          </p>
          <h1 className="mt-1 text-3xl font-bold text-gray-950">
            Designations
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            Manage employee job titles and organizational levels.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={loadData}
            disabled={loading}
            className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>

          <button
            onClick={openCreate}
            className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Add Designation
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
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {success}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <SummaryCard
          icon={<BriefcaseBusiness className="h-5 w-5 text-indigo-600" />}
          label="Total Designations"
          value={designations.length}
        />
        <SummaryCard
          icon={<CheckCircle2 className="h-5 w-5 text-emerald-600" />}
          label="Active Designations"
          value={activeCount}
        />
        <SummaryCard
          icon={<Building2 className="h-5 w-5 text-purple-600" />}
          label="Companies"
          value={new Set(designations.map((item) => item.companyId)).size}
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-gray-100 p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              Designation Directory
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Live designation records from your database.
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              type="search"
              placeholder="Search designations..."
              className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px]">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/70 text-left">
                {["Designation", "Company", "Level", "Status", "Actions"].map(
                  (heading) => (
                    <th
                      key={heading}
                      className={`px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500 ${
                        heading === "Actions" ? "text-right" : ""
                      }`}
                    >
                      {heading}
                    </th>
                  )
                )}
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-gray-500">
                    <LoaderCircle className="mx-auto mb-2 h-6 w-6 animate-spin" />
                    Loading designations...
                  </td>
                </tr>
              ) : filteredDesignations.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-sm text-gray-500">
                    No designations found.
                  </td>
                </tr>
              ) : (
                filteredDesignations.map((item) => {
                  const active =
                    String(item.status || "ACTIVE").toUpperCase() === "ACTIVE";

                  return (
                    <tr
                      key={item.id}
                      className="border-b border-gray-100 last:border-0 hover:bg-gray-50"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50">
                            <BriefcaseBusiness className="h-5 w-5 text-indigo-600" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-gray-900">
                              {item.name}
                            </p>
                            <p className="text-xs text-gray-400">
                              {item.description || item.id}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4 text-sm text-gray-600">
                        {item.company?.name || "—"}
                      </td>

                      <td className="px-6 py-4">
                        <span className="rounded-lg bg-purple-50 px-3 py-1.5 text-xs font-bold text-purple-700">
                          {item.level == null ? "—" : `L${item.level}`}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                            active
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          {active ? "Active" : "Inactive"}
                        </span>
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => openEdit(item)}
                            title="Edit designation"
                            className="rounded-lg p-2 text-indigo-600 hover:bg-indigo-50"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>

                          <button
                            onClick={() => handleStatus(item)}
                            title={active ? "Deactivate" : "Activate"}
                            className={`rounded-lg p-2 ${
                              active
                                ? "text-red-600 hover:bg-red-50"
                                : "text-emerald-600 hover:bg-emerald-50"
                            }`}
                          >
                            <Power className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>


{modalOpen && (
  <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-md sm:p-6">
    <div className="relative flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-[26px] border border-white/70 bg-white shadow-[0_30px_100px_-20px_rgba(15,23,42,0.45)]">

      {/* Premium top accent */}
      <div className="h-1.5 shrink-0 bg-gradient-to-r from-indigo-600 via-violet-500 to-purple-500" />

      {/* Header */}
      <div className="relative shrink-0 overflow-hidden border-b border-slate-100 bg-gradient-to-br from-slate-50 via-white to-indigo-50/70 px-6 py-6 sm:px-8">
        <div className="pointer-events-none absolute -right-12 -top-20 h-52 w-52 rounded-full bg-indigo-100/60 blur-3xl" />

        <div className="relative flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-200">
              <BriefcaseBusiness className="h-7 w-7" />
            </div>

            <div>
              <div className="mb-1 flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-600">
                  Organization Management
                </span>

                <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[9px] font-bold text-indigo-700">
                  DESIGNATION
                </span>
              </div>

              <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                {editingId ? "Edit Designation" : "Create New Designation"}
              </h2>

              <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                Define job titles and organizational levels.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeModal}
            disabled={saving}
            className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-500 shadow-sm transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Form */}
      <form
        onSubmit={handleSubmit}
        className="flex min-h-0 flex-1 flex-col"
      >
        <div className="flex-1 space-y-6 overflow-y-auto bg-slate-50/60 px-5 py-6 sm:px-8">

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 p-3.5 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          {/* SECTION 1: ORGANIZATION */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Building2 className="h-4 w-4" />
              </div>

              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Organization Assignment
                </h3>
                <p className="text-xs text-slate-400">
                  Select the company for this designation
                </p>
              </div>
            </div>

            <label className="mb-2 block text-xs font-semibold text-slate-700">
              Company <span className="text-red-500">*</span>
            </label>

            <select
              required
              value={form.companyId}
              onChange={(event) =>
                setForm({
                  ...form,
                  companyId: event.target.value,
                })
              }
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
            >
              <option value="">Select company</option>

              {activeCompanies.map((company) => (
                <option key={company.id} value={company.id}>
                  {company.name}
                </option>
              ))}
            </select>

            {activeCompanies.length === 0 && (
              <p className="mt-2 text-xs text-red-600">
                No active companies available. Add or activate a company first.
              </p>
            )}
          </section>

          {/* SECTION 2: DESIGNATION DETAILS */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                <BriefcaseBusiness className="h-4 w-4" />
              </div>

              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Designation Details
                </h3>
                <p className="text-xs text-slate-400">
                  Set the job title and organizational information
                </p>
              </div>
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-700">
                Designation Name <span className="text-red-500">*</span>
              </label>

              <input
                required
                minLength={2}
                maxLength={150}
                value={form.name}
                onChange={(event) =>
                  setForm({
                    ...form,
                    name: event.target.value,
                  })
                }
                placeholder="e.g. Software Engineer"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-800 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
              />
            </div>

            {/* Live preview */}
            <div className="mt-4 flex items-center gap-3 rounded-xl border border-indigo-100 bg-gradient-to-r from-indigo-50 to-violet-50 p-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm">
                <BriefcaseBusiness className="h-5 w-5" />
              </div>

              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">
                  Designation Preview
                </p>
                <p className="mt-1 truncate text-sm font-bold text-indigo-950">
                  {form.name.trim() || "Your designation name"}
                </p>
              </div>
            </div>

            <div className="mt-5">
              <label className="mb-2 block text-xs font-semibold text-slate-700">
                Description
              </label>

              <textarea
                rows={4}
                maxLength={500}
                value={form.description}
                onChange={(event) =>
                  setForm({
                    ...form,
                    description: event.target.value,
                  })
                }
                placeholder="Describe the responsibilities or purpose of this designation..."
                className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
              />

              <p className="mt-1 text-right text-[10px] text-slate-400">
                {form.description.length}/500 characters
              </p>
            </div>
          </section>

          {/* SECTION 3: LEVEL & STATUS */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
                <CheckCircle2 className="h-4 w-4" />
              </div>

              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Job Level & Status
                </h3>
                <p className="text-xs text-slate-400">
                  Define the organizational level and availability
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-700">
                  Organizational Level
                </label>

                <input
                  type="number"
                  step="1"
                  value={form.level}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      level: event.target.value,
                    })
                  }
                  placeholder="e.g. 2"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                />

                <p className="mt-2 text-[10px] text-slate-400">
                  Example: L2, L3 or L4. Enter the number only.
                </p>
              </div>

              {editingId && (
                <div>
                  <label className="mb-2 block text-xs font-semibold text-slate-700">
                    Designation Status
                  </label>

                  <select
                    value={form.status}
                    onChange={(event) =>
                      setForm({
                        ...form,
                        status: event.target.value,
                      })
                    }
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </select>
                </div>
              )}

              {!editingId && (
                <div className="flex items-center gap-3 rounded-xl border border-emerald-100 bg-emerald-50/70 p-4">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                  <div>
                    <p className="text-xs font-bold text-emerald-800">
                      Default Status
                    </p>
                    <p className="mt-1 text-xs text-emerald-700">
                      New designations will be created as Active.
                    </p>
                  </div>
                </div>
              )}
            </div>

            {form.level !== "" && Number.isFinite(Number(form.level)) && (
              <div className="mt-4 flex items-center justify-between rounded-xl border border-purple-100 bg-purple-50 px-4 py-3">
                <span className="text-xs font-semibold text-purple-700">
                  Selected Job Level
                </span>
                <span className="rounded-lg bg-white px-3 py-1.5 text-sm font-bold text-purple-700 shadow-sm">
                  L{form.level}
                </span>
              </div>
            )}
          </section>
        </div>

        {/* Premium Footer */}
        <div className="flex shrink-0 flex-col-reverse gap-3 border-t border-slate-100 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p className="hidden text-xs text-slate-400 sm:block">
            <span className="font-semibold text-slate-600">*</span> Required fields
          </p>

          <div className="flex gap-3">
            <button
              type="button"
              onClick={closeModal}
              disabled={saving}
              className="flex-1 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50 sm:flex-none"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving || activeCompanies.length === 0}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-0.5 hover:from-indigo-700 hover:to-violet-700 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 sm:flex-none"
            >
              {saving ? (
                <>
                  <LoaderCircle className="h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" />
                  {editingId ? "Save Changes" : "Create Designation"}
                </>
              )}
            </button>
          </div>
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

export default Designations;
