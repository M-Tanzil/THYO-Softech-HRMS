
import { useMemo, useState } from "react";
import {
  Building2,
  Users,
  BriefcaseBusiness,
  Plus,
  Search,
  MoreHorizontal,
  CheckCircle2,
  XCircle,
  Pencil,
  Eye,
  Power,
  X,
} from "lucide-react";

const initialDepartments = [
  {
    id: "DEP001",
    name: "Engineering",
    code: "ENG",
    company: "THYO Softtech",
    branch: "Bhubaneswar Head Office",
    employees: 42,
    status: "Active",
  },
  {
    id: "DEP002",
    name: "Human Resources",
    code: "HR",
    company: "THYO Softtech",
    branch: "Bhubaneswar Head Office",
    employees: 12,
    status: "Active",
  },
  {
    id: "DEP003",
    name: "Finance",
    code: "FIN",
    company: "THYO Softtech",
    branch: "Bangalore Branch",
    employees: 18,
    status: "Active",
  },
  {
    id: "DEP004",
    name: "Design",
    code: "DES",
    company: "THYO Softtech",
    branch: "Bhubaneswar Head Office",
    employees: 16,
    status: "Active",
  },
  {
    id: "DEP005",
    name: "Sales & Marketing",
    code: "SM",
    company: "THYO Softtech",
    branch: "Hyderabad Branch",
    employees: 27,
    status: "Active",
  },
  {
    id: "DEP006",
    name: "Administration",
    code: "ADM",
    company: "THYO Softtech",
    branch: "Bhubaneswar Head Office",
    employees: 13,
    status: "Active",
  },
];

const emptyForm = {
  name: "",
  code: "",
  company: "THYO Softtech",
  branch: "",
  description: "",
  status: "Active",
};

