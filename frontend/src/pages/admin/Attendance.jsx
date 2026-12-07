
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  Search,
  UserX,
  MoreHorizontal,
} from "lucide-react";

const attendance = [
  {
    id: "EMP001",
    name: "Ansuman Gouda",
    department: "Engineering",
    checkIn: "09:12 AM",
    checkOut: "06:04 PM",
    status: "Present",
  },
  {
    id: "EMP002",
    name: "Riya Pradhan",
    department: "Design",
    checkIn: "09:05 AM",
    checkOut: "06:10 PM",
    status: "Present",
  },
  {
    id: "EMP003",
    name: "Rahul Kumar",
    department: "Human Resources",
    checkIn: "10:18 AM",
    checkOut: "-",
    status: "Late",
  },
  {
    id: "EMP004",
    name: "Priya Das",
    department: "Finance",
    checkIn: "-",
    checkOut: "-",
    status: "On Leave",
  },
];

function Attendance() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
            Workforce
          </p>

          <h1 className="mt-1 text-3xl font-bold text-gray-950">
            Attendance
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            Monitor employee attendance, check-ins and working hours.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 shadow-sm">
          <CalendarDays className="h-4 w-4 text-indigo-600" />

          <span className="text-sm font-medium text-gray-700">
            September 28, 2026
          </span>
        </div>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50">
            <CheckCircle2 className="h-5 w-5 text-indigo-600" />
          </div>

          <p className="mt-4 text-sm text-gray-500">
            Total Employees
          </p>

          <p className="mt-1 text-2xl font-bold text-gray-950">
            128
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          </div>

          <p className="mt-4 text-sm text-gray-500">
            Present
          </p>

          <p className="mt-1 text-2xl font-bold text-emerald-700">
            112
          </p>

          <p className="mt-1 text-xs text-gray-400">
            87.5% attendance
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50">
            <Clock3 className="h-5 w-5 text-amber-600" />
          </div>

          <p className="mt-4 text-sm text-gray-500">
            Late Arrivals
          </p>

          <p className="mt-1 text-2xl font-bold text-amber-700">
            7
          </p>

          <p className="mt-1 text-xs text-gray-400">
            5.5% of employees
          </p>
        </div>

        <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-50">
            <UserX className="h-5 w-5 text-red-600" />
          </div>

          <p className="mt-4 text-sm text-gray-500">
            On Leave
          </p>

          <p className="mt-1 text-2xl font-bold text-red-600">
            9
          </p>

          <p className="mt-1 text-xs text-gray-400">
            Today
          </p>
        </div>
      </div>

      {/* Attendance Table */}
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-gray-100 p-5 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-lg font-bold text-gray-900">
              Today's Attendance
            </h2>

            <p className="mt-1 text-sm text-gray-500">
              Employee check-in and check-out records.
            </p>
          </div>

          <div className="relative w-full md:w-72">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

            <input
              type="text"
              placeholder="Search employee..."
              className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[800px]">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50/70 text-left">
                <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Employee
                </th>

                <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Department
                </th>

                <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Check In
                </th>

                <th className="px-6 py-4 text-xs font-semibold uppercase tracking-wide text-gray-500">
                  Check Out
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
              {attendance.map((employee) => (
                <tr
                  key={employee.id}
                  className="border-b border-gray-100 last:border-0 hover:bg-gray-50"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 text-sm font-bold text-indigo-700">
                        {employee.name
                          .split(" ")
                          .map((name) => name[0])
                          .join("")
                          .slice(0, 2)}
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-gray-900">
                          {employee.name}
                        </p>

                        <p className="text-xs text-gray-500">
                          {employee.id}
                        </p>
                      </div>
                    </div>
                  </td>

                  <td className="px-6 py-4 text-sm text-gray-600">
                    {employee.department}
                  </td>

                  <td className="px-6 py-4 text-sm font-medium text-gray-700">
                    {employee.checkIn}
                  </td>

                  <td className="px-6 py-4 text-sm font-medium text-gray-700">
                    {employee.checkOut}
                  </td>

                  <td className="px-6 py-4">
                    {employee.status === "Present" && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Present
                      </span>
                    )}

                    {employee.status === "Late" && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                        <Clock3 className="h-3.5 w-3.5" />
                        Late
                      </span>
                    )}

                    {employee.status === "On Leave" && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
                        <UserX className="h-3.5 w-3.5" />
                        On Leave
                      </span>
                    )}
                  </td>

                  <td className="px-6 py-4 text-right">
                    <button className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-700">
                      <MoreHorizontal className="h-5 w-5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default Attendance;
