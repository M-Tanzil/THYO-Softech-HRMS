
import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  Building2,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronRight,
  ExternalLink,
  Layers3,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Users,
  Globe2,
  Hash,
  Building,
  Search,
  Sparkles,
  CalendarDays,
  AlertCircle,
} from "lucide-react";

import api from "../../services/api/axios";

const ALLOWED_BRANCHES = ["patna", "bhubaneswar"];

const getBranchLabel = (branch) =>
  branch?.name || branch?.branchName || "Branch";

const getLocation = (branch) =>
  [
    branch?.address,
    branch?.city,
    branch?.state,
    branch?.country,
  ]
    .filter(Boolean)
    .join(", ");

const getMapLocation = (branch) => {
  if (
    branch?.latitude !== null &&
    branch?.latitude !== undefined &&
    branch?.longitude !== null &&
    branch?.longitude !== undefined
  ) {
    return `${branch.latitude},${branch.longitude}`;
  }

  return getLocation(branch);
};

const formatDate = (date) => {
  if (!date) return "Not available";

  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) {
    return "Not available";
  }

  return parsedDate.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const initials = (firstName, lastName) =>
  `${firstName?.charAt(0) || ""}${lastName?.charAt(0) || ""}`.toUpperCase() ||
  "TH";

function InfoItem({ icon: Icon, label, value }) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
        {label}
      </p>

      <div className="mt-2 flex items-start gap-2.5">
        {Icon && (
          <Icon className="mt-0.5 h-4 w-4 shrink-0 text-indigo-500" />
        )}

        <p className="break-words text-sm font-semibold leading-6 text-slate-700">
          {value || "Not available"}
        </p>
      </div>
    </div>
  );
}

function SectionHeading({ eyebrow, title, description, icon: Icon }) {
  return (
    <div className="mb-5 flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
        <Icon className="h-5 w-5" />
      </div>

      <div className="min-w-0">
        {eyebrow && (
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-indigo-500">
            {eyebrow}
          </p>
        )}

        <h3 className="mt-0.5 text-lg font-bold tracking-tight text-slate-900">
          {title}
        </h3>

        {description && (
          <p className="mt-1 text-xs leading-5 text-slate-500">
            {description}
          </p>
        )}
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, description, accent }) {
  const styles = {
    indigo: "bg-indigo-50 text-indigo-600",
    violet: "bg-violet-50 text-violet-600",
  };

  return (
    <div className="group rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_3px_15px_rgba(15,23,42,0.035)] transition duration-300 hover:-translate-y-1 hover:shadow-lg">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold tracking-wide text-slate-500">
            {label}
          </p>

          <p className="mt-3 text-3xl font-bold tracking-tight text-slate-950">
            {value}
          </p>

          <p className="mt-1 text-[11px] text-slate-400">
            {description}
          </p>
        </div>

        <div
          className={`rounded-xl p-3 ${
            styles[accent] || styles.indigo
          }`}
        >
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </div>
  );
}

