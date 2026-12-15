import { useState } from "react";
import { STANDARD_SHIFTS, DEFAULT_SHIFT } from "../../utils/technicianShifts";
import { formatCurrencyINR } from "../../utils/b2cHelpers";

function getElapsedTime(startedAt) {
  if (!startedAt) return "";
  const start = new Date(startedAt);
  const now = new Date();
  const diffMs = now - start;
  if (diffMs < 0) return "0m";

  const diffMins = Math.floor(diffMs / (1000 * 60));
  const hours = Math.floor(diffMins / 60);
  const mins = diffMins % 60;
  return hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;
}

export default function TechnicianRosterTab({
  technicians,
  stations,
  loading,
  updatingId,
  updatingShiftId,
  updatingPhoneId,
  addingTechnician,
  selectedDate,
  onDateChange,
  onUpdateStation,
  onUpdateShift,
  onUpdatePhone,
  onAddTechnician,
}) {
  const localToday = new Date().toLocaleDateString("en-CA");
  const isSelectedToday = !selectedDate || selectedDate === localToday;

  const formatDateDisplay = (dateStr) => {
    if (!dateStr || dateStr === localToday) return "Today";
    const d = new Date(dateStr + "T00:00:00");
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const handlePrevDay = () => {
    if (!onDateChange) return;
    const current = selectedDate || localToday;
    const d = new Date(current + "T00:00:00");
    d.setDate(d.getDate() - 1);
    onDateChange(d.toLocaleDateString("en-CA"));
  };

  const handleNextDay = () => {
    if (!onDateChange) return;
    const current = selectedDate || localToday;
    const d = new Date(current + "T00:00:00");
    d.setDate(d.getDate() + 1);
    onDateChange(d.toLocaleDateString("en-CA"));
  };

  const handleTodayReset = () => {
    if (onDateChange) onDateChange(localToday);
  };

  const [searchQuery, setSearchQuery] = useState("");
  const [configModalTech, setConfigModalTech] = useState(null);
  const [phoneInput, setPhoneInput] = useState("");
  const [phoneFeedback, setPhoneFeedback] = useState({ type: "", msg: "" });
  const [jobsModalTech, setJobsModalTech] = useState(null);
  const [saveFeedback, setSaveFeedback] = useState({});
  const [shiftSaveFeedback, setShiftSaveFeedback] = useState({});

  // Add Technician modal state
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newTechName, setNewTechName] = useState("");
  const [newTechPhone, setNewTechPhone] = useState("");
  const [newTechStationId, setNewTechStationId] = useState("");
  const [newTechShift, setNewTechShift] = useState(DEFAULT_SHIFT);
  const [addError, setAddError] = useState("");

  const openConfigModal = (tech) => {
    setConfigModalTech(tech);
    setPhoneInput(tech.phone || "");
    setPhoneFeedback({ type: "", msg: "" });
  };

  const handleStationChange = async (techId, newStationId) => {
    const res = await onUpdateStation(techId, newStationId);
    if (res.success) {
      setSaveFeedback((prev) => ({ ...prev, [techId]: "success" }));
      setTimeout(() => {
        setSaveFeedback((prev) => {
          const copy = { ...prev };
          delete copy[techId];
          return copy;
        });
      }, 2500);
    } else {
      setSaveFeedback((prev) => ({ ...prev, [techId]: "error" }));
      alert("Failed to update station: " + res.error);
    }
  };

  const handleShiftChange = async (techId, newShift) => {
    if (!onUpdateShift) return;
    const res = await onUpdateShift(techId, newShift);
    if (res.success) {
      setShiftSaveFeedback((prev) => ({ ...prev, [techId]: "success" }));
      setTimeout(() => {
        setShiftSaveFeedback((prev) => {
          const copy = { ...prev };
          delete copy[techId];
          return copy;
        });
      }, 2500);
    } else {
      setShiftSaveFeedback((prev) => ({ ...prev, [techId]: "error" }));
      alert("Failed to update shift timing: " + res.error);
    }
  };

  const handlePhoneSave = async () => {
    if (!configModalTech || !onUpdatePhone) return;
    setPhoneFeedback({ type: "", msg: "" });
    const res = await onUpdatePhone(configModalTech.id, phoneInput);
    if (res.success) {
      setConfigModalTech((prev) => (prev ? { ...prev, phone: res.phone } : prev));
      setPhoneInput(res.phone);
      setPhoneFeedback({
        type: "success",
        msg: "✓ Phone saved & synced for Twilio SMS OTP login!",
      });
    } else {
      setPhoneFeedback({ type: "error", msg: res.error || "Failed to save phone" });
    }
  };

  const handleCreateTechnician = async (e) => {
    e.preventDefault();
    setAddError("");
    if (!onAddTechnician) return;

    const res = await onAddTechnician({
      name: newTechName,
      phone: newTechPhone,
      station_id: newTechStationId,
      shift_timing: newTechShift,
    });

    if (res.success) {
      setAddModalOpen(false);
      setNewTechName("");
      setNewTechPhone("");
      setNewTechStationId("");
      setNewTechShift(DEFAULT_SHIFT);
    } else {
      setAddError(res.error || "Could not add technician.");
    }
  };

  const filteredTechnicians = technicians.filter((tech) => {
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const matchesName = tech.name?.toLowerCase().includes(query);
      const matchesEmail = tech.email?.toLowerCase().includes(query);
      const matchesPhone = tech.phone?.includes(query);
      const matchesStation = tech.station?.name?.toLowerCase().includes(query);
      if (!matchesName && !matchesEmail && !matchesPhone && !matchesStation) {
        return false;
      }
    }
    return true;
  });

  const totalCount = technicians.length;
  const onJobCount = technicians.filter((t) => t.is_on_job).length;
  const loggedTodayCount = technicians.filter((t) => t.has_logged_today).length;
  const notLoggedTodayCount = totalCount - loggedTodayCount;
  const totalCompletedJobs = technicians.reduce(
    (sum, t) => sum + (t.completed_jobs_today_count || 0),
    0
  );

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm text-slate-500 font-medium">
        Loading technicians roster...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Quick Stats Bar */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between shadow-sm">
          <div>
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total Technicians
            </div>
            <div className="text-2xl font-extrabold text-slate-900 mt-1">
              {totalCount}
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-lg">
            👨‍🔧
          </div>
        </div>

        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center justify-between shadow-sm">
          <div>
            <div className="text-xs font-semibold text-emerald-700 uppercase tracking-wider">
              {isSelectedToday ? "Logged Today" : "Present on Date"}
            </div>
            <div className="text-2xl font-extrabold text-emerald-700 mt-1">
              {loggedTodayCount}
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-lg">
            ✅
          </div>
        </div>

        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-center justify-between shadow-sm">
          <div>
            <div className="text-xs font-semibold text-rose-700 uppercase tracking-wider">
              {isSelectedToday ? "Not Logged Today" : "Absent on Date"}
            </div>
            <div className="text-2xl font-extrabold text-rose-700 mt-1">
              {notLoggedTodayCount}
            </div>
          </div>
          <div className="w-10 h-10 rounded-lg bg-rose-100 text-rose-700 flex items-center justify-center font-bold text-lg">
            ⏳
          </div>
        </div>

        {isSelectedToday ? (
          <div className="bg-teal-50 border border-teal-200 rounded-xl p-4 flex items-center justify-between shadow-sm">
            <div>
              <div className="text-xs font-semibold text-teal-700 uppercase tracking-wider">
                Active on B2C Job
              </div>
              <div className="text-2xl font-extrabold text-teal-700 mt-1">
                {onJobCount}
              </div>
            </div>
            <div className="w-10 h-10 rounded-lg bg-teal-100 text-teal-700 flex items-center justify-center font-bold text-lg">
              ⚡
            </div>
          </div>
        ) : (
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex items-center justify-between shadow-sm text-white">
            <div>
              <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                B2C Jobs Done
              </div>
              <div className="text-2xl font-extrabold text-white mt-1">
                {totalCompletedJobs}
              </div>
            </div>
            <div className="w-10 h-10 rounded-lg bg-teal-600 text-white flex items-center justify-center font-bold text-lg">
              🛠️
            </div>
          </div>
        )}
      </div>

      {/* Table Container */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        {/* Search, Date Filter & Add Technician */}
        <div className="p-4 border-b border-slate-200 bg-slate-50/60 flex flex-col lg:flex-row gap-4 items-center justify-between">
          <div className="flex flex-1 flex-wrap gap-3 items-center w-full lg:w-auto">
            <input
              type="text"
              placeholder="🔍 Search technician name, phone, station..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="px-4 py-2 border border-slate-300 rounded-xl text-sm w-full md:w-72 focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
            />

            {/* Date Filter Controls */}
            <div className="flex items-center gap-1 bg-white border border-slate-300 rounded-xl px-2.5 py-1.5 shadow-sm">
              <span className="text-sm mr-1">📅</span>
              <button
                type="button"
                onClick={handlePrevDay}
                className="w-6 h-6 rounded flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 text-xs font-bold transition-colors cursor-pointer"
                title="Previous Day"
              >
                ◀
              </button>
              <input
                type="date"
                value={selectedDate || localToday}
                onChange={(e) => onDateChange && onDateChange(e.target.value)}
                className="text-xs font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer"
              />
              <button
                type="button"
                onClick={handleNextDay}
                className="w-6 h-6 rounded flex items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 text-xs font-bold transition-colors cursor-pointer"
                title="Next Day"
              >
                ▶
              </button>
              {!isSelectedToday && (
                <button
                  type="button"
                  onClick={handleTodayReset}
                  className="ml-1.5 px-2 py-0.5 bg-teal-50 hover:bg-teal-100 text-teal-700 border border-teal-200 rounded text-[11px] font-bold transition-colors cursor-pointer"
                  title="Reset to Today"
                >
                  Today
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 w-full lg:w-auto justify-between lg:justify-end">
            <div className="text-xs text-slate-500 font-medium">
              Showing {filteredTechnicians.length} of {totalCount}
            </div>
            <button
              onClick={() => setAddModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
            >
              + Add Technician
            </button>
          </div>
        </div>

        {/* Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider text-left">
                  Technician & Station
                </th>
                <th className="px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider text-center">
                  {isSelectedToday
                    ? "Today's Attendance"
                    : `Attendance (${formatDateDisplay(selectedDate)})`}
                </th>
                <th className="px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider text-center">
                  Shift Tracking
                </th>
                <th className="px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider text-center">
                  {isSelectedToday ? "Live B2C Status" : "Work Status"}
                </th>
                <th className="px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider text-center">
                  {isSelectedToday
                    ? "B2C Jobs Done Today"
                    : `B2C Jobs Done (${formatDateDisplay(selectedDate)})`}
                </th>
                <th className="px-4 py-3.5 text-xs font-semibold text-slate-500 uppercase tracking-wider text-center">
                  Manage
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTechnicians.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-12 text-center text-slate-500 font-medium"
                  >
                    No technicians found matching filters.
                  </td>
                </tr>
              ) : (
                filteredTechnicians.map((tech) => {
                  const attStatus = tech.today_attendance?.approval_status;

                  return (
                    <tr
                      key={tech.id}
                      className="hover:bg-teal-50/20 transition-colors"
                    >
                      {/* Technician Name, Mobile & Assigned Station */}
                      <td className="px-6 py-4 align-middle">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-slate-900 text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-sm">
                            {tech.name?.charAt(0)?.toUpperCase() || "T"}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 text-sm flex items-center gap-2 flex-wrap">
                              <span>{tech.name || "Unnamed Technician"}</span>
                              {tech.phone ? (
                                <span className="font-mono text-[11px] font-semibold text-slate-600 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                                  📱 {tech.phone}
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                  Missing OTP Phone
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-1 text-xs text-slate-500 flex-wrap">
                              <span
                                className={`inline-flex items-center font-medium ${
                                  tech.station ? "text-slate-700" : "text-amber-700"
                                }`}
                              >
                                📍 {tech.station?.name || "No Station Assigned"}
                              </span>
                              <span className="text-slate-300">•</span>
                              <span className="inline-flex items-center text-slate-500 font-mono text-[11px]">
                                ⏰{" "}
                                {tech.assigned_shift
                                  ? tech.assigned_shift.replace(" - ", "–")
                                  : DEFAULT_SHIFT}
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Attendance Column */}
                      <td className="px-4 py-4 text-center align-middle">
                        <div className="flex flex-col items-center justify-center gap-1">
                          {tech.has_logged_today ? (
                            <>
                              {attStatus === "pending" ? (
                                <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                                  <span className="w-2 h-2 rounded-full bg-amber-500" />
                                  Pending Geo-Approval
                                </span>
                              ) : attStatus === "rejected" ? (
                                <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                                  Disapproved
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                                  {isSelectedToday ? "Logged In" : "Present"}
                                </span>
                              )}
                              {tech.today_attendance?.check_in_time && (
                                <span className="text-[11px] text-slate-500 font-medium">
                                  at{" "}
                                  {new Date(
                                    tech.today_attendance.check_in_time
                                  ).toLocaleTimeString([], {
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                  {tech.today_attendance.distance_from_station != null
                                    ? ` (${Math.round(
                                        tech.today_attendance.distance_from_station
                                      )}m)`
                                    : ""}
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-600 border border-rose-200">
                              <span className="w-2 h-2 rounded-full bg-rose-500" />
                              {isSelectedToday ? "Not Logged" : "Absent"}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Shift Tracking */}
                      <td className="px-4 py-4 text-center align-middle">
                        <div className="flex flex-col items-center justify-center gap-1.5">
                          {tech.has_logged_today ? (
                            <>
                              {tech.check_in_adherence && (
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${tech.check_in_adherence.badgeClass}`}
                                >
                                  <span>
                                    {tech.check_in_adherence.isCompliant ? "✓" : "⚠️"}
                                  </span>
                                  <span>{tech.check_in_adherence.label}</span>
                                </span>
                              )}
                              {tech.shift_duration && (
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${tech.shift_duration.badgeClass}`}
                                >
                                  <span>⏱️</span>
                                  <span>{tech.shift_duration.statusLabel}</span>
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="text-xs text-slate-400 font-medium italic">
                              {isSelectedToday ? "Pending Login" : "No Attendance"}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Live B2C Job Status */}
                      <td className="px-4 py-4 text-center align-middle">
                        <div className="flex flex-col items-center justify-center gap-1">
                          {isSelectedToday ? (
                            tech.is_on_job ? (
                              <>
                                <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold bg-teal-50 text-teal-800 border border-teal-200">
                                  <span className="w-2 h-2 rounded-full bg-teal-600 animate-pulse" />
                                  On Job ({tech.current_job?.ticket_no || "B2C"})
                                </span>
                                {tech.current_job?.started_at && (
                                  <span className="text-[11px] text-teal-700 font-medium">
                                    ⏱ Active for{" "}
                                    {getElapsedTime(tech.current_job.started_at)}
                                  </span>
                                )}
                              </>
                            ) : tech.assigned_open_ticket ? (
                              <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200">
                                <span className="w-2 h-2 rounded-full bg-sky-500" />
                                En Route ({tech.assigned_open_ticket.ticket_no})
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                                <span className="w-2 h-2 rounded-full bg-slate-400" />
                                Idle
                              </span>
                            )
                          ) : tech.completed_jobs_today_count > 0 ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              Completed {tech.completed_jobs_today_count} B2C{" "}
                              {tech.completed_jobs_today_count === 1 ? "job" : "jobs"}
                            </span>
                          ) : tech.has_logged_today ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200">
                              Present
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-500 border border-slate-200">
                              Absent
                            </span>
                          )}
                        </div>
                      </td>

                      {/* B2C Jobs Done Today */}
                      <td className="px-4 py-4 text-center align-middle">
                        <div className="flex items-center justify-center">
                          <button
                            onClick={() => setJobsModalTech(tech)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                              (tech.completed_jobs_today_count || 0) > 0
                                ? "bg-teal-50 text-teal-800 border border-teal-200 hover:bg-teal-100"
                                : "bg-slate-50 text-slate-500 border border-slate-200 hover:bg-slate-100"
                            }`}
                          >
                            <span>🛠️</span>
                            <span>
                              {tech.completed_jobs_today_count || 0}{" "}
                              {tech.completed_jobs_today_count === 1 ? "job" : "jobs"}{" "}
                              done
                            </span>
                            <span className="text-[10px] font-bold">↗</span>
                          </button>
                        </div>
                      </td>

                      {/* Manage Button */}
                      <td className="px-4 py-4 text-center align-middle">
                        <button
                          onClick={() => openConfigModal(tech)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white text-slate-700 hover:bg-teal-50 hover:text-teal-800 hover:border-teal-300 border border-slate-200 transition-all shadow-sm cursor-pointer"
                        >
                          <span>⚙️</span>
                          <span>Manage</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Manage Technician (Phone OTP, Station Geo-Fence, Shift Timing) */}
      {configModalTech && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setConfigModalTech(null)}
          />

          <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
            <div className="p-5 border-b border-slate-100 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-teal-600 text-white flex items-center justify-center font-bold text-base">
                  {configModalTech.name?.charAt(0)?.toUpperCase() || "T"}
                </div>
                <div>
                  <h3 className="font-bold text-white text-base">
                    {configModalTech.name || "Technician"}
                  </h3>
                  <p className="text-xs text-slate-300">
                    SMS OTP login phone, station geo-fence & shift
                  </p>
                </div>
              </div>
              <button
                onClick={() => setConfigModalTech(null)}
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-300"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Mobile Number (Twilio SMS OTP) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  📱 Mobile Number (SMS OTP App Login)
                </label>
                <div className="flex gap-2">
                  <input
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="10-digit mobile e.g. 9876543210"
                    className="flex-1 border border-slate-300 rounded-xl px-3.5 py-2 text-sm font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <button
                    type="button"
                    disabled={updatingPhoneId === configModalTech.id}
                    onClick={handlePhoneSave}
                    className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:bg-teal-400 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    {updatingPhoneId === configModalTech.id ? "Saving..." : "Save"}
                  </button>
                </div>
                {phoneFeedback.msg && (
                  <p
                    className={`text-xs font-semibold mt-1.5 ${
                      phoneFeedback.type === "success"
                        ? "text-emerald-700"
                        : "text-rose-600"
                    }`}
                  >
                    {phoneFeedback.msg}
                  </p>
                )}
              </div>

              {/* Assigned Station (Geo-Location Attendance) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  📍 Assigned Station (Attendance Geo-Fence)
                </label>
                <select
                  value={configModalTech.station_id || ""}
                  disabled={updatingId === configModalTech.id}
                  onChange={async (e) => {
                    const newStationId = e.target.value;
                    await handleStationChange(configModalTech.id, newStationId);
                    const matched = stations.find((s) => s.id === newStationId);
                    setConfigModalTech((prev) => ({
                      ...prev,
                      station_id: newStationId || null,
                      station: matched ? { ...matched } : null,
                    }));
                  }}
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
                >
                  <option value="">-- Unassigned --</option>
                  {stations.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name}
                    </option>
                  ))}
                </select>
                {saveFeedback[configModalTech.id] === "success" && (
                  <p className="text-xs text-emerald-700 font-bold mt-1.5">
                    ✓ Assigned station updated!
                  </p>
                )}
                <p className="text-[11px] text-slate-500 mt-1">
                  Attendance check-ins more than 150m from this station require manager approval.
                </p>
              </div>

              {/* Assigned Shift */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                  ⏰ Shift Timing (10 Hours)
                </label>
                <select
                  value={configModalTech.assigned_shift || DEFAULT_SHIFT}
                  disabled={updatingShiftId === configModalTech.id}
                  onChange={async (e) => {
                    const newShift = e.target.value;
                    await handleShiftChange(configModalTech.id, newShift);
                    setConfigModalTech((prev) => ({
                      ...prev,
                      assigned_shift: newShift,
                      shift_timing: newShift,
                    }));
                  }}
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-semibold bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
                >
                  {STANDARD_SHIFTS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
                {shiftSaveFeedback[configModalTech.id] === "success" && (
                  <p className="text-xs text-emerald-700 font-bold mt-1.5">
                    ✓ Shift timing updated!
                  </p>
                )}
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setConfigModalTech(null)}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-bold transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add New Technician */}
      {addModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setAddModalOpen(false)}
          />

          <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
            <div className="p-5 bg-slate-900 text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">Register B2C Technician</h3>
                <p className="text-xs text-slate-300 mt-0.5">
                  Enables immediate Twilio SMS OTP login in Repair Now Technician
                </p>
              </div>
              <button
                onClick={() => setAddModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateTechnician} className="p-6 space-y-4">
              {addError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {addError}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={newTechName}
                  onChange={(e) => setNewTechName(e.target.value)}
                  placeholder="e.g. Imran Shaikh"
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  10-Digit Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  value={newTechPhone}
                  onChange={(e) => setNewTechPhone(e.target.value)}
                  placeholder="e.g. 9876543210"
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Assigned Station (Geo-Fence) *
                </label>
                <select
                  required
                  value={newTechStationId}
                  onChange={(e) => setNewTechStationId(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  <option value="">-- Select Station --</option>
                  {stations.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Shift Timing
                </label>
                <select
                  value={newTechShift}
                  onChange={(e) => setNewTechShift(e.target.value)}
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  {STANDARD_SHIFTS.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addingTechnician}
                  className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:bg-teal-400 text-white text-xs font-bold shadow-sm cursor-pointer"
                >
                  {addingTechnician ? "Adding..." : "Register Technician"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: B2C Jobs Done Today */}
      {jobsModalTech && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm"
            onClick={() => setJobsModalTech(null)}
          />

          <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="p-5 border-b border-slate-100 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-teal-600 text-white flex items-center justify-center font-bold text-lg">
                  🛠️
                </div>
                <div>
                  <h3 className="font-bold text-white text-base flex items-center gap-2">
                    B2C Jobs Done: {jobsModalTech.name || "Technician"}
                    <span className="bg-teal-500/20 text-teal-200 border border-teal-400/30 text-xs px-2.5 py-0.5 rounded-full font-bold">
                      {jobsModalTech.completed_jobs_today_count || 0} Total
                    </span>
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Completed B2C bookings on {formatDateDisplay(selectedDate)}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setJobsModalTech(null)}
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-300"
              >
                ✕
              </button>
            </div>

            <div className="p-6 overflow-y-auto flex-1">
              {!jobsModalTech.completed_jobs_today ||
              jobsModalTech.completed_jobs_today.length === 0 ? (
                <div className="p-12 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  <div className="text-3xl mb-2">☕</div>
                  <p className="text-sm font-bold text-slate-700">
                    No B2C jobs completed on this date
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      <tr>
                        <th className="px-3 py-3 text-center w-12">#</th>
                        <th className="px-4 py-3">Ticket No</th>
                        <th className="px-4 py-3">Service</th>
                        <th className="px-4 py-3">Vehicle</th>
                        <th className="px-4 py-3 text-center">Duration</th>
                        <th className="px-4 py-3 text-right">Billing</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white text-xs">
                      {jobsModalTech.completed_jobs_today.map((job, idx) => (
                        <tr key={job.id || idx} className="hover:bg-slate-50/70">
                          <td className="px-3 py-3 text-center font-semibold text-slate-400">
                            {idx + 1}
                          </td>
                          <td className="px-4 py-3 font-mono font-bold text-slate-900">
                            {job.ticket_no}
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-800">
                            {job.service_name}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {job.vehicle_label}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200 font-semibold">
                              ⏱️ {job.duration || "-"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            {job.covered_by_subscription && job.cost_charged === 0 ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                                Plan Covered
                              </span>
                            ) : (
                              <span className="font-bold text-slate-900">
                                {formatCurrencyINR(job.cost_charged)}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setJobsModalTech(null)}
                className="px-5 py-2 bg-slate-900 hover:bg-black text-white rounded-xl text-sm font-bold transition-colors cursor-pointer"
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
