import { useEffect, useMemo, useState } from "react";
import {
  UserRound,
  Mail,
  ShieldCheck,
  CircleUserRound,
  Phone,
  Building2,
  MapPin,
  BriefcaseBusiness,
  CalendarDays,
  BadgeCheck,
  RefreshCw,
  LoaderCircle,
} from "lucide-react";
import api from "../../services/api/axios";
import { getCurrentUser } from "../../services/storage/currentUser";

function formatDate(value) {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not available";

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function ProfileField({ icon: Icon, label, value, color = "indigo" }) {
  const colors = {
    indigo: "bg-indigo-50 text-indigo-600",
    purple: "bg-purple-50 text-purple-600",
    emerald: "bg-emerald-50 text-emerald-600",
    blue: "bg-blue-50 text-blue-600",
    amber: "bg-amber-50 text-amber-600",
  };

  return (
    <div className="rounded-xl border border-gray-200 bg-white p-5">
      <div className="flex min-w-0 items-center gap-3">
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${colors[color] || colors.indigo}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-xs font-medium text-gray-500">{label}</p>
          <p className="mt-1 break-words font-semibold text-gray-900">
            {value || "Not available"}
          </p>
        </div>
      </div>
    </div>
  );
}

function AdminProfile() {
  const tokenUser = useMemo(() => getCurrentUser() || {}, []);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadProfile = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/users/me");
      setProfile(response.data?.data || null);

      if (!response.data?.data) {
        setError("The server returned an empty profile.");
      }
    } catch (err) {
      console.error("Unable to load admin profile:", err);
      setError(
        err.response?.data?.message ||
          "Unable to load your profile. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const employee = profile?.employee || {};
  const name =
    [employee.firstName, employee.lastName].filter(Boolean).join(" ") ||
    tokenUser.name ||
    "Administrator";

  const email = profile?.email || tokenUser.email || "Not available";
  const roles = Array.isArray(profile?.roles)
    ? profile.roles.map((item) => item?.name).filter(Boolean).join(", ")
    : "";

  const role = roles || tokenUser.role || "Not available";
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const accountStatus =
    profile?.isActive === true
      ? "Active"
      : profile?.isActive === false
        ? "Inactive"
        : "Not available";

  const profileImage = employee.profileImage;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-indigo-600">
            Administration
          </p>
          <h1 className="mt-1 text-3xl font-bold text-gray-950">
            My Profile
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            View your administrator account and employment information.
          </p>
        </div>

        <button
          type="button"
          onClick={loadProfile}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-sm transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {loading && (
        <div className="flex items-center justify-center gap-3 rounded-2xl border border-gray-200 bg-white p-10 text-sm text-gray-600">
          <LoaderCircle className="h-5 w-5 animate-spin text-indigo-600" />
          Loading your profile...
        </div>
      )}

      {error && !loading && (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5">
          <p className="font-semibold text-red-700">{error}</p>
          <button
            type="button"
            onClick={loadProfile}
            className="mt-3 text-sm font-semibold text-red-700 underline"
          >
            Try again
          </button>
        </div>
      )}

      {!loading && profile && (
        <section className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
          <div className="h-32 bg-gradient-to-r from-indigo-700 via-violet-600 to-purple-600" />

          <div className="px-6 pb-7">
            <div className="-mt-12 flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl border-4 border-white bg-indigo-100 text-3xl font-bold text-indigo-700 shadow-md">
              {profileImage ? (
                <img
                  src={profileImage}
                  alt="Profile"
                  className="h-full w-full object-cover"
                />
              ) : (
                initials || <CircleUserRound size={40} />
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-gray-950">{name}</h2>
                <p className="mt-1 text-sm text-gray-500">{role}</p>
              </div>

              <span
                className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${
                  profile.isActive
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-red-50 text-red-700"
                }`}
              >
                <span className="h-2 w-2 rounded-full bg-current" />
                {accountStatus}
              </span>
            </div>

            <div className="mt-7">
              <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-gray-500">
                Personal Information
              </h3>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <ProfileField icon={UserRound} label="Full Name" value={name} />
                <ProfileField icon={Mail} label="Email Address" value={email} color="purple" />
                <ProfileField icon={Phone} label="Phone Number" value={employee.phone} color="blue" />
                <ProfileField
                  icon={BadgeCheck}
                  label="Employee ID / Account ID"
                  value={employee.employeeCode || profile.id}
                  color="emerald"
                />
              </div>
            </div>

            <div className="mt-8">
              <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-gray-500">
                Organization Information
              </h3>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <ProfileField icon={Building2} label="Company" value={employee.company?.name} />
                <ProfileField icon={MapPin} label="Branch" value={employee.branch?.name} color="purple" />
                <ProfileField icon={BriefcaseBusiness} label="Department" value={employee.department?.name} color="blue" />
                <ProfileField icon={BriefcaseBusiness} label="Designation" value={employee.designation?.name} color="amber" />
                <ProfileField
                  icon={CalendarDays}
                  label="Joining Date"
                  value={formatDate(employee.dateOfJoining)}
                  color="emerald"
                />
                <ProfileField
                  icon={ShieldCheck}
                  label="Account Role"
                  value={role}
                />
                <ProfileField
                  icon={BadgeCheck}
                  label="Employment Status"
                  value={employee.employmentStatus}
                  color="blue"
                />
                <ProfileField
                  icon={CalendarDays}
                  label="Account Created"
                  value={formatDate(profile.createdAt)}
                  color="purple"
                />
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

export default AdminProfile;
