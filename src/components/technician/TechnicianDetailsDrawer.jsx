import {
  getTechnicianShift,
  evaluateCheckInAdherence,
  evaluateShiftDuration,
} from "../../utils/technicianShifts";

export default function TechnicianDetailsDrawer({ open, onClose, record }) {
  if (!open || !record) return null;

  const assigned = record.shift_timing || getTechnicianShift(record.technician);
  const adherence = record.check_in_time
    ? evaluateCheckInAdherence(record.check_in_time, assigned, record.date)
    : null;
  const duration = record.check_in_time
    ? evaluateShiftDuration(record.check_in_time, record.check_out_time)
    : null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative w-full max-w-xl h-full bg-white shadow-2xl flex flex-col">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between shrink-0 bg-slate-900 text-white">
          <div>
            <h2 className="text-xl font-bold">Shift & Geo-Location Details</h2>
            <p className="text-sm text-slate-300 mt-1">{record.date}</p>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center transition-colors"
          >
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-8">
          {/* Technician Profile */}
          <div className="flex items-center gap-4 p-4 bg-teal-50/60 rounded-2xl border border-teal-200">
            <div className="w-14 h-14 bg-slate-900 rounded-full text-white flex items-center justify-center text-xl font-bold">
              {record.technician?.name?.charAt(0) || "T"}
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-lg">
                {record.technician?.name || "Unknown"}
              </h3>
              <p className="text-sm text-slate-600 font-mono">
                📞 {record.technician?.phone || "No phone"}
              </p>
              <p className="text-sm text-slate-600">
                ✉️ {record.technician?.email || "No email"}
              </p>
            </div>
          </div>

          {/* Shift Overview */}
          <div>
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">
              Shift & Station Geo-Fence
            </h4>
            <div className="grid grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500 font-bold mb-1">
                  Assigned Station
                </div>
                <div className="font-semibold text-slate-900">
                  {record.station?.name || "Unassigned"}
                </div>
              </div>
              <div className="border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500 font-bold mb-1">
                  Assigned Shift (10 hrs)
                </div>
                <div className="font-semibold text-slate-900">{assigned}</div>
              </div>
              <div className="border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500 font-bold mb-1">
                  Login Adherence (±30m Window)
                </div>
                <div>
                  {adherence ? (
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold border ${adherence.badgeClass}`}
                    >
                      {adherence.isCompliant ? "✓" : "⚠️"} {adherence.label}
                    </span>
                  ) : (
                    <span className="text-slate-400">-</span>
                  )}
                </div>
              </div>
              <div className="border border-slate-200 rounded-xl p-4">
                <div className="text-xs text-slate-500 font-bold mb-1">
                  10-Hour Shift Progress
                </div>
                <div>
                  {duration ? (
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-bold border ${duration.badgeClass}`}
                    >
                      ⏱️ {duration.statusLabel}
                    </span>
                  ) : (
                    <span className="text-slate-400">-</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Check-In Log */}
          <div>
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center justify-between">
              <span>Check-In Log</span>
              {record.approval_status === "rejected" ? (
                <span className="text-xs bg-rose-100 text-rose-700 px-2 py-1 rounded">
                  Disapproved
                </span>
              ) : record.approval_status === "approved" ? (
                <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-1 rounded">
                  Approved
                </span>
              ) : (
                <span className="text-xs bg-amber-100 text-amber-800 px-2 py-1 rounded">
                  Pending Review
                </span>
              )}
            </h4>
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
              <div className="p-4 grid grid-cols-2 gap-4 bg-slate-50 border-b border-slate-100">
                <div>
                  <div className="text-xs text-slate-500 mb-1">Time</div>
                  <div className="font-semibold text-slate-900 text-sm">
                    {record.check_in_time
                      ? new Date(record.check_in_time).toLocaleString()
                      : "-"}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 mb-1">
                    Distance from Station
                  </div>
                  <div className="font-semibold text-slate-900 text-sm">
                    {record.distance_from_station != null
                      ? `${Math.round(record.distance_from_station)} meters`
                      : "-"}
                  </div>
                  {record.latitude != null && record.longitude != null && (
                    <a
                      href={`https://www.google.com/maps?q=${record.latitude},${record.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] font-bold text-teal-700 hover:underline"
                    >
                      View GPS Pin ↗
                    </a>
                  )}
                </div>
              </div>
              {record.selfie_url && (
                <div className="p-4 bg-slate-100">
                  <div className="text-xs text-slate-500 font-bold mb-2">
                    Check-in Selfie Proof
                  </div>
                  <img
                    src={record.selfie_url}
                    alt="Check-in Selfie"
                    className="w-full h-64 object-cover rounded-xl border border-slate-300"
                  />
                </div>
              )}
              {record.approval_status === "rejected" &&
                record.rejection_reason && (
                  <div className="p-4 bg-rose-50 border-t border-rose-100">
                    <div className="text-xs text-rose-800 font-bold mb-1">
                      Rejection Reason:
                    </div>
                    <div className="text-sm text-rose-700">
                      {record.rejection_reason}
                    </div>
                  </div>
                )}
            </div>
          </div>

          {/* Check-Out Log */}
          <div>
            <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4 flex items-center justify-between">
              <span>Check-Out Log</span>
              {record.check_out_approval_status === "rejected" ? (
                <span className="text-xs bg-rose-100 text-rose-700 px-2 py-1 rounded">
                  Disapproved
                </span>
              ) : record.check_out_approval_status === "approved" ? (
                <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-1 rounded">
                  Approved
                </span>
              ) : null}
            </h4>
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
              <div className="p-4 grid grid-cols-2 gap-4 bg-slate-50 border-b border-slate-100">
                <div>
                  <div className="text-xs text-slate-500 mb-1">Time</div>
                  <div className="font-semibold text-slate-900 text-sm">
                    {record.check_out_time
                      ? new Date(record.check_out_time).toLocaleString()
                      : "Not checked out yet"}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500 mb-1">
                    Distance from Station
                  </div>
                  <div className="font-semibold text-slate-900 text-sm">
                    {record.check_out_distance != null
                      ? `${Math.round(record.check_out_distance)} meters`
                      : "-"}
                  </div>
                </div>
              </div>
              {record.check_out_selfie_url && (
                <div className="p-4 bg-slate-100">
                  <div className="text-xs text-slate-500 font-bold mb-2">
                    Check-out Selfie Proof
                  </div>
                  <img
                    src={record.check_out_selfie_url}
                    alt="Check-out Selfie"
                    className="w-full h-64 object-cover rounded-xl border border-slate-300"
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
