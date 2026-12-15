import {
  getTechnicianShift,
  evaluateCheckInAdherence,
  evaluateShiftDuration,
} from "../../utils/technicianShifts";

export default function PendingApprovalsTab({
  attendance,
  onApprove,
  onReject,
  onViewDetails,
}) {
  const pendingRecords = attendance.filter(
    (r) =>
      r.approval_status === "pending" ||
      r.check_out_approval_status === "pending"
  );

  const today = new Date().toISOString().split("T")[0];
  const todayRecords = attendance.filter((r) => r.date === today);

  const pendingCount = pendingRecords.length;
  const approvedTodayCount = todayRecords.filter(
    (r) => r.approval_status === "approved"
  ).length;
  const disapprovedTodayCount = todayRecords.filter(
    (r) => r.approval_status === "rejected"
  ).length;

  return (
    <div className="space-y-6">
      {/* Top Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-amber-50 rounded-xl shadow-sm border border-amber-200 p-5">
          <div className="text-sm font-semibold text-amber-800 mb-1 flex items-center gap-2">
            Pending Geo Approvals
            {pendingCount > 0 && (
              <span className="bg-amber-500 text-slate-950 text-[10px] px-2 py-0.5 rounded-full font-bold">
                {pendingCount}
              </span>
            )}
          </div>
          <div className="text-3xl font-extrabold text-amber-700">
            {pendingCount}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
          <div className="text-sm font-semibold text-slate-500 mb-1">
            Approved Shifts (Today)
          </div>
          <div className="text-3xl font-extrabold text-emerald-600">
            {approvedTodayCount}
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
          <div className="text-sm font-semibold text-slate-500 mb-1">
            Disapproved Shifts (Today)
          </div>
          <div className="text-3xl font-extrabold text-rose-600">
            {disapprovedTodayCount}
          </div>
        </div>
      </div>

      {/* Empty State or Cards */}
      {pendingRecords.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
          <div className="text-4xl mb-3">🎉</div>
          <h3 className="text-xl font-bold text-slate-900 mb-1.5">
            All Caught Up!
          </h3>
          <p className="text-sm text-slate-500">
            There are no out-of-station attendance requests waiting for manager approval.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {pendingRecords.map((record) => {
            const isCheckInPending = record.approval_status === "pending";
            const isCheckOutPending =
              record.check_out_approval_status === "pending";
            const isHandlingCheckOut = !isCheckInPending && isCheckOutPending;

            const timeString = isHandlingCheckOut
              ? record.check_out_time
              : record.check_in_time;
            const distance = isHandlingCheckOut
              ? record.check_out_distance
              : record.distance_from_station;
            const selfieUrl = isHandlingCheckOut
              ? record.check_out_selfie_url
              : record.selfie_url;

            const assignedShift =
              record.shift_timing || getTechnicianShift(record.technician);
            const adherence =
              !isHandlingCheckOut && record.check_in_time
                ? evaluateCheckInAdherence(
                    record.check_in_time,
                    assignedShift,
                    record.date
                  )
                : null;
            const duration =
              isHandlingCheckOut && record.check_in_time
                ? evaluateShiftDuration(
                    record.check_in_time,
                    record.check_out_time
                  )
                : null;

            return (
              <div
                key={`${record.id}-${isHandlingCheckOut ? "out" : "in"}`}
                className="bg-white rounded-2xl shadow-sm border border-amber-200 overflow-hidden flex flex-col relative"
              >
                <div className="absolute top-4 right-4 bg-amber-100 text-amber-800 text-[10px] font-bold px-2.5 py-1 rounded-full border border-amber-200">
                  Requires Approval
                </div>

                <div className="p-5 border-b border-slate-100 bg-slate-50/70">
                  <h3 className="text-base font-bold text-slate-900 pr-24">
                    {record.technician?.name || "Unknown Technician"}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 font-mono">
                    📞 {record.technician?.phone || "No phone"}
                  </p>
                </div>

                <div className="p-5 flex-1 space-y-4">
                  <div className="flex gap-4 items-start">
                    <div
                      className="w-24 h-24 rounded-xl bg-slate-100 overflow-hidden shrink-0 border border-slate-200 cursor-pointer relative group"
                      onClick={() => onViewDetails(record)}
                    >
                      {selfieUrl ? (
                        <img
                          src={selfieUrl}
                          alt="Selfie"
                          className="w-full h-full object-cover transition-transform group-hover:scale-105"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-3xl text-slate-400">
                          👤
                        </div>
                      )}
                      <div className="absolute inset-0 bg-slate-900/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-xs font-bold">
                        View
                      </div>
                    </div>

                    <div className="min-w-0">
                      <div className="text-[10px] font-bold text-teal-700 uppercase tracking-widest mb-1">
                        {isHandlingCheckOut ? "Check-Out Log" : "Check-In Log"}
                      </div>
                      <p className="text-sm font-semibold text-slate-900 mb-2">
                        {new Date(timeString).toLocaleString("en-IN", {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </p>

                      <div className="bg-rose-50 text-rose-700 px-3 py-1.5 rounded-lg text-xs font-medium border border-rose-200 inline-block">
                        <span className="font-bold">
                          ⚠️ {distance ? `${Math.round(distance)}m` : "Unknown"}
                        </span>{" "}
                        away from {record.station?.name || "Assigned Station"}
                      </div>

                      <div className="mt-2 space-y-1">
                        <div className="text-[11px] text-slate-500 font-medium">
                          Shift:{" "}
                          <span className="font-bold text-slate-800">
                            {assignedShift}
                          </span>
                        </div>
                        {adherence && (
                          <div>
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border ${adherence.badgeClass}`}
                            >
                              {adherence.isCompliant ? "✓" : "⚠️"} {adherence.label}
                            </span>
                          </div>
                        )}
                        {duration && (
                          <div>
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold border ${duration.badgeClass}`}
                            >
                              ⏱️ {duration.statusLabel}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-slate-50 border-t border-slate-100 grid grid-cols-2 gap-3">
                  <button
                    onClick={() => onApprove(record, isHandlingCheckOut)}
                    className="w-full bg-teal-600 hover:bg-teal-700 text-white font-bold py-2.5 rounded-xl text-sm transition-colors shadow-sm cursor-pointer"
                  >
                    Approve
                  </button>
                  <button
                    onClick={() => onReject(record, isHandlingCheckOut)}
                    className="w-full bg-rose-100 hover:bg-rose-200 text-rose-700 font-bold py-2.5 rounded-xl text-sm transition-colors cursor-pointer"
                  >
                    Disapprove
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
