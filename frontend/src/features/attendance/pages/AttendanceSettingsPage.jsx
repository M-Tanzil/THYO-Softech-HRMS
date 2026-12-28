import { useEffect, useState } from "react";
import { Save, Timer, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import {
  getAttendanceConfirmationSettings,
  updateAttendanceConfirmationSettings,
} from "../api/attendanceSettingsApi";

export default function AttendanceSettingsPage() {
  const [intervalMinutes, setIntervalMinutes] = useState("30");
  const [responseWindowMinutes, setResponseWindowMinutes] = useState("5");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    getAttendanceConfirmationSettings()
      .then((settings) => {
        if (!active) return;
        setIntervalMinutes(String(settings.attendanceConfirmationIntervalMinutes ?? 30));
        setResponseWindowMinutes(String(settings.attendanceConfirmationResponseWindowMinutes ?? 5));
      })
      .catch((error) => toast.error(error.response?.data?.message || "Unable to load attendance settings"))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    try {
      await updateAttendanceConfirmationSettings({
        intervalMinutes: Number(intervalMinutes),
        responseWindowMinutes: Number(responseWindowMinutes),
      });
      toast.success("Company-wide attendance settings saved");
    } catch (error) {
      toast.error(error.response?.data?.message || "Unable to save attendance settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <p className="text-sm font-medium text-indigo-600">Administration</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Attendance Settings</h1>
        <p className="mt-1 text-sm text-slate-500">Configure activity confirmations for every employee and branch in your company.</p>
      </div>

      <form onSubmit={handleSave} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-start gap-3 border-b border-slate-100 pb-5">
          <div className="rounded-xl bg-indigo-50 p-3 text-indigo-600"><Timer size={22} /></div>
          <div>
            <h2 className="font-semibold text-slate-900">Activity confirmation schedule</h2>
            <p className="mt-1 text-sm text-slate-500">These settings apply company-wide, including employees working from the office or from home.</p>
          </div>
        </div>

        {loading ? <p className="py-8 text-sm text-slate-500">Loading settings…</p> : (
          <div className="grid gap-5 py-6 sm:grid-cols-2">
            <label className="space-y-2">
              <span className="text-sm font-medium text-slate-700">Confirmation interval (minutes)</span>
              <input type="number" min="5" max="240" required value={intervalMinutes} onChange={(e) => setIntervalMinutes(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
              <span className="block text-xs text-slate-500">How long after a response the next confirmation is scheduled.</span>
            </label>
            <label className="space-y-2">
              <span className="text-sm font-medium text-slate-700">Response window (minutes)</span>
              <input type="number" min="1" max="30" required value={responseWindowMinutes} onChange={(e) => setResponseWindowMinutes(e.target.value)} className="w-full rounded-xl border border-slate-300 px-3 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
              <span className="block text-xs text-slate-500">Time allowed to answer each confirmation.</span>
            </label>
          </div>
        )}

        <div className="mb-5 flex items-start gap-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
          <ShieldCheck size={19} className="mt-0.5 shrink-0" />
          <div><strong>Automatic review threshold: 2 consecutive missed confirmations.</strong><p className="mt-1 text-amber-800">A successful “Working” confirmation resets the consecutive missed count to zero. Two later consecutive misses mark attendance HALF_DAY and send it for review.</p></div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={loading || saving} className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"><Save size={17} />{saving ? "Saving…" : "Save settings"}</button>
        </div>
      </form>
    </div>
  );
}
