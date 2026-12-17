import { useState } from "react";

import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
} from "lucide-react";

import {
  useCreatePayroll,
  useCreatePayrollAddition,
  useCreatePayrollDeduction,
  useDraftPayrolls,
  useGeneratePayslip,
  usePayroll,
  usePayslip,
  useProcessPayroll,
  useProcessedPayrolls,
} from "../hooks/usePayroll";

const formatCurrency = (value) => {
  return `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const getMonthName = (month) => {
  return new Date(2000, month - 1, 1).toLocaleString("en-IN", {
    month: "long",
  });
};

const formatDate = (date) => {
  if (!date) return "-";

  return new Date(date).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getEmployeeName = (employee) => {
  if (!employee) return "Unknown Employee";

  const name = [
    employee.firstName,
    employee.lastName,
  ]
    .filter(Boolean)
    .join(" ")
    .trim();

  return name || "Unknown Employee";
};

const getDepartmentName = (employee) => {
  return employee?.department?.name || "No Department";
};

const PayrollPage = () => {
  // =====================================================
  // Selected Payroll
  // =====================================================

  const [payrollId, setPayrollId] = useState("");

  // =====================================================
  // Create Payroll
  // =====================================================

  const [employeeId, setEmployeeId] = useState("");
  const [month, setMonth] = useState(new Date().getMonth() + 1);
  const [year, setYear] = useState(new Date().getFullYear());

  // =====================================================
  // Addition
  // =====================================================

  const [additionName, setAdditionName] = useState("");
  const [additionType, setAdditionType] = useState("");
  const [additionAmount, setAdditionAmount] = useState("");
  const [additionDescription, setAdditionDescription] =
    useState("");

  // =====================================================
  // Deduction
  // =====================================================

  const [deductionName, setDeductionName] = useState("");
  const [deductionType, setDeductionType] = useState("");
  const [deductionAmount, setDeductionAmount] = useState("");
  const [deductionDescription, setDeductionDescription] =
    useState("");

  // =====================================================
  // Queries
  // =====================================================

  const {
    data: draftPayrollsData,
    isLoading: draftsLoading,
    refetch: refetchDrafts,
  } = useDraftPayrolls();

  const {
    data: processedPayrollsData,
    isLoading: processedLoading,
    refetch: refetchProcessed,
  } = useProcessedPayrolls();

  const {
    data: payrollData,
    isLoading: payrollLoading,
    error: payrollError,
  } = usePayroll(payrollId);

  const payroll = payrollData?.data || null;

  const draftPayrolls = draftPayrollsData?.data || [];

  const processedPayrolls =
    processedPayrollsData?.data || [];

  const processedPayrollId =
    payroll?.status === "PROCESSED" ? payrollId : "";

  const {
    data: payslipData,
    isLoading: payslipLoading,
  } = usePayslip(processedPayrollId);

  const payslip = payslipData?.data || null;

  // =====================================================
  // Mutations
  // =====================================================

  const createPayrollMutation = useCreatePayroll();

  const createAdditionMutation =
    useCreatePayrollAddition();

  const createDeductionMutation =
    useCreatePayrollDeduction();

  const processPayrollMutation = useProcessPayroll();

  const generatePayslipMutation = useGeneratePayslip();

  // =====================================================
  // Create Payroll
  // =====================================================

  const handleCreatePayroll = async (event) => {
    event.preventDefault();

    if (!employeeId.trim()) {
      alert("Employee ID is required");
      return;
    }

    try {
      const response = await createPayrollMutation.mutateAsync({
        employeeId: employeeId.trim(),
        month: Number(month),
        year: Number(year),
      });

      const createdPayroll =
        response?.data || response;

      if (createdPayroll?.id) {
        setPayrollId(createdPayroll.id);
      }

      setEmployeeId("");

      await refetchDrafts();
    } catch (error) {
      alert(
        error?.response?.data?.message ||
          error?.message ||
          "Failed to create payroll"
      );
    }
  };

  // =====================================================
  // Open Payroll
  // =====================================================

  const handleOpenPayroll = (id) => {
    setPayrollId(id);

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  // =====================================================
  // Refresh Lists
  // =====================================================

  const handleRefresh = () => {
    refetchDrafts();
    refetchProcessed();
  };

  // =====================================================
  // Addition
  // =====================================================

  const handleAddAddition = async (event) => {
    event.preventDefault();

    if (!payrollId) {
      alert("Open a payroll first");
      return;
    }

    if (!additionName || !additionType || !additionAmount) {
      alert("Please fill all required addition fields");
      return;
    }

    try {
      await createAdditionMutation.mutateAsync({
        payrollId,
        data: {
          employeeId: payroll.employeeId,
          name: additionName,
          type: additionType,
          amount: Number(additionAmount),
          description: additionDescription || undefined,
        },
      });

      setAdditionName("");
      setAdditionType("");
      setAdditionAmount("");
      setAdditionDescription("");
    } catch (error) {
      alert(
        error?.response?.data?.message ||
          error?.message ||
          "Failed to add payroll addition"
      );
    }
  };

  // =====================================================
  // Deduction
  // =====================================================

  const handleAddDeduction = async (event) => {
    event.preventDefault();

    if (!payrollId) {
      alert("Open a payroll first");
      return;
    }

    if (
      !deductionName ||
      !deductionType ||
      !deductionAmount
    ) {
      alert("Please fill all required deduction fields");
      return;
    }

    try {
      await createDeductionMutation.mutateAsync({
        payrollId,
        data: {
          employeeId: payroll.employeeId,
          name: deductionName,
          type: deductionType,
          amount: Number(deductionAmount),
          description: deductionDescription || undefined,
        },
      });

      setDeductionName("");
      setDeductionType("");
      setDeductionAmount("");
      setDeductionDescription("");
    } catch (error) {
      alert(
        error?.response?.data?.message ||
          error?.message ||
          "Failed to add payroll deduction"
      );
    }
  };

  // =====================================================
  // Process Payroll
  // =====================================================

  const handleProcessPayroll = async () => {
    if (!payrollId) {
      alert("Open a payroll first");
      return;
    }

    const confirmed = window.confirm(
      "Are you sure you want to process this payroll? Once processed, it cannot be edited."
    );

    if (!confirmed) return;

    try {
      await processPayrollMutation.mutateAsync(payrollId);

      await refetchDrafts();
      await refetchProcessed();
    } catch (error) {
      alert(
        error?.response?.data?.message ||
          error?.message ||
          "Failed to process payroll"
      );
    }
  };

  // =====================================================
  // Generate Payslip
  // =====================================================

  const handleGeneratePayslip = async () => {
    if (!payrollId) {
      alert("Open a processed payroll first");
      return;
    }

    try {
      await generatePayslipMutation.mutateAsync(payrollId);

      await refetchProcessed();
    } catch (error) {
      alert(
        error?.response?.data?.message ||
          error?.message ||
          "Failed to generate payslip"
      );
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-6">
      <div className="mx-auto max-w-7xl space-y-6">

        {/* =====================================================
            Header
        ===================================================== */}

        <div className="flex flex-col gap-4 rounded-2xl bg-white p-5 shadow-sm md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              Payroll
            </h1>

            <p className="mt-1 text-sm text-gray-500">
              Create, process and manage employee payrolls.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRefresh}
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
          >
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>

        {/* =====================================================
            Create Payroll
        ===================================================== */}

        <section className="rounded-2xl bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center gap-3">
            <div className="rounded-lg bg-gray-100 p-2">
              <Plus size={20} />
            </div>

            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                Create Payroll
              </h2>

              <p className="text-sm text-gray-500">
                Create a draft payroll for an employee.
              </p>
            </div>
          </div>

          <form
            onSubmit={handleCreatePayroll}
            className="grid gap-4 md:grid-cols-4"
          >
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Employee ID
              </label>

              <input
                type="text"
                value={employeeId}
                onChange={(event) =>
                  setEmployeeId(event.target.value)
                }
                placeholder="Employee UUID"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none transition focus:border-gray-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Month
              </label>

              <select
                value={month}
                onChange={(event) =>
                  setMonth(Number(event.target.value))
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none"
              >
                {Array.from(
                  { length: 12 },
                  (_, index) => index + 1
                ).map((value) => (
                  <option key={value} value={value}>
                    {getMonthName(value)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Year
              </label>

              <input
                type="number"
                value={year}
                onChange={(event) =>
                  setYear(Number(event.target.value))
                }
                min="2000"
                max="2100"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={createPayrollMutation.isPending}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {createPayrollMutation.isPending ? (
                  <Loader2
                    size={16}
                    className="animate-spin"
                  />
                ) : (
                  <Plus size={16} />
                )}

                Create Payroll
              </button>
            </div>
          </form>
        </section>

        {/* =====================================================
            Draft Payrolls
        ===================================================== */}

        <section className="rounded-2xl bg-white p-5 shadow-sm">
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-gray-900">
              Draft Payrolls
            </h2>

            <p className="text-sm text-gray-500">
              Payrolls that are still editable.
            </p>
          </div>

          {draftsLoading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2
                className="animate-spin text-gray-500"
                size={24}
              />
            </div>
          ) : draftPayrolls.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-300 py-10 text-center">
              <p className="text-sm text-gray-500">
                No draft payrolls found.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left">
                <thead>
                  <tr className="border-b border-gray-200 text-xs uppercase text-gray-500">
                    <th className="px-4 py-3">
                      Employee
                    </th>

                    <th className="px-4 py-3">
                      Department
                    </th>

                    <th className="px-4 py-3">
                      Period
                    </th>

                    <th className="px-4 py-3">
                      Gross
                    </th>

                    <th className="px-4 py-3">
                      Net
                    </th>

                    <th className="px-4 py-3">
                      Status
                    </th>

                    <th className="px-4 py-3 text-right">
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {draftPayrolls.map((item) => (
                    <tr
                      key={item.id}
                      className="border-b border-gray-100 last:border-0"
                    >
                      <td className="px-4 py-4">
                        <div>
                          <p className="text-sm font-semibold text-gray-900">
                            {getEmployeeName(item.employee)}
                          </p>

                          <p className="mt-0.5 text-xs text-gray-400">
                            {item.employeeId}
                          </p>
                        </div>
                      </td>

                      <td className="px-4 py-4 text-sm text-gray-700">
                        {getDepartmentName(item.employee)}
                      </td>

                      <td className="px-4 py-4 text-sm text-gray-700">
                        {getMonthName(item.month)}{" "}
                        {item.year}
                      </td>

                      <td className="px-4 py-4 text-sm text-gray-700">
                        {formatCurrency(item.grossSalary)}
                      </td>

                      <td className="px-4 py-4 text-sm font-semibold text-gray-900">
                        {formatCurrency(item.netSalary)}
                      </td>

                      <td className="px-4 py-4">
                        <span className="rounded-full bg-yellow-100 px-3 py-1 text-xs font-medium text-yellow-700">
                          DRAFT
                        </span>
                      </td>

                      <td className="px-4 py-4 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            handleOpenPayroll(item.id)
                          }
                          className="rounded-lg bg-gray-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-gray-800"
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* =====================================================
            Processed Payrolls
        ===================================================== */}

        <section className="rounded-2xl bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">
                Processed Payrolls
              </h2>

              <p className="text-sm text-gray-500">
                Processed payrolls remain available here even
                after leaving or refreshing the page.
              </p>
            </div>

            <CheckCircle2
              size={22}
              className="text-green-600"
            />
          </div>

          {processedLoading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2
                className="animate-spin text-gray-500"
                size={24}
              />
            </div>
          ) : processedPayrolls.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-300 py-10 text-center">
              <p className="text-sm text-gray-500">
                No processed payrolls found.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1050px] text-left">
                <thead>
                  <tr className="border-b border-gray-200 text-xs uppercase text-gray-500">
                    <th className="px-4 py-3">
                      Employee
                    </th>

                    <th className="px-4 py-3">
                      Department
                    </th>

                    <th className="px-4 py-3">
                      Period
                    </th>

                    <th className="px-4 py-3">
                      Gross
                    </th>

                    <th className="px-4 py-3">
                      Net
                    </th>

                    <th className="px-4 py-3">
                      Processed
                    </th>

                    <th className="px-4 py-3">
                      Payslip
                    </th>

                    <th className="px-4 py-3 text-right">
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {processedPayrolls.map((item) => {
                    const hasPayslip =
                      item.payslips?.length > 0;

                    return (
                      <tr
                        key={item.id}
                        className="border-b border-gray-100 last:border-0"
                      >
                        <td className="px-4 py-4">
                          <div>
                            <p className="text-sm font-semibold text-gray-900">
                              {getEmployeeName(
                                item.employee
                              )}
                            </p>

                            <p className="mt-0.5 text-xs text-gray-400">
                              {item.employeeId}
                            </p>
                          </div>
                        </td>

                        <td className="px-4 py-4 text-sm text-gray-700">
                          {getDepartmentName(item.employee)}
                        </td>

                        <td className="px-4 py-4 text-sm text-gray-700">
                          {getMonthName(item.month)}{" "}
                          {item.year}
                        </td>

                        <td className="px-4 py-4 text-sm text-gray-700">
                          {formatCurrency(item.grossSalary)}
                        </td>

                        <td className="px-4 py-4 text-sm font-semibold text-gray-900">
                          {formatCurrency(item.netSalary)}
                        </td>

                        <td className="px-4 py-4 text-sm text-gray-600">
                          {formatDate(item.processedAt)}
                        </td>

                        <td className="px-4 py-4">
                          {hasPayslip ? (
                            <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-medium text-green-700">
                              Generated
                            </span>
                          ) : (
                            <span className="rounded-full bg-orange-100 px-3 py-1 text-xs font-medium text-orange-700">
                              Pending
                            </span>
                          )}
                        </td>

                        <td className="px-4 py-4 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              handleOpenPayroll(item.id)
                            }
                            className="rounded-lg bg-gray-900 px-4 py-2 text-xs font-medium text-white transition hover:bg-gray-800"
                          >
                            Open
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* =====================================================
            Payroll Details
        ===================================================== */}

        {payrollId && (
          <section className="rounded-2xl bg-white p-5 shadow-sm">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  Payroll Details
                </h2>

                <p className="text-sm text-gray-500">
                  Selected payroll information.
                </p>
              </div>

              {payroll?.status && (
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${
                    payroll.status === "PROCESSED"
                      ? "bg-green-100 text-green-700"
                      : "bg-yellow-100 text-yellow-700"
                  }`}
                >
                  {payroll.status}
                </span>
              )}
            </div>

            {payrollLoading ? (
              <div className="flex items-center justify-center py-10">
                <Loader2
                  size={24}
                  className="animate-spin text-gray-500"
                />
              </div>
            ) : payrollError ? (
              <div className="flex items-center gap-3 rounded-xl bg-red-50 p-4 text-sm text-red-700">
                <AlertCircle size={18} />
                Failed to load payroll details.
              </div>
            ) : !payroll ? (
              <div className="py-10 text-center text-sm text-gray-500">
                Payroll not found.
              </div>
            ) : (
              <>
                {/* Summary */}

                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-xl bg-gray-50 p-4">
                    <p className="text-xs text-gray-500">
                      Employee
                    </p>

                    <p className="mt-1 text-sm font-semibold text-gray-900">
                      {getEmployeeName(payroll.employee)}
                    </p>

                    <p className="mt-1 break-all text-xs text-gray-400">
                      {payroll.employeeId}
                    </p>
                  </div>

                  <div className="rounded-xl bg-gray-50 p-4">
                    <p className="text-xs text-gray-500">
                      Department
                    </p>

                    <p className="mt-1 text-sm font-semibold text-gray-900">
                      {getDepartmentName(payroll.employee)}
                    </p>
                  </div>

                  <div className="rounded-xl bg-gray-50 p-4">
                    <p className="text-xs text-gray-500">
                      Period
                    </p>

                    <p className="mt-1 text-sm font-semibold text-gray-900">
                      {getMonthName(payroll.month)}{" "}
                      {payroll.year}
                    </p>
                  </div>

                  <div className="rounded-xl bg-gray-50 p-4">
                    <p className="text-xs text-gray-500">
                      Net Salary
                    </p>

                    <p className="mt-1 text-lg font-bold text-gray-900">
                      {formatCurrency(payroll.netSalary)}
                    </p>
                  </div>
                </div>

                {/* Salary Breakdown */}

                <div className="mt-6 grid gap-4 md:grid-cols-2">
                  <div className="rounded-xl border border-gray-200 p-4">
                    <h3 className="mb-4 font-semibold text-gray-900">
                      Salary Breakdown
                    </h3>

                    <div className="space-y-3 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-500">
                          Basic Salary
                        </span>

                        <span className="font-medium">
                          {formatCurrency(
                            payroll.basicSalary
                          )}
                        </span>
                      </div>

                      <div className="flex justify-between">
                        <span className="text-gray-500">
                          Gross Salary
                        </span>

                        <span className="font-medium">
                          {formatCurrency(
                            payroll.grossSalary
                          )}
                        </span>
                      </div>

                      <div className="flex justify-between">
                        <span className="text-gray-500">
                          Additions
                        </span>

                        <span className="font-medium text-green-600">
                          +
                          {formatCurrency(
                            payroll.totalAdditions
                          )}
                        </span>
                      </div>

                      <div className="flex justify-between">
                        <span className="text-gray-500">
                          Deductions
                        </span>

                        <span className="font-medium text-red-600">
                          -
                          {formatCurrency(
                            payroll.totalDeductions
                          )}
                        </span>
                      </div>

                      <div className="flex justify-between">
                        <span className="text-gray-500">
                          Income Tax / TDS
                        </span>

                        <span className="font-medium text-red-600">
                          -
                          {formatCurrency(
                            payroll.taxDeduction
                          )}
                        </span>
                      </div>

                      <div className="border-t border-gray-200 pt-3">
                        <div className="flex justify-between">
                          <span className="font-semibold">
                            Net Salary
                          </span>

                          <span className="font-bold">
                            {formatCurrency(
                              payroll.netSalary
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Tax Information */}

                  <div className="rounded-xl border border-gray-200 p-4">
                    <h3 className="mb-4 font-semibold text-gray-900">
                      Automatic Tax Calculation
                    </h3>

                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-gray-500">
                          Tax Regime
                        </span>

                        <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
                          New Tax Regime
                        </span>
                      </div>

                      <div className="rounded-xl bg-gray-50 p-4">
                        <p className="text-xs text-gray-500">
                          Monthly TDS
                        </p>

                        <p className="mt-1 text-2xl font-bold text-gray-900">
                          {formatCurrency(
                            payroll.taxDeduction
                          )}
                        </p>
                      </div>

                      <p className="text-xs leading-5 text-gray-500">
                        Income tax is automatically calculated by
                        the payroll system based on the employee's
                        tax regime and projected annual salary.
                        Administrators cannot manually override
                        the calculated TDS.
                      </p>
                    </div>
                  </div>

                  {/* Process Status */}

                  <div className="rounded-xl border border-gray-200 p-4 md:col-span-2">
                    <h3 className="mb-4 font-semibold text-gray-900">
                      Payroll Status
                    </h3>

                    <div className="space-y-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-gray-500">
                          Status
                        </span>

                        <span
                          className={`rounded-full px-3 py-1 text-xs font-medium ${
                            payroll.status === "PROCESSED"
                              ? "bg-green-100 text-green-700"
                              : "bg-yellow-100 text-yellow-700"
                          }`}
                        >
                          {payroll.status}
                        </span>
                      </div>

                      <div className="flex items-center justify-between">
                        <span className="text-gray-500">
                          Processed At
                        </span>

                        <span className="font-medium">
                          {formatDate(
                            payroll.processedAt
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* =================================================
                    Draft-only Controls
                ================================================= */}

                {payroll.status === "DRAFT" && (
                  <>
                    {/* Additions */}

                    <div className="mt-6 rounded-xl border border-gray-200 p-4">
                      <h3 className="mb-4 font-semibold text-gray-900">
                        Payroll Additions
                      </h3>

                      <form
                        onSubmit={handleAddAddition}
                        className="grid gap-4 md:grid-cols-2 lg:grid-cols-4"
                      >
                        <input
                          value={additionName}
                          onChange={(event) =>
                            setAdditionName(
                              event.target.value
                            )
                          }
                          placeholder="Name"
                          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        />

                        <input
                          value={additionType}
                          onChange={(event) =>
                            setAdditionType(
                              event.target.value
                            )
                          }
                          placeholder="Type"
                          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        />

                        <input
                          type="number"
                          min="0"
                          value={additionAmount}
                          onChange={(event) =>
                            setAdditionAmount(
                              event.target.value
                            )
                          }
                          placeholder="Amount"
                          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        />

                        <input
                          value={additionDescription}
                          onChange={(event) =>
                            setAdditionDescription(
                              event.target.value
                            )
                          }
                          placeholder="Description"
                          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        />

                        <div className="lg:col-span-4">
                          <button
                            type="submit"
                            disabled={
                              createAdditionMutation.isPending
                            }
                            className="inline-flex items-center gap-2 rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-gray-800 disabled:opacity-60"
                          >
                            {createAdditionMutation.isPending && (
                              <Loader2
                                size={15}
                                className="animate-spin"
                              />
                            )}

                            <Plus size={15} />
                            Add Addition
                          </button>
                        </div>
                      </form>

                      {payroll.additions?.length > 0 && (
                        <div className="mt-4 space-y-2">
                          {payroll.additions.map(
                            (addition) => (
                              <div
                                key={addition.id}
                                className="flex justify-between rounded-lg bg-gray-50 p-3 text-sm"
                              >
                                <div>
                                  <p className="font-medium">
                                    {addition.name}
                                  </p>

                                  <p className="text-xs text-gray-500">
                                    {addition.type}
                                  </p>
                                </div>

                                <span className="font-semibold text-green-600">
                                  +
                                  {formatCurrency(
                                    addition.amount
                                  )}
                                </span>
                              </div>
                            )
                          )}
                        </div>
                      )}
                    </div>

                    {/* Deductions */}

                    <div className="mt-6 rounded-xl border border-gray-200 p-4">
                      <h3 className="mb-4 font-semibold text-gray-900">
                        Payroll Deductions
                      </h3>

                      <form
                        onSubmit={handleAddDeduction}
                        className="grid gap-4 md:grid-cols-2 lg:grid-cols-4"
                      >
                        <input
                          value={deductionName}
                          onChange={(event) =>
                            setDeductionName(
                              event.target.value
                            )
                          }
                          placeholder="Name"
                          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        />

                        <input
                          value={deductionType}
                          onChange={(event) =>
                            setDeductionType(
                              event.target.value
                            )
                          }
                          placeholder="Type"
                          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        />

                        <input
                          type="number"
                          min="0"
                          value={deductionAmount}
                          onChange={(event) =>
                            setDeductionAmount(
                              event.target.value
                            )
                          }
                          placeholder="Amount"
                          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        />

                        <input
                          value={deductionDescription}
                          onChange={(event) =>
                            setDeductionDescription(
                              event.target.value
                            )
                          }
                          placeholder="Description"
                          className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
                        />

                        <div className="lg:col-span-4">
                          <button
                            type="submit"
                            disabled={
                              createDeductionMutation.isPending
                            }
                            className="inline-flex items-center gap-2 rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-gray-800 disabled:opacity-60"
                          >
                            {createDeductionMutation.isPending && (
                              <Loader2
                                size={15}
                                className="animate-spin"
                              />
                            )}

                            <Plus size={15} />
                            Add Deduction
                          </button>
                        </div>
                      </form>

                      {payroll.deductions?.length > 0 && (
                        <div className="mt-4 space-y-2">
                          {payroll.deductions.map(
                            (deduction) => (
                              <div
                                key={deduction.id}
                                className="flex justify-between rounded-lg bg-gray-50 p-3 text-sm"
                              >
                                <div>
                                  <p className="font-medium">
                                    {deduction.name}
                                  </p>

                                  <p className="text-xs text-gray-500">
                                    {deduction.type}
                                  </p>
                                </div>

                                <span className="font-semibold text-red-600">
                                  -
                                  {formatCurrency(
                                    deduction.amount
                                  )}
                                </span>
                              </div>
                            )
                          )}
                        </div>
                      )}
                    </div>

                    {/* Automatic Tax */}

                    <div className="mt-6 rounded-xl border border-blue-100 bg-blue-50 p-5">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                          <h3 className="font-semibold text-blue-900">
                            Automatic Income Tax / TDS
                          </h3>

                          <p className="mt-1 text-sm text-blue-700">
                            Tax is calculated automatically using
                            the employee's tax regime and projected
                            annual salary.
                          </p>
                        </div>

                        <div className="rounded-xl bg-white px-5 py-3 shadow-sm">
                          <p className="text-xs text-gray-500">
                            Monthly TDS
                          </p>

                          <p className="mt-1 text-xl font-bold text-gray-900">
                            {formatCurrency(
                              payroll.taxDeduction
                            )}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Process */}

                    <div className="mt-6 rounded-xl bg-yellow-50 p-5">
                      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                        <div>
                          <h3 className="font-semibold text-yellow-900">
                            Process Payroll
                          </h3>

                          <p className="mt-1 text-sm text-yellow-700">
                            Processing locks this payroll and
                            performs a final automatic tax
                            calculation before processing.
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={handleProcessPayroll}
                          disabled={
                            processPayrollMutation.isPending
                          }
                          className="inline-flex items-center justify-center gap-2 rounded-lg bg-gray-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-gray-800 disabled:opacity-60"
                        >
                          {processPayrollMutation.isPending ? (
                            <Loader2
                              size={16}
                              className="animate-spin"
                            />
                          ) : (
                            <CheckCircle2 size={16} />
                          )}

                          Process Payroll
                        </button>
                      </div>
                    </div>
                  </>
                )}

                {/* =================================================
                    Processed Payroll / Payslip
                ================================================= */}

                {payroll.status === "PROCESSED" && (
                  <div className="mt-6 rounded-xl bg-green-50 p-5">
                    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                      <div className="flex items-start gap-3">
                        <CheckCircle2
                          size={22}
                          className="mt-0.5 text-green-600"
                        />

                        <div>
                          <h3 className="font-semibold text-green-900">
                            Payroll Processed
                          </h3>

                          <p className="mt-1 text-sm text-green-700">
                            This payroll is locked and can no
                            longer be modified.
                          </p>
                        </div>
                      </div>

                      {!payslip && (
                        <button
                          type="button"
                          onClick={handleGeneratePayslip}
                          disabled={
                            generatePayslipMutation.isPending
                          }
                          className="inline-flex items-center justify-center gap-2 rounded-lg bg-gray-900 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-gray-800 disabled:opacity-60"
                        >
                          {generatePayslipMutation.isPending ? (
                            <Loader2
                              size={16}
                              className="animate-spin"
                            />
                          ) : (
                            <FileText size={16} />
                          )}

                          Generate Payslip
                        </button>
                      )}
                    </div>

                    {payslipLoading && (
                      <div className="mt-4 flex items-center gap-2 text-sm text-green-700">
                        <Loader2
                          size={16}
                          className="animate-spin"
                        />

                        Checking payslip...
                      </div>
                    )}

                    {payslip && (
                      <div className="mt-4 flex flex-col gap-3 rounded-xl bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-center gap-3">
                          <FileText
                            size={20}
                            className="text-gray-700"
                          />

                          <div>
                            <p className="text-sm font-semibold text-gray-900">
                              Payslip Generated
                            </p>

                            <p className="text-xs text-gray-500">
                              Your payslip PDF is ready.
                            </p>
                          </div>
                        </div>

                        <a
                          href={`http://localhost:5000${payslip.filePath}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center justify-center gap-2 rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-gray-800"
                        >
                          <FileText size={16} />
                          View Payslip
                        </a>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </section>
        )}
      </div>
    </div>
  );
};

export default PayrollPage;