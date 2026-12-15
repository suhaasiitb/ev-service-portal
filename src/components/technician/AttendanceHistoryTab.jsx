import { useState } from "react";
import {
  getTechnicianShift,
  evaluateCheckInAdherence,
  evaluateShiftDuration,
} from "../../utils/technicianShifts";

export default function AttendanceHistoryTab({ attendance, onViewDetails }) {
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const today = new Date().toISOString().split("T")[0];
  const todayRecords = attendance.filter((r) => r.date === today);
  const presentTodayCount = todayRecords.length;

  const filteredRecords = attendance.filter((r) => {
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      const matchesName = r.technician?.name?.toLowerCase().includes(query);
      const matchesPhone = r.technician?.phone?.includes(query);
      const matchesStation = r.station?.name?.toLowerCase().includes(query);
      if (!matchesName && !matchesPhone && !matchesStation) return false;
    }

    if (statusFilter !== "all") {
      const overallStatus =
        r.approval_status === "rejected" ||
        r.check_out_approval_status === "rejected"
          ? "rejected"
          : r.approval_status === "pending" ||
              r.check_out_approval_status === "pending"
            ? "pending"
            : "approved";

      if (statusFilter !== overallStatus) return false;
    }

    return true;
  });

  const getStatusBadge = (status, checkoutStatus) => {
    if (status === "rejected" || checkoutStatus === "rejected") {
      return (
        <span className="bg-rose-100 text-rose-700 px-2 py-1 rounded text-xs font-bold border border-rose-200">
          Disapproved
        </span>
      );
    }
    if (status === "pending" || checkoutStatus === "pending") {
      return (
        <span className="bg-amber-100 text-amber-800 px-2 py-1 rounded text-xs font-bold border border-amber-200">
          Pending
        </span>
      );
    }
    if (
      status === "approved" &&
      (!checkoutStatus || checkoutStatus === "approved")
    ) {
      return (
        <span className="bg-emerald-100 text-emerald-700 px-2 py-1 rounded text-xs font-bold border border-emerald-200">
          Approved
        </span>
      );
    }
    return (
      <span className="bg-slate-100 text-slate-600 px-2 py-1 rounded text-xs font-bold">
        Unknown
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
          <div className="text-sm font-semibold text-slate-500 mb-1">
            Total Logged Today
          </div>
          <div className="text-3xl font-extrabold text-slate-900">
            {presentTodayCount}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-4 border-b border-slate-200 bg-slate-50 flex flex-wrap gap-3 items-center">
          <input
            type="text"
            placeholder="🔍 Search technician, phone, or station..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="px-4 py-2 border border-slate-300 rounded-xl text-sm w-72 focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
          />

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
          >
            <option value="all">All Statuses</option>
            <option value="approved">Approved</option>
            <option value="pending">Pending</option>
            <option value="rejected">Disapproved</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-6 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Technician
                </th>
                <th className="px-4 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Station
                </th>
                <th className="px-4 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Date
                </th>
                <th className="px-4 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Check-In
                </th>
                <th className="px-4 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Check-Out
                </th>
                <th className="px-4 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Shift Adherence (10h)
                </th>
                <th className="px-4 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3.5 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-6 py-12 text-center text-slate-500"
                  >
                    No attendance records found matching filters.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((record) => {
                  const assignedShift =
                    record.shift_timing ||
                    getTechnicianShift(record.technician);
                  const adherence = record.check_in_time
                    ? evaluateCheckInAdherence(
                        record.check_in_time,
                        assignedShift,
                        record.date
                      )
                    : null;
                  const duration = record.check_in_time
                    ? evaluateShiftDuration(
                        record.check_in_time,
                        record.check_out_time
                      )
                    : null;

                  return (
                    <tr
                      key={record.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-slate-900 flex items-center justify-center text-white font-bold shrink-0 text-xs">
                            {record.technician?.name?.charAt(0) || "T"}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-900 text-sm">
                              {record.technician?.name || "Unknown"}
                            </div>
                            <div className="text-xs font-mono text-slate-500">
                              {record.technician?.phone || "-"}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-xs font-medium text-slate-700">
                        {record.station?.name || "Unassigned"}
                      </td>
                      <td className="px-4 py-4 text-sm font-medium text-slate-900 whitespace-nowrap">
                        {record.date}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-slate-900">
                          {record.check_in_time
                            ? new Date(record.check_in_time).toLocaleTimeString(
                                [],
                                { hour: "2-digit", minute: "2-digit" }
                              )
                            : "-"}
                        </div>
                        {record.distance_from_station != null && (
                          <div className="text-xs text-slate-500">
                            {Math.round(record.distance_from_station)}m away
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-slate-900">
                          {record.check_out_time
                            ? new Date(
                                record.check_out_time
                              ).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : "Not checked out"}
                        </div>
                        {record.check_out_distance != null && (
                          <div className="text-xs text-slate-500">
                            {Math.round(record.check_out_distance)}m away
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <div className="space-y-1">
                          {adherence && (
                            <div>
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold border ${adherence.badgeClass}`}
                              >
                                {adherence.isCompliant ? "✓" : "⚠️"}{" "}
                                {adherence.label}
                              </span>
                            </div>
                          )}
                          {duration && (
                            <div>
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold border ${duration.badgeClass}`}
                              >
                                ⏱️ {duration.statusLabel}
                              </span>
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        {getStatusBadge(
                          record.approval_status,
                          record.check_out_approval_status
                        )}
                      </td>
                      <td className="px-6 py-4 text-right whitespace-nowrap">
                        <button
                          onClick={() => onViewDetails(record)}
                          className="text-teal-700 hover:text-teal-900 text-xs font-bold bg-teal-50 hover:bg-teal-100 border border-teal-200 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                        >
                          View Details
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
    </div>
  );
}
