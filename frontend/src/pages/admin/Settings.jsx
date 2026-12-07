
import {
  Building2,
  User,
  ShieldCheck,
  Bell,
  Save,
  Mail,
  Phone,
  MapPin,
  LockKeyhole,
  Smartphone,
  CheckCircle2,
  Globe2,
  Database,
  Server,
} from "lucide-react";

function Settings() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
          Administration
        </p>

        <h1 className="mt-1 text-3xl font-bold text-gray-950">
          Settings
        </h1>

        <p className="mt-2 text-sm text-gray-500">
          Manage your HRMS company, account, security, and notification
          settings.
        </p>
      </div>

      {/* Company Settings */}
      <section className="rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center gap-3 border-b border-gray-100 p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50">
            <Building2 className="h-5 w-5 text-indigo-600" />
          </div>

          <div>
            <h2 className="font-bold text-gray-900">
              Company Settings
            </h2>

            <p className="text-sm text-gray-500">
              Update your organization's basic information.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 p-5 md:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              Company Name
            </label>

            <div className="relative">
              <Building2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

              <input
                type="text"
                defaultValue="THYO Softtech"
                className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              Legal Name
            </label>

            <input
              type="text"
              defaultValue="THYO Softtech Private Limited"
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              Company Email
            </label>

            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

              <input
                type="email"
                defaultValue="info@thyosoft.com"
                className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              Phone Number
            </label>

            <div className="relative">
              <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />

              <input
                type="text"
                defaultValue="+91 98765 43210"
                className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              Company Address
            </label>

            <div className="relative">
              <MapPin className="absolute left-3 top-3 h-4 w-4 text-gray-400" />

              <textarea
                rows="3"
                defaultValue="Bhubaneswar, Odisha, India"
                className="w-full resize-none rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-gray-100 p-5">
          <button className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700">
            <Save className="h-4 w-4" />
            Save Company Settings
          </button>
        </div>
      </section>

      {/* Profile Settings */}
      <section className="rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center gap-3 border-b border-gray-100 p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-50">
            <User className="h-5 w-5 text-purple-600" />
          </div>

          <div>
            <h2 className="font-bold text-gray-900">
              Profile Settings
            </h2>

            <p className="text-sm text-gray-500">
              Manage your administrator profile information.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 p-5 md:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              Full Name
            </label>

            <input
              type="text"
              defaultValue="Ansuman Gouda"
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              Email Address
            </label>

            <input
              type="email"
              defaultValue="admin@thyosoft.com"
              className="w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm outline-none transition focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-100"
            />
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              Role
            </label>

            <div className="flex items-center gap-2 rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5">
              <ShieldCheck className="h-4 w-4 text-indigo-600" />

              <span className="text-sm font-semibold text-gray-700">
                SUPER ADMIN
              </span>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-sm font-semibold text-gray-700">
              Account Status
            </label>

            <div className="flex items-center gap-2 rounded-xl border border-emerald-100 bg-emerald-50 px-4 py-2.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />

              <span className="text-sm font-semibold text-emerald-700">
                Active
              </span>
            </div>
          </div>
        </div>

        <div className="flex justify-end border-t border-gray-100 p-5">
          <button className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700">
            <Save className="h-4 w-4" />
            Save Profile
          </button>
        </div>
      </section>

      {/* Security */}
      <section className="rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center gap-3 border-b border-gray-100 p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50">
            <ShieldCheck className="h-5 w-5 text-red-600" />
          </div>

          <div>
            <h2 className="font-bold text-gray-900">
              Security
            </h2>

            <p className="text-sm text-gray-500">
              Manage password and account security.
            </p>
          </div>
        </div>

        <div className="space-y-4 p-5">
          <div className="flex flex-col gap-4 rounded-xl border border-gray-200 p-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-100">
                <LockKeyhole className="h-5 w-5 text-gray-600" />
              </div>

              <div>
                <h3 className="text-sm font-semibold text-gray-900">
                  Password
                </h3>

                <p className="mt-1 text-xs text-gray-500">
                  Change your administrator account password.
                </p>
              </div>
            </div>

            <button className="rounded-xl border border-gray-200 px-4 py-2 text-sm font-semibold text-gray-700 transition hover:bg-gray-50">
              Change Password
            </button>
          </div>

          <div className="flex flex-col gap-4 rounded-xl border border-gray-200 p-4 md:flex-row md:items-center md:justify-between">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-100">
                <Smartphone className="h-5 w-5 text-gray-600" />
              </div>

              <div>
                <h3 className="text-sm font-semibold text-gray-900">
                  Two-Factor Authentication
                </h3>

                <p className="mt-1 text-xs text-gray-500">
                  Add an additional layer of security to your account.
                </p>
              </div>
            </div>

            <span className="rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold text-gray-600">
              Not Enabled
            </span>
          </div>
        </div>
      </section>

      {/* Notifications */}
      <section className="rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center gap-3 border-b border-gray-100 p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50">
            <Bell className="h-5 w-5 text-orange-600" />
          </div>

          <div>
            <h2 className="font-bold text-gray-900">
              Notifications
            </h2>

            <p className="text-sm text-gray-500">
              Choose which HRMS notifications you receive.
            </p>
          </div>
        </div>

        <div className="divide-y divide-gray-100">
          <div className="flex items-center justify-between gap-4 p-5">
            <div>
              <h3 className="text-sm font-semibold text-gray-900">
                Leave Requests
              </h3>

              <p className="mt-1 text-xs text-gray-500">
                Receive notifications when employees submit leave requests.
              </p>
            </div>

            <input
              type="checkbox"
              defaultChecked
              className="h-5 w-5 accent-indigo-600"
            />
          </div>

          <div className="flex items-center justify-between gap-4 p-5">
            <div>
              <h3 className="text-sm font-semibold text-gray-900">
                Attendance Alerts
              </h3>

              <p className="mt-1 text-xs text-gray-500">
                Receive alerts for late arrivals and attendance issues.
              </p>
            </div>

            <input
              type="checkbox"
              defaultChecked
              className="h-5 w-5 accent-indigo-600"
            />
          </div>

          <div className="flex items-center justify-between gap-4 p-5">
            <div>
              <h3 className="text-sm font-semibold text-gray-900">
                Payroll Notifications
              </h3>

              <p className="mt-1 text-xs text-gray-500">
                Receive notifications about payroll processing.
              </p>
            </div>

            <input
              type="checkbox"
              defaultChecked
              className="h-5 w-5 accent-indigo-600"
            />
          </div>

          <div className="flex items-center justify-between gap-4 p-5">
            <div>
              <h3 className="text-sm font-semibold text-gray-900">
                System Updates
              </h3>

              <p className="mt-1 text-xs text-gray-500">
                Receive important system and maintenance updates.
              </p>
            </div>

            <input
              type="checkbox"
              defaultChecked
              className="h-5 w-5 accent-indigo-600"
            />
          </div>
        </div>

        <div className="flex justify-end border-t border-gray-100 p-5">
          <button className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700">
            <Save className="h-4 w-4" />
            Save Notification Settings
          </button>
        </div>
      </section>

      {/* System Information */}
      <section className="rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center gap-3 border-b border-gray-100 p-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gray-100">
            <Server className="h-5 w-5 text-gray-600" />
          </div>

          <div>
            <h2 className="font-bold text-gray-900">
              System Information
            </h2>

            <p className="text-sm text-gray-500">
              Information about your THYO Softtech HRMS installation.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-gray-50 p-4">
            <div className="flex items-center gap-2">
              <Globe2 className="h-4 w-4 text-indigo-600" />

              <span className="text-xs font-semibold text-gray-500">
                Environment
              </span>
            </div>

            <p className="mt-2 text-sm font-bold text-gray-900">
              Development
            </p>
          </div>

          <div className="rounded-xl bg-gray-50 p-4">
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-indigo-600" />

              <span className="text-xs font-semibold text-gray-500">
                Database
              </span>
            </div>

            <p className="mt-2 text-sm font-bold text-gray-900">
              PostgreSQL
            </p>
          </div>

          <div className="rounded-xl bg-gray-50 p-4">
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-indigo-600" />

              <span className="text-xs font-semibold text-gray-500">
                Backend
              </span>
            </div>

            <p className="mt-2 text-sm font-bold text-gray-900">
              Node.js + Express
            </p>
          </div>

          <div className="rounded-xl bg-gray-50 p-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-indigo-600" />

              <span className="text-xs font-semibold text-gray-500">
                Version
              </span>
            </div>

            <p className="mt-2 text-sm font-bold text-gray-900">
              HRMS v1.0.0
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

export default Settings;