function Departments() {
  const [departments, setDepartments] = useState(initialDepartments);

  const [search, setSearch] = useState("");
  const [companyFilter, setCompanyFilter] = useState("All");
  const [branchFilter, setBranchFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState("add");
  const [selectedDepartment, setSelectedDepartment] = useState(null);

  const [form, setForm] = useState(emptyForm);

  const branches = [
    ...new Set(departments.map((department) => department.branch)),
  ];

  const filteredDepartments = useMemo(() => {
    return departments.filter((department) => {
      const searchValue = search.trim().toLowerCase();

      const matchesSearch =
        !searchValue ||
        department.name.toLowerCase().includes(searchValue) ||
        department.code.toLowerCase().includes(searchValue) ||
        department.branch.toLowerCase().includes(searchValue);

      const matchesCompany =
        companyFilter === "All" ||
        department.company === companyFilter;

      const matchesBranch =
        branchFilter === "All" ||
        department.branch === branchFilter;

      const matchesStatus =
        statusFilter === "All" ||
        department.status === statusFilter;

      return (
        matchesSearch &&
        matchesCompany &&
        matchesBranch &&
        matchesStatus
      );
    });
  }, [
    departments,
    search,
    companyFilter,
    branchFilter,
    statusFilter,
  ]);

  const totalDepartments = departments.length;

  const activeDepartments = departments.filter(
    (department) => department.status === "Active"
  ).length;

  const assignedEmployees = departments.reduce(
    (total, department) => total + department.employees,
    0
  );

  function openAddModal() {
    setModalMode("add");
    setSelectedDepartment(null);
    setForm(emptyForm);
    setShowModal(true);
  }

  function openEditModal(department) {
  setModalMode("edit");
  setSelectedDepartment(department);

  setForm({
    name: department.name,
    code: department.code,
    company: department.company,
    branch: department.branch,
    description: department.description || "",
    status: department.status,
  });

  setShowModal(true);
}

  function openViewModal(department) {
    setModalMode("view");
    setSelectedDepartment(department);
    setShowModal(true);
  }

  function closeModal() {
    setShowModal(false);
    setSelectedDepartment(null);
    setForm(emptyForm);
  }

  function handleFormChange(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

function handleSubmit(event) {
  event.preventDefault();

  if (
    !form.name.trim() ||
    !form.code.trim() ||
    !form.branch ||
    !form.company
  ) {
    return;
  }

  if (modalMode === "edit" && selectedDepartment) {
    setDepartments((current) =>
      current.map((department) =>
        department.id === selectedDepartment.id
          ? {
              ...department,
              name: form.name.trim(),
              code: form.code.trim().toUpperCase(),
              company: form.company,
              branch: form.branch,
              description: form.description.trim(),
              status: form.status,
            }
          : department
      )
    );
  } else {
    const nextNumber = departments.length + 1;

    const newDepartment = {
      id: `DEP${String(nextNumber).padStart(3, "0")}`,
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      company: form.company,
      branch: form.branch,
      description: form.description.trim(),
      employees: 0,
      status: "Active",
    };

    setDepartments((current) => [
      ...current,
      newDepartment,
    ]);
  }

  closeModal();
}

  function toggleStatus(departmentId) {
    setDepartments((current) =>
      current.map((department) =>
        department.id === departmentId
          ? {
              ...department,
              status:
                department.status === "Active"
                  ? "Inactive"
                  : "Active",
            }
          : department
      )
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
            Organization
          </p>

          <h1 className="mt-1 text-3xl font-bold text-gray-950">
            Departments
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Organize employees into departments across your branches.
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Add Department
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50">
            <Building2 className="h-5 w-5 text-indigo-600" />
          </div>

          <p className="mt-4 text-sm text-gray-500">
            Total Departments
          </p>

          <p className="mt-1 text-2xl font-bold text-gray-950">
            {totalDepartments}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          </div>

          <p className="mt-4 text-sm text-gray-500">
            Active Departments
          </p>

          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {activeDepartments}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-50">
            <Users className="h-5 w-5 text-purple-600" />
          </div>

          <p className="mt-4 text-sm text-gray-500">
            Employees Assigned
          </p>

          <p className="mt-1 text-2xl font-bold text-purple-700">
            {assignedEmployees}
          </p>
        </div>
      </div>

      {/* Directory */}
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="border-b border-gray-100 p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                Department Directory
              </h2>

              <p className="mt-1 text-sm text-gray-500">
                View and manage your organization's departments.
              </p>
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

              <input
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search departments..."
                className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

          {/* Filters */}
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <select
              value={companyFilter}
              onChange={(event) => setCompanyFilter(event.target.value)}
              className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            >
              <option value="All">All Companies</option>
              <option value="THYO Softtech">THYO Softtech</option>
            </select>

            <select
              value={branchFilter}
              onChange={(event) => setBranchFilter(event.target.value)}
              className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            >
              <option value="All">All Branches</option>

              {branches.map((branch) => (
                <option key={branch} value={branch}>
                  {branch}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className="rounded-xl border border-gray-200 bg-white px-3 py-2.5 text-sm text-gray-700 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
            >
              <option value="All">All Status</option>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px]">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/70 text-left">
                <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Department
                </th>

                <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Code
                </th>

                <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Company
                </th>

                <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Branch
                </th>

                <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Employees
                </th>

                <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Status
                </th>

                <th className="px-6 py-4 text-right text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Action
                </th>
              </tr>
            </thead>

            <tbody>
              {filteredDepartments.length > 0 ? (
                filteredDepartments.map((department) => (
                  <tr
                    key={department.id}
                    className="border-b border-gray-100 last:border-0 hover:bg-gray-50"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50">
                          <Building2 className="h-5 w-5 text-indigo-600" />
                        </div>

                        <div>
                          <p className="text-sm font-semibold text-gray-900">
                            {department.name}
                          </p>

                          <p className="text-xs text-gray-400">
                            {department.id}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <span className="rounded-lg bg-gray-100 px-2.5 py-1 text-xs font-bold text-gray-700">
                        {department.code}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-sm text-gray-600">
                      {department.company}
                    </td>

                    <td className="px-6 py-4 text-sm text-gray-600">
                      {department.branch}
                    </td>

                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <Users className="h-4 w-4 text-gray-400" />

                        <span className="text-sm font-semibold text-gray-700">
                          {department.employees}
                        </span>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      {department.status === "Active" ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
                          <XCircle className="h-3.5 w-3.5" />
                          Inactive
                        </span>
                      )}
                    </td>

                    <td className="px-6 py-4 text-right">
                      <div className="relative inline-block">
                        <details className="group">
                          <summary className="list-none cursor-pointer rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
                            <MoreHorizontal className="h-5 w-5" />
                          </summary>

                          <div className="absolute right-0 z-20 mt-2 w-44 rounded-xl border border-gray-200 bg-white p-1.5 text-left shadow-lg">
                            <button
                              onClick={() => openViewModal(department)}
                              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                            >
                              <Eye className="h-4 w-4" />
                              View
                            </button>

                            <button
                              onClick={() => openEditModal(department)}
                              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                            >
                              <Pencil className="h-4 w-4" />
                              Edit
                            </button>

                            <button
                              onClick={() => toggleStatus(department.id)}
                              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-gray-700 hover:bg-gray-50"
                            >
                              <Power className="h-4 w-4" />
                              {department.status === "Active"
                                ? "Deactivate"
                                : "Activate"}
                            </button>
                          </div>
                        </details>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan="7"
                    className="px-6 py-12 text-center text-sm text-gray-500"
                  >
                    No departments found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit / View Modal */}

{showModal && (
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
              <Building2 className="h-7 w-7" />
            </div>

            <div>
              <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-600">
                Organization Management
              </p>

              <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                {modalMode === "add"
                  ? "Create Department"
                  : modalMode === "edit"
                    ? "Edit Department"
                    : "Department Details"}
              </h2>

              <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                Manage department information and branch assignment.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={closeModal}
            className="rounded-xl border border-slate-200 bg-white p-2.5 text-slate-500 shadow-sm transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* View Mode */}
      {modalMode === "view" && selectedDepartment ? (
        <div className="flex-1 space-y-5 overflow-y-auto bg-slate-50/60 p-5 sm:p-8">

          <div className="rounded-2xl border border-indigo-100 bg-gradient-to-r from-indigo-50 to-violet-50 p-5">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-indigo-600 shadow-sm">
                <Building2 className="h-7 w-7" />
              </div>

              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-500">
                  Department
                </p>
                <h3 className="mt-1 truncate text-xl font-bold text-indigo-950">
                  {selectedDepartment.name}
                </h3>
                <p className="mt-1 text-xs text-indigo-600">
                  {selectedDepartment.code}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              ["Department ID", selectedDepartment.id],
              ["Department Code", selectedDepartment.code],
              ["Company", selectedDepartment.company],
              ["Branch", selectedDepartment.branch],
              ["Employees", selectedDepartment.employees],
              ["Status", selectedDepartment.status],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-xl border border-slate-200 bg-white p-4"
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {label}
                </p>
                <p className="mt-2 break-words text-sm font-semibold text-slate-800">
                  {value ?? "—"}
                </p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-bold text-slate-500">
              Description
            </p>
            <p className="mt-2 text-sm text-slate-700">
              {selectedDepartment.description || "No description provided."}
            </p>
          </div>

          <div className="flex justify-end border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={closeModal}
              className="rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-0.5"
            >
              Close
            </button>
          </div>
        </div>
      ) : (

        /* Add / Edit Form */
        <form
          onSubmit={handleSubmit}
          className="flex min-h-0 flex-1 flex-col"
        >
          <div className="flex-1 space-y-6 overflow-y-auto bg-slate-50/60 px-5 py-6 sm:px-8">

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
                    Select company and branch
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="mb-2 block text-xs font-semibold text-slate-700">
                    Company *
                  </label>

                  <select
                    name="company"
                    value={form.company}
                    onChange={handleFormChange}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                  >
                    <option value="THYO Softtech">
                      THYO Softtech
                    </option>
                  </select>
                </div>

                <div>
                  <label className="mb-2 block text-xs font-semibold text-slate-700">
                    Branch *
                  </label>

                  <select
                    name="branch"
                    value={form.branch}
                    onChange={handleFormChange}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                  >
                    <option value="">Select branch</option>

                    {branches.map((branch) => (
                      <option key={branch} value={branch}>
                        {branch}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {/* SECTION 2: DEPARTMENT DETAILS */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                  <BriefcaseBusiness className="h-4 w-4" />
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Department Details
                  </h3>
                  <p className="text-xs text-slate-400">
                    Enter department name and identification code
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-xs font-semibold text-slate-700">
                    Department Name *
                  </label>

                  <input
                    name="name"
                    value={form.name}
                    onChange={handleFormChange}
                    required
                    minLength={2}
                    maxLength={150}
                    placeholder="e.g. Engineering"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-800 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-xs font-semibold text-slate-700">
                    Department Code *
                  </label>

                  <input
                    name="code"
                    value={form.code}
                    onChange={handleFormChange}
                    required
                    maxLength={30}
                    placeholder="e.g. ENG"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold uppercase text-slate-800 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                  />
                </div>
              </div>

              {/* Live Preview */}
              <div className="mt-5 rounded-xl border border-indigo-100 bg-gradient-to-r from-indigo-50 to-violet-50 p-4">
                <p className="mb-3 text-[10px] font-bold uppercase tracking-wider text-indigo-500">
                  Department Preview
                </p>

                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm">
                    <Building2 className="h-5 w-5" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-indigo-950">
                      {form.name.trim() || "Department name"}
                    </p>
                    <p className="mt-1 text-xs text-indigo-600">
                      {form.code.trim().toUpperCase() || "DEPT CODE"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">
                    Description
                  </label>
                  <span className="text-[10px] text-slate-400">
                    {form.description.length}/500
                  </span>
                </div>

                <textarea
                  value={form.description}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      description: event.target.value,
                    })
                  }
                  maxLength={500}
                  rows={4}
                  placeholder="Describe this department and its responsibilities..."
                  className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                />
              </div>
            </section>

            {/* SECTION 3: STATUS */}
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
              <div className="mb-5 flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-4 w-4" />
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Department Status
                  </h3>
                  <p className="text-xs text-slate-400">
                    Manage department availability
                  </p>
                </div>
              </div>

              {modalMode === "edit" ? (
                <select
                  name="status"
                  value={form.status}
                  onChange={handleFormChange}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                >
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              ) : (
                <div className="flex items-center gap-3 rounded-xl border border-emerald-100 bg-emerald-50/70 p-4">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                  <div>
                    <p className="text-xs font-bold text-emerald-800">
                      Default Status: Active
                    </p>
                    <p className="mt-1 text-xs text-emerald-700">
                      New departments will be created as active.
                    </p>
                  </div>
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
                className="flex-1 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-50 sm:flex-none"
              >
                Cancel
              </button>

              <button
                type="submit"
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-0.5 hover:from-indigo-700 hover:to-violet-700 sm:flex-none"
              >
                <CheckCircle2 className="h-4 w-4" />
                {modalMode === "edit" ? "Save Changes" : "Create Department"}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  </div>
)}

    </div>
  );
}

export default Departments;
