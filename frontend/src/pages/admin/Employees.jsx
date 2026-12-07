
import { useEffect, useState } from "react";
import api from "../../services/api/axios";
import {
  Search,
  Plus,
  MoreHorizontal,
  Users,
  UserCheck,
  UserX,
  Clock3,
  X,
  Building2,
  CalendarDays,
  Mail,
  Phone,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

const emptyForm = {
  id: "",
  name: "",
  email: "",
  phone: "",
  companyId: "",
  branchId: "",
  departmentId: "",
  designationId: "",
  roleId: "",
  managerId: "",
  shiftId: "",
  department: "",
  designation: "",
  joiningDate: "",
  status: "Active",
};

function Employees() {
  const [employees, setEmployees] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingEmployeeId, setEditingEmployeeId] = useState(null);
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [formData, setFormData] = useState(emptyForm);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const [companies, setCompanies] = useState([]);
  const [branches, setBranches] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [designations, setDesignations] = useState([]);
  const [roles, setRoles] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  useEffect(() => {
    const loadPageData = async () => {
      try {
        setIsLoading(true);

        const [
          employeesRes,
          companiesRes,
          branchesRes,
          departmentsRes,
          designationsRes,
          rolesRes,
        ] = await Promise.all([
          api.get("/employees"),
          api.get("/companies"),
          api.get("/branches"),
          api.get("/departments"),
          api.get("/designations"),
          api.get("/roles"),
        ]);

        const employeeData = employeesRes.data.data || [];

        setEmployees(
          employeeData.map((employee) => ({
            id: employee.employeeCode,
            name: [employee.firstName, employee.lastName]
              .filter(Boolean)
              .join(" "),
            email: employee.email,
            phone: employee.phone || "",
            department: employee.department?.name || "",
            designation: employee.designation?.name || "",
            joiningDate: employee.dateOfJoining
              ? employee.dateOfJoining.slice(0, 10)
              : "",
            status: employee.user?.isActive ? "Active" : "Inactive",
            userId: employee.user?.id,
            employeeId: employee.id,
          }))
        );

        setCompanies(companiesRes.data.data || []);
        setBranches(branchesRes.data.data || []);
        setDepartments(departmentsRes.data.data || []);
        setDesignations(designationsRes.data.data || []);
        setRoles(rolesRes.data.data || []);
      } catch (err) {
        console.error("Failed to load employee page:", err);
        setError(
          err.response?.data?.message ||
          "Unable to load employee data. Please refresh the page."
        );
      } finally {
        setIsLoading(false);
      }
    };

    loadPageData();
  }, []);

  const activeCount = employees.filter(
    (employee) => employee.status === "Active"
  ).length;

  const leaveCount = employees.filter(
    (employee) => employee.status === "On Leave"
  ).length;

  const inactiveCount = employees.filter(
    (employee) => employee.status === "Inactive"
  ).length;

  const filteredEmployees = employees.filter((employee) => {
    const search = searchTerm.trim().toLowerCase();

    if (!search) return true;

    const searchableText = [
      employee.name,
      employee.id,
      employee.email,
      employee.phone,
      employee.department,
      employee.designation,
      employee.status,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return searchableText.includes(search);
  });

  const handleInputChange = (event) => {
    const { name, value } = event.target;

    setFormData((previous) => ({
      ...previous,
      [name]: value,
    }));

    setError("");
  };

  const openModal = () => {
    setEditingEmployeeId(null);
    setFormData(emptyForm);
    setError("");
    setSuccessMessage("");
    setIsModalOpen(true);
  };
  const handleEdit = (employee) => {
    setEditingEmployeeId(employee.id);
    setFormData({ ...employee });
    setError("");
    setSuccessMessage("");
    setIsModalOpen(true);
  };

  const handleView = (employee) => {
    setSelectedEmployee(employee);
  };

  const handleDelete = (employee) => {
    const confirmDelete = window.confirm(
      `Are you sure you want to delete ${employee.name}?`
    );

    if (!confirmDelete) return;

    setEmployees((previous) =>
      previous.filter((item) => item.id !== employee.id)
    );

    setSuccessMessage(`${employee.name} was deleted successfully.`);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setError("");
  };
  const handleSubmit = async (event) => {
    event.preventDefault();

    if (editingEmployeeId) {
      setError("Editing existing employees is not connected yet.");
      return;
    }

    const employeeId = formData.id.trim().toLowerCase();
    const employeeEmail = formData.email.trim().toLowerCase();

    if (employees.some((employee) => employee.id.toLowerCase() === employeeId)) {
      setError("This Employee ID already exists.");
      return;
    }

    if (employees.some((employee) => employee.email.toLowerCase() === employeeEmail)) {
      setError("This email address is already registered.");
      return;
    }

    const nameParts = formData.name.trim().split(/\s+/);
    const firstName = nameParts.shift();
    const lastName = nameParts.join(" ");

    if (!firstName || firstName.length < 2) {
      setError("Please enter a valid employee name.");
      return;
    }

    const payload = {
      firstName,
      lastName: lastName || null,
      employeeCode: formData.id.trim(),
      email: formData.email.trim(),
      phone: formData.phone.trim() || null,
      companyId: formData.companyId,
      branchId: formData.branchId,
      departmentId: formData.departmentId,
      designationId: formData.designationId,
      roleId: formData.roleId,
      managerId: null,
      shiftId: null,
      dateOfJoining: formData.joiningDate || null,
    };

    try {
      setIsSaving(true);
      setError("");

      const response = await api.post("/employees", payload);
      const createdEmployee = response.data.data;

      setEmployees((previous) => [
        ...previous,
        {
          id: createdEmployee.employeeCode,
          name: [createdEmployee.firstName, createdEmployee.lastName].filter(Boolean).join(" "),
          email: createdEmployee.email,
          phone: createdEmployee.phone || "",
          department: createdEmployee.department?.name || "",
          designation: createdEmployee.designation?.name || "",
          joiningDate: createdEmployee.dateOfJoining
            ? createdEmployee.dateOfJoining.slice(0, 10)
            : "",
          status: createdEmployee.user?.isActive ? "Active" : "Inactive",
          userId: createdEmployee.user?.id,
          employeeId: createdEmployee.id,
        },
      ]);

      setSuccessMessage(response.data.message);

      if (!response.data.invitationSent) {
        setSuccessMessage(
          `${response.data.message} Please resend the invitation.`
        );
      }

      setSearchTerm("");
      setIsModalOpen(false);
      setFormData(emptyForm);
      setEditingEmployeeId(null);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to create employee. Please check the details and try again."
      );
    } finally {
      setIsSaving(false);
    }
  };
  const getStatusStyle = (status) => {
    if (status === "Active") {
      return "bg-emerald-50 text-emerald-700";
    }

    if (status === "On Leave") {
      return "bg-amber-50 text-amber-700";
    }

    return "bg-red-50 text-red-700";
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
            Management
          </p>

          <h1 className="mt-1 text-3xl font-bold text-gray-950">
            Employees
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Manage your organization's employees and workforce information.
          </p>
        </div>

        <button
          type="button"
          onClick={openModal}
          className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          Add Employee
        </button>
      </div>

      {/* Success Message */}
      {successMessage && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          {successMessage}

          <button
            type="button"
            onClick={() => setSuccessMessage("")}
            className="rounded-lg p-1 hover:bg-emerald-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50">
            <Users className="h-5 w-5 text-indigo-600" />
          </div>
          <p className="mt-4 text-sm text-gray-500">Total Employees</p>
          <p className="mt-1 text-2xl font-bold text-gray-950">
            {employees.length}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50">
            <UserCheck className="h-5 w-5 text-emerald-600" />
          </div>
          <p className="mt-4 text-sm text-gray-500">Active</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {activeCount}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50">
            <Clock3 className="h-5 w-5 text-amber-600" />
          </div>
          <p className="mt-4 text-sm text-gray-500">On Leave</p>
          <p className="mt-1 text-2xl font-bold text-amber-700">
            {leaveCount}
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-50">
            <UserX className="h-5 w-5 text-red-600" />
          </div>
          <p className="mt-4 text-sm text-gray-500">Inactive</p>
          <p className="mt-1 text-2xl font-bold text-red-600">
            {inactiveCount}
          </p>
        </div>
      </div>

      {/* Employee Table */}
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-gray-100 p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              Employee Directory
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              View and manage employee records.
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="search"
              value={searchTerm}
              onChange={(event) => {
                console.log("Search typed:", event.target.value);
                setSearchTerm(event.target.value);
              }}
              placeholder="Search by name, ID, email, department..."
              className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-10 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/70 text-left">
                <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Employee
                </th>
                <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Employee ID
                </th>
                <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Department
                </th>
                <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Designation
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
              {filteredEmployees.length > 0 ? (
                filteredEmployees.map((employee) => (
                  <tr
                    key={employee.id}
                    className="border-b border-gray-100 last:border-0 hover:bg-gray-50"
                  >
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => handleView(employee)}
                          title="View Employee"
                          className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50"
                        >
                          <Users className="h-5 w-5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleEdit(employee)}
                          title="Edit Employee"
                          className="rounded-lg p-2 text-indigo-600 hover:bg-indigo-50"
                        >
                          <MoreHorizontal className="h-5 w-5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(employee)}
                          title="Delete Employee"
                          className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                        >
                          <X className="h-5 w-5" />
                        </button>
                      </div>
                    </td>

                    <td className="px-6 py-4 text-sm font-medium text-gray-700">
                      {employee.id}
                    </td>

                    <td className="px-6 py-4 text-sm text-gray-600">
                      {employee.department}
                    </td>

                    <td className="px-6 py-4 text-sm text-gray-600">
                      {employee.designation}
                    </td>

                    <td className="px-6 py-4">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-semibold ${getStatusStyle(
                          employee.status
                        )}`}
                      >
                        {employee.status}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-right">
                      <button
                        type="button"
                        title="More actions"
                        className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                      >
                        <MoreHorizontal className="h-5 w-5" />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan="6"
                    className="px-6 py-12 text-center text-sm text-gray-500"
                  >
                    {isLoading
                      ? "Loading employees..."
                      : searchTerm.trim()
                        ? "No employees match your search."
                        : "No employees found. Click Add Employee to invite your first employee."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Employee Modal */}

{isModalOpen && (
  <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-md sm:p-6">
    <div className="relative flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-[26px] border border-white/70 bg-white shadow-[0_30px_100px_-20px_rgba(15,23,42,0.45)]">

      <div className="h-1.5 shrink-0 bg-gradient-to-r from-indigo-600 via-violet-500 to-purple-500" />

      {/* Header */}
      <div className="relative shrink-0 overflow-hidden border-b border-slate-100 bg-gradient-to-br from-slate-50 via-white to-indigo-50/70 px-6 py-6 sm:px-8">
        <div className="pointer-events-none absolute -right-12 -top-20 h-52 w-52 rounded-full bg-indigo-100/60 blur-3xl" />

        <div className="relative flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-200">
              <Users className="h-7 w-7" />
            </div>

            <div>
              <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-600">
                Workforce Management
              </p>

              <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                {editingEmployeeId ? "Edit Employee" : "Add New Employee"}
              </h2>

              <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                Manage employee information and employment details.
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

      {/* Employee Form */}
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

          {/* SECTION 1: PERSONAL INFORMATION */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Users className="h-4 w-4" />
              </div>

              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Personal Information
                </h3>
                <p className="text-xs text-slate-400">
                  Enter employee identity and contact details
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-700">
                  Employee Name *
                </label>

                <input
                  name="name"
                  value={formData.name}
                  onChange={handleInputChange}
                  required
                  placeholder="Enter full name"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-800 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-700">
                  Employee ID *
                </label>

                <input
                  name="id"
                  value={formData.id}
                  onChange={handleInputChange}
                  required
                  placeholder="e.g. EMP005"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-800 outline-none transition placeholder:font-normal placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-700">
                  Email Address *
                </label>

                <div className="relative">
                  <Mail className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    required
                    placeholder="employee@thyosoft.com"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                  />
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-700">
                  Phone Number
                </label>

                <div className="relative">
                  <Phone className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    placeholder="Enter phone number"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                  />
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 2: ORGANIZATION */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                <Building2 className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Organization & Job Details
                </h3>
                <p className="text-xs text-slate-400">
                  Assign company, branch, department, designation and access role
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-700">Company *</label>
                <select
                  name="companyId"
                  value={formData.companyId}
                  onChange={(event) => {
                    setFormData((previous) => ({
                      ...previous,
                      companyId: event.target.value,
                      branchId: "",
                      departmentId: "",
                      designationId: "",
                      department: "",
                      designation: "",
                    }));
                    setError("");
                  }}
                  required
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                >
                  <option value="">Select company</option>
                  {companies.map((company) => (
                    <option key={company.id} value={company.id}>{company.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-700">Branch *</label>
                <select
                  name="branchId"
                  value={formData.branchId}
                  onChange={(event) => {
                    setFormData((previous) => ({
                      ...previous,
                      branchId: event.target.value,
                      departmentId: "",
                      department: "",
                    }));
                    setError("");
                  }}
                  required
                  disabled={!formData.companyId}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <option value="">Select branch</option>
                  {branches
                    .filter((branch) => branch.companyId === formData.companyId)
                    .map((branch) => (
                      <option key={branch.id} value={branch.id}>{branch.name}</option>
                    ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-700">Department *</label>
                <select
                  name="departmentId"
                  value={formData.departmentId}
                  onChange={(event) => {
                    const selected = departments.find((item) => item.id === event.target.value);
                    setFormData((previous) => ({
                      ...previous,
                      departmentId: event.target.value,
                      department: selected?.name || "",
                    }));
                    setError("");
                  }}
                  required
                  disabled={!formData.branchId}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <option value="">Select department</option>
                  {departments
                    .filter((item) => item.companyId === formData.companyId && item.branchId === formData.branchId)
                    .map((item) => (
                      <option key={item.id} value={item.id}>{item.name}</option>
                    ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-700">Designation *</label>
                <select
                  name="designationId"
                  value={formData.designationId}
                  onChange={(event) => {
                    const selected = designations.find((item) => item.id === event.target.value);
                    setFormData((previous) => ({
                      ...previous,
                      designationId: event.target.value,
                      designation: selected?.name || "",
                    }));
                    setError("");
                  }}
                  required
                  disabled={!formData.companyId}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <option value="">Select designation</option>
                  {designations
                    .filter((item) => item.companyId === formData.companyId)
                    .map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name} (Level {item.level})
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-700">System Role *</label>
                <select
                  name="roleId"
                  value={formData.roleId}
                  onChange={handleInputChange}
                  required
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                >
                  <option value="">Select role</option>
                  {roles
                    .filter((role) => ["EMPLOYEE", "MANAGER"].includes(role.name))
                    .map((role) => (
                      <option key={role.id} value={role.id}>{role.name}</option>
                    ))}
                </select>
              </div>
            </div>

            {/* Live Preview */}
            <div className="mt-5 rounded-xl border border-indigo-100 bg-gradient-to-r from-indigo-50 to-violet-50 p-4">
              <p className="mb-3 text-[10px] font-bold uppercase tracking-wider text-indigo-500">
                Employee Profile Preview
              </p>
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white text-sm font-bold text-indigo-700 shadow-sm">
                  {formData.name.trim()
                    ? formData.name.trim().split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()
                    : "EM"}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-indigo-950">
                    {formData.name.trim() || "Employee Name"}
                  </p>
                  <p className="mt-1 truncate text-xs text-indigo-700">
                    {formData.designation || "Employee Designation"}
                  </p>
                  <p className="mt-1 text-xs text-indigo-500">
                    {formData.department || "Department"}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 3: EMPLOYMENT DETAILS */}
          <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <CalendarDays className="h-4 w-4" />
              </div>

              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Employment Details
                </h3>
                <p className="text-xs text-slate-400">
                  Configure joining date and employment status
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-700">
                  Joining Date
                </label>

                <input
                  type="date"
                  name="joiningDate"
                  value={formData.joiningDate}
                  onChange={handleInputChange}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-slate-700">
                  Employment Status
                </label>

                <select
                  name="status"
                  value={formData.status}
                  onChange={handleInputChange}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700 outline-none transition focus:border-indigo-400 focus:bg-white focus:ring-4 focus:ring-indigo-50"
                >
                  <option value="Active">Active</option>
                  <option value="On Leave">On Leave</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between rounded-xl border border-emerald-100 bg-emerald-50/70 px-4 py-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">
                  Current Status
                </p>
                <p className="mt-1 text-sm font-bold text-emerald-950">
                  {formData.status}
                </p>
              </div>

              <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            </div>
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
              disabled={isSaving}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-indigo-200 transition hover:-translate-y-0.5 hover:from-indigo-700 hover:to-violet-700 disabled:cursor-not-allowed disabled:opacity-60 sm:flex-none"
            >
              <CheckCircle2 className="h-4 w-4" />
              {isSaving
                ? "Sending Invitation..."
                : editingEmployeeId
                  ? "Save Changes"
                  : "Create Employee"}
            </button>
          </div>
        </div>
      </form>
    </div>
  </div>
)}

            {/* Employee Details Modal */}
      {selectedEmployee && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-gray-950/50 p-4">
          <div className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-5">
              <div>
                <h2 className="text-xl font-bold text-gray-950">
                  Employee Details
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  Complete employee information
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedEmployee(null)}
                className="rounded-lg p-2 text-gray-400 hover:bg-gray-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-5 p-6">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-indigo-100 text-xl font-bold text-indigo-700">
                  {selectedEmployee.name
                    .split(" ")
                    .map((name) => name[0])
                    .join("")
                    .slice(0, 2)}
                </div>

                <div>
                  <h3 className="text-lg font-bold text-gray-900">
                    {selectedEmployee.name}
                  </h3>
                  <p className="text-sm text-gray-500">
                    {selectedEmployee.designation}
                  </p>
                  <span
                    className={`mt-2 inline-block rounded-full px-3 py-1 text-xs font-semibold ${getStatusStyle(
                      selectedEmployee.status
                    )}`}
                  >
                    {selectedEmployee.status}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {[
                  ["Employee ID", selectedEmployee.id],
                  ["Email", selectedEmployee.email],
                  ["Phone", selectedEmployee.phone || "Not provided"],
                  ["Department", selectedEmployee.department],
                  ["Designation", selectedEmployee.designation],
                  ["Joining Date", selectedEmployee.joiningDate || "Not provided"],
                ].map(([label, value]) => (
                  <div
                    key={label}
                    className="rounded-xl border border-gray-100 bg-gray-50 p-4"
                  >
                    <p className="text-xs font-medium text-gray-500">
                      {label}
                    </p>
                    <p className="mt-1 break-words text-sm font-semibold text-gray-900">
                      {value}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end border-t border-gray-100 px-6 py-4">
              <button
                type="button"
                onClick={() => setSelectedEmployee(null)}
                className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Employees;