function Organization() {
  const [branches, setBranches] = useState([]);
  const [selectedBranch, setSelectedBranch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    let active = true;

    const loadBranches = async () => {
      try {
        setLoading(true);
        setError("");

        const response = await api.get("/branches");

        const allBranches = response.data?.data || [];

        const requiredBranches = allBranches.filter((branch) =>
          ALLOWED_BRANCHES.includes(
            String(branch.name || "").trim().toLowerCase()
          )
        );

        requiredBranches.sort((a, b) => {
          const order = ["patna", "bhubaneswar"];

          return (
            order.indexOf(a.name.toLowerCase()) -
            order.indexOf(b.name.toLowerCase())
          );
        });

        if (active) {
          setBranches(requiredBranches);
        }
      } catch (err) {
        console.error("Organization branches error:", err);

        if (active) {
          setError(
            err.response?.data?.message ||
              "Unable to load organization branches."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadBranches();

    return () => {
      active = false;
    };
  }, []);

  const openBranch = async (branch) => {
    try {
      setDetailsLoading(true);
      setError("");

      const response = await api.get(`/branches/${branch.id}`);

      setSelectedBranch(response.data?.data || null);
    } catch (err) {
      console.error("Branch details error:", err);

      setError(
        err.response?.data?.message ||
          "Unable to load branch details."
      );
    } finally {
      setDetailsLoading(false);
    }
  };

  const employeeCount =
    selectedBranch?._count?.employees ??
    selectedBranch?.employees?.length ??
    0;

  const departmentCount =
    selectedBranch?._count?.departments ??
    selectedBranch?.departments?.length ??
    0;

  const filteredBranches = useMemo(() => {
    const value = search.trim().toLowerCase();

    if (!value) return branches;

    return branches.filter((branch) =>
      [
        branch.name,
        branch.code,
        branch.city,
        branch.state,
      ]
        .filter(Boolean)
        .some((item) => item.toLowerCase().includes(value))
    );
  }, [branches, search]);

  const mapLocation = selectedBranch
    ? getMapLocation(selectedBranch)
    : "";

  const mapUrl = mapLocation
    ? `https://www.google.com/maps?q=${encodeURIComponent(
        mapLocation
      )}&output=embed`
    : "";

  const mapLink = mapLocation
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        mapLocation
      )}`
    : "";

  const company = selectedBranch?.company;

  if (loading) {
    return (
      <div className="flex min-h-[420px] flex-col items-center justify-center gap-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
        </div>

        <div className="text-center">
          <p className="text-sm font-bold text-slate-800">
            Loading organization
          </p>

          <p className="mt-1 text-xs text-slate-400">
            Preparing company and branch information...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1500px] space-y-7 pb-10">
      {/* Premium page heading */}
      <div className="relative overflow-hidden rounded-[26px] bg-[#111936] px-6 py-8 shadow-[0_12px_35px_rgba(15,23,42,0.14)] sm:px-9 sm:py-10">
        <div className="pointer-events-none absolute -right-16 -top-28 h-80 w-80 rounded-full border-[45px] border-white/[0.035]" />
        <div className="pointer-events-none absolute -bottom-36 right-40 h-72 w-72 rounded-full bg-indigo-500/15 blur-3xl" />

        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-300/20 bg-white/[0.07] px-3 py-1.5">
              <Sparkles className="h-3.5 w-3.5 text-indigo-300" />

              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-100">
                Organization Management
              </span>
            </div>

            <h1 className="mt-5 text-3xl font-bold tracking-[-0.04em] text-white sm:text-4xl lg:text-[42px]">
              Company & Branches
            </h1>

            <p className="mt-3 max-w-xl text-sm leading-7 text-slate-300">
              Your organization at a glance. Explore company information,
              branch locations, departments and employee records.
            </p>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.07] p-4 backdrop-blur-sm">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-400/15 text-indigo-200">
              <Building2 className="h-5 w-5" />
            </div>

            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-400">
                Organization
              </p>

              <p className="mt-1 text-sm font-bold text-white">
                THYO Softtech
              </p>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      {/* Branch list */}
      {!selectedBranch ? (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <StatCard
              icon={Building2}
              label="Registered Branches"
              value={branches.length}
              description="Active organization locations"
              accent="indigo"
            />

            <StatCard
              icon={Globe2}
              label="Company"
              value="01"
              description="THYO Softtech"
              accent="violet"
            />
          </div>

          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-600">
                Our Locations
              </p>

              <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">
                Explore branches
              </h2>

              <p className="mt-1 text-sm text-slate-500">
                Select a location to explore its complete information.
              </p>
            </div>

            <div className="flex h-11 w-full items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 shadow-sm sm:w-72">
              <Search className="h-4 w-4 text-slate-400" />

              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search branch..."
                className="w-full bg-transparent text-sm font-medium text-slate-700 outline-none placeholder:font-normal placeholder:text-slate-400"
              />
            </div>
          </div>

          {filteredBranches.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <Building2 className="h-7 w-7" />
              </div>

              <h3 className="mt-5 text-lg font-bold text-slate-800">
                No branches found
              </h3>

              <p className="mt-2 text-sm text-slate-500">
                No matching Patna or Bhubaneswar branch was returned by the API.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
              {filteredBranches.map((branch, index) => {
                const isPatna =
                  branch.name.toLowerCase() === "patna";

                return (
                  <button
                    type="button"
                    key={branch.id}
                    onClick={() => openBranch(branch)}
                    disabled={detailsLoading}
                    className="group relative overflow-hidden rounded-[25px] border border-slate-200/80 bg-white p-6 text-left shadow-[0_4px_20px_rgba(15,23,42,0.035)] transition duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-[0_18px_45px_rgba(79,70,229,0.10)] disabled:cursor-wait disabled:opacity-60 sm:p-7"
                  >
                    <div
                      className={`absolute inset-x-0 top-0 h-1 ${
                        isPatna
                          ? "bg-gradient-to-r from-indigo-500 to-blue-400"
                          : "bg-gradient-to-r from-violet-500 to-fuchsia-400"
                      }`}
                    />

                    <div className="flex items-start justify-between gap-4">
                      <div
                        className={`flex h-14 w-14 items-center justify-center rounded-2xl transition duration-300 group-hover:scale-105 ${
                          isPatna
                            ? "bg-indigo-50 text-indigo-600"
                            : "bg-violet-50 text-violet-600"
                        }`}
                      >
                        <Building2 className="h-7 w-7" />
                      </div>

                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        {branch.status || "ACTIVE"}
                      </span>
                    </div>

                    <div className="mt-7">
                      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                        {isPatna ? "Bihar Location" : "Odisha Location"}
                      </p>

                      <h3 className="mt-2 text-3xl font-bold tracking-[-0.04em] text-slate-950">
                        {getBranchLabel(branch)}
                      </h3>

                      <p className="mt-2 flex items-center gap-2 text-sm font-medium text-slate-500">
                        <MapPin className="h-4 w-4 text-indigo-500" />
                        {[
                          branch.city,
                          branch.state,
                          branch.country,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </p>
                    </div>

                    <div className="mt-6 grid grid-cols-2 gap-3">
                      <div className="rounded-2xl bg-slate-50 p-4 transition group-hover:bg-indigo-50/70">
                        <div className="flex items-center gap-2 text-slate-500">
                          <Users className="h-4 w-4" />
                          <span className="text-[11px] font-semibold">
                            Employees
                          </span>
                        </div>

                        <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
                          {branch._count?.employees ?? 0}
                        </p>
                      </div>

                      <div className="rounded-2xl bg-slate-50 p-4 transition group-hover:bg-indigo-50/70">
                        <div className="flex items-center gap-2 text-slate-500">
                          <Layers3 className="h-4 w-4" />
                          <span className="text-[11px] font-semibold">
                            Departments
                          </span>
                        </div>

                        <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
                          {branch._count?.departments ?? 0}
                        </p>
                      </div>
                    </div>

                    <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-5">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">
                          Branch code
                        </p>

                        <p className="mt-1 text-xs font-bold text-slate-700">
                          {branch.code || "Not available"}
                        </p>
                      </div>

                      <span className="inline-flex items-center gap-2 rounded-xl bg-[#111936] px-4 py-2.5 text-xs font-bold text-white transition group-hover:bg-indigo-600">
                        Explore Branch
                        <ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </>
      ) : (
        /* Branch details */
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => {
              setSelectedBranch(null);
              setError("");
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 shadow-sm transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to branches
          </button>

          {/* Branch hero */}
          <div className="relative overflow-hidden rounded-[26px] bg-[#111936] p-6 shadow-[0_12px_35px_rgba(15,23,42,0.12)] sm:p-8">
            <div className="pointer-events-none absolute -right-12 -top-24 h-72 w-72 rounded-full border-[38px] border-white/[0.035]" />

            <div className="relative flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/10 text-white">
                  <Building2 className="h-8 w-8" />
                </div>

                <div>
                  <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-indigo-300">
                    Branch overview
                  </p>

                  <h2 className="mt-1 text-3xl font-bold tracking-tight text-white">
                    {getBranchLabel(selectedBranch)}
                  </h2>

                  <p className="mt-2 flex items-center gap-2 text-sm text-slate-300">
                    <MapPin className="h-4 w-4 text-indigo-300" />
                    {[
                      selectedBranch.city,
                      selectedBranch.state,
                      selectedBranch.country,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-emerald-300/20 bg-emerald-400/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  {selectedBranch.status || "ACTIVE"}
                </span>

                <span className="rounded-full border border-white/10 bg-white/[0.07] px-3 py-1.5 text-[10px] font-bold text-slate-200">
                  {selectedBranch.code || "Branch"}
                </span>
              </div>
            </div>
          </div>

          {/* Statistics */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <StatCard
              icon={Users}
              label="Total Employees"
              value={employeeCount}
              description="Employees assigned to this branch"
              accent="indigo"
            />

            <StatCard
              icon={Layers3}
              label="Total Departments"
              value={departmentCount}
              description="Departments registered at this location"
              accent="violet"
            />
          </div>

          {/* Company information */}
          <section className="rounded-[24px] border border-slate-200/80 bg-white p-6 shadow-[0_3px_18px_rgba(15,23,42,0.035)] sm:p-7">
            <SectionHeading
              eyebrow="Organization profile"
              title="Company information"
              description="Company details associated with this branch."
              icon={Building}
            />

            <div className="mb-6 rounded-2xl bg-gradient-to-r from-indigo-50 to-violet-50 p-5">
              <div className="flex items-center gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm">
                  <Building2 className="h-6 w-6" />
                </div>

                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-indigo-500">
                    Company
                  </p>

                  <h3 className="mt-1 truncate text-xl font-bold tracking-tight text-slate-900">
                    {company?.name || "Company information unavailable"}
                  </h3>
                </div>
              </div>
            </div>

            <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
              <InfoItem
                icon={Building2}
                label="Company name"
                value={company?.name}
              />

              <InfoItem
                icon={Hash}
                label="Legal name"
                value={company?.legalName}
              />

              <InfoItem
                icon={Mail}
                label="Company email"
                value={company?.email}
              />

              <InfoItem
                icon={Phone}
                label="Company phone"
                value={company?.phone}
              />

              <div className="sm:col-span-2">
                <InfoItem
                  icon={MapPin}
                  label="Company address"
                  value={company?.address}
                />
              </div>
            </div>
          </section>

          {/* Branch information */}
          <section className="rounded-[24px] border border-slate-200/80 bg-white p-6 shadow-[0_3px_18px_rgba(15,23,42,0.035)] sm:p-7">
            <SectionHeading
              eyebrow="Location profile"
              title="Branch information"
              description="Contact information and registered location details."
              icon={MapPin}
            />

            <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
              <InfoItem
                icon={Hash}
                label="Branch code"
                value={selectedBranch.code}
              />

              <InfoItem
                icon={CheckCircle2}
                label="Branch status"
                value={selectedBranch.status}
              />

              <InfoItem
                icon={MapPin}
                label="Full address"
                value={getLocation(selectedBranch)}
              />

              <InfoItem
                icon={Mail}
                label="Branch email"
                value={selectedBranch.email}
              />

              <InfoItem
                icon={Phone}
                label="Branch phone"
                value={selectedBranch.phone}
              />

              <InfoItem
                icon={Globe2}
                label="Timezone"
                value={selectedBranch.timezone}
              />
            </div>

            {mapUrl && (
              <div className="mt-7 overflow-hidden rounded-2xl border border-slate-200">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3">
                  <p className="flex items-center gap-2 text-xs font-bold text-slate-700">
                    <MapPin className="h-4 w-4 text-indigo-600" />
                    Branch location map
                  </p>

                  <a
                    href={mapLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-[11px] font-bold text-indigo-600 hover:text-indigo-800"
                  >
                    Open map
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>

                <iframe
                  title={`${getBranchLabel(selectedBranch)} location`}
                  src={mapUrl}
                  className="h-64 w-full border-0 sm:h-80"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  allowFullScreen
                />
              </div>
            )}
          </section>

          {/* Department breakdown */}
          <section className="overflow-hidden rounded-[24px] border border-slate-200/80 bg-white shadow-[0_3px_18px_rgba(15,23,42,0.035)]">
            <div className="p-6 sm:p-7">
              <SectionHeading
                eyebrow="Department analytics"
                title="Department breakdown"
                description="Employee distribution across departments in this branch."
                icon={Layers3}
              />
            </div>

            {selectedBranch.departments?.length > 0 ? (
              <div className="divide-y divide-slate-100 border-t border-slate-100">
                {selectedBranch.departments.map((department) => (
                  <div
                    key={department.id}
                    className="flex flex-col justify-between gap-3 px-6 py-5 transition hover:bg-slate-50/80 sm:flex-row sm:items-center sm:px-7"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                        <BriefcaseBusiness className="h-5 w-5" />
                      </div>

                      <div>
                        <p className="text-sm font-bold text-slate-800">
                          {department.name}
                        </p>

                        <p className="mt-1 text-[11px] text-slate-400">
                          {department.code || "Department"}
                        </p>
                      </div>
                    </div>

                    <span className="w-fit rounded-xl bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700">
                      {department._count?.employees ??
                        department.employees?.length ??
                        0}{" "}
                      Employees
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="border-t border-slate-100 px-6 py-12 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                  <Layers3 className="h-6 w-6" />
                </div>

                <p className="mt-4 text-sm font-bold text-slate-700">
                  No departments found
                </p>

                <p className="mt-1 text-xs text-slate-400">
                  No department records were returned for this branch.
                </p>
              </div>
            )}
          </section>

          {/* Employee directory */}
          <section className="overflow-hidden rounded-[24px] border border-slate-200/80 bg-white shadow-[0_3px_18px_rgba(15,23,42,0.035)]">
            <div className="flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center sm:p-7">
              <SectionHeading
                eyebrow="People directory"
                title="Employee details"
                description="Employees registered under this branch."
                icon={Users}
              />

              <span className="w-fit rounded-full border border-indigo-100 bg-indigo-50 px-4 py-2 text-xs font-bold text-indigo-700">
                {employeeCount} Employees
              </span>
            </div>

            {selectedBranch.employees?.length > 0 ? (
              <div className="border-t border-slate-100">
                <div className="hidden grid-cols-[minmax(200px,1.4fr)_minmax(130px,1fr)_minmax(130px,1fr)_120px] gap-4 bg-slate-50 px-7 py-3 sm:grid">
                  {["Employee", "Designation", "Department", "Joining date"].map(
                    (heading) => (
                      <p
                        key={heading}
                        className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400"
                      >
                        {heading}
                      </p>
                    )
                  )}
                </div>

                <div className="divide-y divide-slate-100">
                  {selectedBranch.employees.map((employee) => (
                    <div
                      key={employee.id}
                      className="grid grid-cols-1 gap-4 px-6 py-5 transition hover:bg-slate-50/70 sm:grid-cols-[minmax(200px,1.4fr)_minmax(130px,1fr)_minmax(130px,1fr)_120px] sm:items-center sm:px-7"
                    >
                      <div className="flex items-center gap-3">
                        {employee.profileImage ? (
                          <img
                            src={employee.profileImage}
                            alt={`${employee.firstName || ""} ${employee.lastName || ""}`}
                            className="h-11 w-11 rounded-xl object-cover ring-2 ring-slate-100"
                          />
                        ) : (
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-bold text-white shadow-sm">
                            {initials(
                              employee.firstName,
                              employee.lastName
                            )}
                          </div>
                        )}

                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-slate-800">
                            {employee.firstName} {employee.lastName || ""}
                          </p>

                          <p className="mt-1 text-[11px] font-semibold text-indigo-600">
                            {employee.employeeCode || "Employee"}
                          </p>

                          <p className="mt-1 truncate text-[11px] text-slate-400">
                            {employee.email || "Email not available"}
                          </p>
                        </div>
                      </div>

                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400 sm:hidden">
                          Designation
                        </p>

                        <p className="mt-1 text-xs font-semibold text-slate-700 sm:mt-0">
                          {employee.designation?.name ||
                            "Not assigned"}
                        </p>
                      </div>

                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400 sm:hidden">
                          Department
                        </p>

                        <p className="mt-1 text-xs font-semibold text-slate-700 sm:mt-0">
                          {employee.department?.name ||
                            "Not assigned"}
                        </p>
                      </div>

                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-wider text-slate-400 sm:hidden">
                          Joining date
                        </p>

                        <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-slate-600 sm:mt-0">
                          <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
                          {formatDate(employee.dateOfJoining)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="border-t border-slate-100 px-6 py-14 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <Users className="h-7 w-7" />
                </div>

                <p className="mt-4 text-sm font-bold text-slate-700">
                  No employees registered
                </p>

                <p className="mx-auto mt-1 max-w-sm text-xs leading-6 text-slate-400">
                  There are currently no employee records returned for this
                  branch.
                </p>
              </div>
            )}
          </section>
        </div>
      )}

      {detailsLoading && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/35 p-5 backdrop-blur-[3px]">
          <div className="flex items-center gap-4 rounded-2xl border border-white/60 bg-white px-6 py-5 shadow-2xl">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50">
              <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            </div>

            <div>
              <p className="text-sm font-bold text-slate-800">
                Loading branch details
              </p>

              <p className="mt-1 text-xs text-slate-400">
                Fetching organization records...
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Organization;
