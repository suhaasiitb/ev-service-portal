import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useB2COperations } from "../hooks/useB2COperations";
import { useTechnicians } from "../hooks/useTechnicians";
import { useTechnicianAttendance } from "../hooks/useTechnicianAttendance";
import TicketDetailDrawer from "../components/b2c/TicketDetailDrawer";
import {
  formatCurrencyINR,
  formatDateShort,
  formatElapsedTimer,
} from "../utils/b2cHelpers";

export default function DashboardPage() {
  const navigate = useNavigate();
  const {
    openTickets,
    openStats,
    historicalStats,
    revenueStats,
    subscriptionStats,
    loading: opsLoading,
    syncingDispatch,
    syncAutoDispatch,
  } = useB2COperations();

  const { technicians, loading: techLoading } = useTechnicians();
  const { pendingCount: pendingAttendanceCount } = useTechnicianAttendance(null);

  const [selectedTicket, setSelectedTicket] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Sort open tickets: ASAP first, then In Progress / Assigned / Queue, then reported_at desc
  const priorityQueue = [...openTickets]
    .sort((a, b) => {
      if (a.isExpress !== b.isExpress) return a.isExpress ? -1 : 1;
      const stageOrder = { confirmed: 0, assigned: 1, in_progress: 2 };
      const diff = (stageOrder[a.tracking_stage] ?? 9) - (stageOrder[b.tracking_stage] ?? 9);
      if (diff !== 0) return diff;
      return new Date(b.reported_at || 0) - new Date(a.reported_at || 0);
    })
    .slice(0, 6);

  const loggedTodayTechs = technicians.filter((t) => t.has_logged_today);
  const onJobTechsCount = technicians.filter((t) => t.is_on_job).length;
  const activeShiftTechsCount = loggedTodayTechs.filter(
    (t) =>
      !t.today_attendance?.check_out_time &&
      t.today_attendance?.approval_status !== "rejected"
  ).length;

  const stageBadge = {
    confirmed: "bg-amber-50 text-amber-800 border-amber-200",
    assigned: "bg-sky-50 text-sky-800 border-sky-200",
    in_progress: "bg-teal-50 text-teal-800 border-teal-200",
  };
  const stageLabel = {
    confirmed: "Waiting Queue",
    assigned: "Assigned (En Route)",
    in_progress: "In Progress",
  };

  return (
    <div className="space-y-6">
      {/* Top Action Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            Operations Overview
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Real-time snapshot of doorstep B2C bookings, subscriptions, and field technicians.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={syncAutoDispatch}
            disabled={syncingDispatch}
            className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:bg-teal-400 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
          >
            {syncingDispatch ? "Syncing Dispatch..." : "⚡ Sync Auto-Dispatch"}
          </button>
          <button
            onClick={() => navigate("/live-tickets")}
            className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-200 text-xs font-bold shadow-sm transition-colors cursor-pointer"
          >
            Open Live Tracker →
          </button>
        </div>
      </div>

      {/* 3 Primary Executive KPI Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Card 1: Open B2C Tickets */}
        <div className="bg-white rounded-2xl border border-slate-200 border-l-4 border-l-teal-600 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Open B2C Tickets
              </span>
              {openStats.expressOpenCount > 0 && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                  ⚡ {openStats.expressOpenCount} ASAP Express
                </span>
              )}
            </div>
            <div className="text-4xl font-extrabold text-slate-900 mt-2">
              {opsLoading ? "-" : openStats.total}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 mt-4 pt-4 border-t border-slate-100 text-center">
            <div className="bg-amber-50/70 rounded-lg p-2 border border-amber-100">
              <div className="text-lg font-bold text-amber-700">
                {opsLoading ? "-" : openStats.unassignedCount}
              </div>
              <div className="text-[11px] font-medium text-amber-800">Queue</div>
            </div>
            <div className="bg-sky-50/70 rounded-lg p-2 border border-sky-100">
              <div className="text-lg font-bold text-sky-700">
                {opsLoading ? "-" : openStats.assignedCount}
              </div>
              <div className="text-[11px] font-medium text-sky-800">Assigned</div>
            </div>
            <div className="bg-teal-50/70 rounded-lg p-2 border border-teal-100">
              <div className="text-lg font-bold text-teal-700">
                {opsLoading ? "-" : openStats.inProgressCount}
              </div>
              <div className="text-[11px] font-medium text-teal-800">In Progress</div>
            </div>
          </div>
        </div>

        {/* Card 2: Historical Tickets & Revenue */}
        <div className="bg-white rounded-2xl border border-slate-200 border-l-4 border-l-slate-900 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Historical Tickets & Revenue
              </span>
              <button
                onClick={() => navigate("/historical-tickets")}
                className="text-[11px] font-bold text-teal-700 hover:underline"
              >
                Ledger →
              </button>
            </div>
            <div className="flex items-baseline gap-3 mt-2 flex-wrap">
              <span className="text-4xl font-extrabold text-slate-900">
                {opsLoading ? "-" : formatCurrencyINR(revenueStats.totalRevenue)}
              </span>
              <span className="text-xs font-semibold text-slate-500">
                ({historicalStats.closedCount} closed · {historicalStats.cancelledCount} cancelled)
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 mt-4 pt-4 border-t border-slate-100">
            <div className="bg-slate-50 rounded-lg p-2.5 border border-slate-200/70 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">Cash</span>
              <span className="text-sm font-bold text-slate-900">
                {opsLoading ? "-" : formatCurrencyINR(revenueStats.cashRevenue)}
              </span>
            </div>
            <div className="bg-teal-50/60 rounded-lg p-2.5 border border-teal-100 flex items-center justify-between">
              <span className="text-xs font-semibold text-teal-700">UPI</span>
              <span className="text-sm font-bold text-teal-800">
                {opsLoading ? "-" : formatCurrencyINR(revenueStats.upiRevenue)}
              </span>
            </div>
          </div>
        </div>

        {/* Card 3: Active Subscriptions */}
        <div className="bg-white rounded-2xl border border-slate-200 border-l-4 border-l-amber-500 p-5 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Active Subscriptions
              </span>
              <button
                onClick={() => navigate("/subscriptions")}
                className="text-[11px] font-bold text-teal-700 hover:underline"
              >
                View Members →
              </button>
            </div>
            <div className="text-4xl font-extrabold text-slate-900 mt-2">
              {opsLoading ? "-" : subscriptionStats.activeCount}
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-slate-600">
                Pending Payment Verification
              </div>
              <div className="text-[11px] text-slate-400">
                Awaiting admin proof upload & approval
              </div>
            </div>
            <div className="text-right">
              <button
                onClick={() => navigate("/subscriptions")}
                className="inline-flex items-center px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold transition-colors cursor-pointer"
              >
                {subscriptionStats.pendingVerificationCount || 0} pending (
                {formatCurrencyINR(subscriptionStats.pendingVerificationValue || 0)})
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Split Grid: On-Shift Field Force & Live Queue */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Field Technicians Snapshot */}
        <div className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                On-Shift Technicians Today
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeShiftTechsCount} active on shift · {onJobTechsCount} currently on a job
              </p>
            </div>
            <button
              onClick={() => navigate("/technicians")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                pendingAttendanceCount > 0
                  ? "bg-amber-100 text-amber-800 border border-amber-200 hover:bg-amber-200"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {pendingAttendanceCount > 0
                ? `${pendingAttendanceCount} Geo-Approvals`
                : "Manage Team →"}
            </button>
          </div>

          <div className="divide-y divide-slate-100 flex-1">
            {techLoading ? (
              <div className="p-8 text-center text-sm text-slate-400">
                Loading field technicians...
              </div>
            ) : technicians.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                No technicians registered.
              </div>
            ) : (
              technicians.slice(0, 8).map((tech) => {
                const isPendingGeo =
                  tech.today_attendance?.approval_status === "pending";
                const isRejected =
                  tech.today_attendance?.approval_status === "rejected";
                const checkedOut = Boolean(tech.today_attendance?.check_out_time);

                return (
                  <div
                    key={tech.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-slate-900 truncate">
                          {tech.name || "Unnamed Technician"}
                        </span>
                        {tech.has_logged_today && !checkedOut && !isRejected && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              isPendingGeo
                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                : "bg-emerald-50 text-emerald-700 border-emerald-200"
                            }`}
                          >
                            {isPendingGeo ? "Geo Review" : "On Shift"}
                          </span>
                        )}
                        {checkedOut && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600">
                            Ended
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5 flex items-center gap-2 flex-wrap">
                        <span>📍 {tech.station?.name || "Unassigned Station"}</span>
                        <span>•</span>
                        <span>{tech.completed_jobs_today_count || 0} done today</span>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      {tech.is_on_job ? (
                        <div className="inline-flex flex-col items-end">
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-50 text-teal-700 border border-teal-200">
                            🔧 {tech.current_job?.ticket_no || "Active"}
                          </span>
                          {tech.current_job?.started_at && (
                            <span className="text-[11px] font-mono font-semibold text-teal-600 mt-0.5">
                              {formatElapsedTimer(tech.current_job.started_at, nowMs)}
                            </span>
                          )}
                        </div>
                      ) : tech.assigned_open_ticket ? (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-50 text-sky-700 border border-sky-200">
                          🛵 En Route: {tech.assigned_open_ticket.ticket_no}
                        </span>
                      ) : tech.has_logged_today && !checkedOut ? (
                        <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                          Idle • Ready
                        </span>
                      ) : (
                        <span className="text-xs text-slate-400">Off Duty</span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Active B2C Queue Preview */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Active B2C Queue Preview
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Click any booking to inspect customer address, vehicle, or dispatch logs.
              </p>
            </div>
            <button
              onClick={() => navigate("/live-tickets")}
              className="text-xs font-bold text-teal-700 hover:underline"
            >
              View All ({openStats.total}) →
            </button>
          </div>

          {opsLoading ? (
            <div className="p-10 text-center text-sm text-slate-400">
              Loading active queue...
            </div>
          ) : priorityQueue.length === 0 ? (
            <div className="p-12 text-center">
              <div className="text-3xl mb-2">✅</div>
              <p className="text-sm font-bold text-slate-800">
                All B2C Bookings Cleared
              </p>
              <p className="text-xs text-slate-500 mt-1">
                No open doorstep tickets are currently waiting.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
                  <tr>
                    <th className="px-4 py-3">Ticket</th>
                    <th className="px-4 py-3">Service & Slot</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Stage</th>
                    <th className="px-4 py-3">Technician</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {priorityQueue.map((t) => (
                    <tr
                      key={t.id}
                      onClick={() => setSelectedTicket(t)}
                      className="hover:bg-teal-50/30 transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900">
                          {t.ticket_no}
                        </div>
                        {t.isExpress && (
                          <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                            ⚡ ASAP
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900">
                          {t.service_name || "Service"}
                        </div>
                        <div className="text-xs text-slate-500">
                          {formatDateShort(t.scheduled_date)} · {t.scheduled_slot || "-"}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-medium text-slate-900">
                          {t.customer?.full_name || "Customer"}
                        </div>
                        <div className="text-xs font-mono text-slate-500">
                          {t.customer?.phone_number || t.contact || "-"}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            stageBadge[t.tracking_stage] || stageBadge.confirmed
                          }`}
                        >
                          {stageLabel[t.tracking_stage] || "Open"}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs">
                        {t.assignedTech ? (
                          <span className="font-semibold text-slate-800">
                            {t.assignedTech.name}
                          </span>
                        ) : (
                          <span className="text-amber-700 font-semibold">
                            Waiting Dispatch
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
      </div>

      <TicketDetailDrawer
        ticket={selectedTicket}
        open={Boolean(selectedTicket)}
        onClose={() => setSelectedTicket(null)}
      />
    </div>
  );
}
