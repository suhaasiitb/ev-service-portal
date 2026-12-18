import { useMemo, useState } from "react";
import { useOutletContext } from "react-router-dom";
import TicketDetailDrawer from "../components/b2c/TicketDetailDrawer";
import {
  formatCurrencyINR,
  formatDateTime,
  formatServiceDuration,
  getLocalTodayStr,
} from "../utils/b2cHelpers";

const ITEMS_PER_PAGE = 15;

export default function HistoricalTicketsPage() {
  const { b2cOps } = useOutletContext();
  const { historicalTickets, loading } = b2cOps;

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [serviceFilter, setServiceFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [selectedTicket, setSelectedTicket] = useState(null);

  const serviceOptions = useMemo(() => {
    const map = new Map();
    historicalTickets.forEach((t) => {
      if (t.service_slug || t.service_name) {
        const key = t.service_slug || t.service_name;
        map.set(key, t.service_name || key);
      }
    });
    return Array.from(map.entries());
  }, [historicalTickets]);

  const applyPreset = (daysBack) => {
    const today = getLocalTodayStr();
    if (daysBack === null) {
      setDateFrom("");
      setDateTo("");
    } else if (daysBack === 0) {
      setDateFrom(today);
      setDateTo(today);
    } else {
      const d = new Date(`${today}T00:00:00`);
      d.setDate(d.getDate() - daysBack);
      setDateFrom(d.toLocaleDateString("en-CA"));
      setDateTo(today);
    }
    setPage(1);
  };

  const filtered = useMemo(() => {
    return historicalTickets.filter((t) => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;

      if (serviceFilter !== "all") {
        const key = t.service_slug || t.service_name;
        if (key !== serviceFilter) return false;
      }

      if (paymentFilter !== "all") {
        const method =
          t.payment?.collection_method ||
          (t.covered_by_subscription ? "subscription_covered" : "");
        if (method !== paymentFilter) return false;
      }

      if (dateFrom || dateTo) {
        const refIso = t.closed_at || t.cancelled_at || t.reported_at;
        if (!refIso) return false;
        const d = new Date(refIso);
        const localDate = !Number.isNaN(d.getTime())
          ? d.toLocaleDateString("en-CA")
          : String(refIso).slice(0, 10);
        if (dateFrom && localDate < dateFrom) return false;
        if (dateTo && localDate > dateTo) return false;
      }

      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = [
          t.ticket_no,
          t.service_name,
          t.customer?.full_name,
          t.customer?.phone_number,
          t.contact,
          t.vehicleInfo.title,
          t.vehicleInfo.regNumber,
          t.closedByTech?.name,
          t.resolution_notes,
          t.cancellation_reason,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [
    historicalTickets,
    statusFilter,
    serviceFilter,
    paymentFilter,
    dateFrom,
    dateTo,
    search,
  ]);

  const metrics = useMemo(() => {
    let closed = 0;
    let cancelled = 0;
    let revenue = 0;
    let cash = 0;
    let upi = 0;

    filtered.forEach((t) => {
      if (t.status === "cancelled") {
        cancelled += 1;
        return;
      }
      closed += 1;
      const amt = Number(t.payment?.final_amount ?? t.cost_charged ?? 0);
      if (!Number.isNaN(amt) && amt > 0) {
        revenue += amt;
        const m = (t.payment?.collection_method || "").toLowerCase();
        if (m === "upi") upi += amt;
        else if (m === "cash" || !t.covered_by_subscription) cash += amt;
      }
    });

    return { closed, cancelled, revenue, cash, upi };
  }, [filtered]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ITEMS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  const methodPill = (t) => {
    if (t.status === "cancelled") return null;
    const method =
      t.payment?.collection_method ||
      (t.covered_by_subscription ? "subscription_covered" : null);

    if (method === "upi") {
      return (
        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
          UPI
        </span>
      );
    }
    if (method === "cash") {
      return (
        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-slate-100 text-slate-800 border border-slate-200">
          Cash
        </span>
      );
    }
    if (method === "subscription_covered") {
      return (
        <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
          Plan Covered
        </span>
      );
    }
    return <span className="text-xs text-slate-400">-</span>;
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
          Historical B2C Tickets
        </h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Completed and cancelled doorstep service ledger with collection breakdown.
        </p>
      </div>

      {/* Summary Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500 uppercase">Closed Jobs</div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-1">
            {metrics.closed}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500 uppercase">Cancelled</div>
          <div className="text-2xl font-extrabold text-rose-600 mt-1">
            {metrics.cancelled}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            Ticket Revenue
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {formatCurrencyINR(metrics.revenue)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            Cash vs UPI
          </div>
          <div className="text-sm font-bold text-slate-800 mt-2">
            {formatCurrencyINR(metrics.cash)} <span className="text-slate-400">/</span>{" "}
            <span className="text-teal-700">{formatCurrencyINR(metrics.upi)}</span>
          </div>
        </div>
      </div>

      {/* Filters Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="🔍 Search ticket #, customer, vehicle, tech..."
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          />

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            <option value="all">All Statuses</option>
            <option value="closed">Closed Only</option>
            <option value="cancelled">Cancelled Only</option>
          </select>

          <select
            value={serviceFilter}
            onChange={(e) => {
              setServiceFilter(e.target.value);
              setPage(1);
            }}
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            <option value="all">All Services</option>
            {serviceOptions.map(([slug, name]) => (
              <option key={slug} value={slug}>
                {name}
              </option>
            ))}
          </select>

          <select
            value={paymentFilter}
            onChange={(e) => {
              setPaymentFilter(e.target.value);
              setPage(1);
            }}
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            <option value="all">All Payment Methods</option>
            <option value="cash">Cash</option>
            <option value="upi">UPI</option>
            <option value="subscription_covered">Subscription Covered</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-slate-600">Date Range:</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-medium"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-medium"
            />
            <button
              onClick={() => applyPreset(0)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
            >
              Today
            </button>
            <button
              onClick={() => applyPreset(7)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
            >
              7D
            </button>
            <button
              onClick={() => applyPreset(30)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold cursor-pointer"
            >
              30D
            </button>
            {(dateFrom || dateTo) && (
              <button
                onClick={() => applyPreset(null)}
                className="px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

          <div className="text-xs text-slate-500 font-medium">
            Showing {filtered.length} record(s)
          </div>
        </div>
      </div>

      {/* Historical Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">
            Loading historical B2C tickets...
          </div>
        ) : pageItems.length === 0 ? (
          <div className="p-14 text-center">
            <div className="text-4xl mb-2">🗂️</div>
            <p className="font-bold text-slate-800">No historical tickets found</p>
            <p className="text-xs text-slate-500 mt-1">
              Try adjusting your status, date range, or search criteria.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">Ticket</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Service</th>
                  <th className="px-4 py-3.5">Customer</th>
                  <th className="px-4 py-3.5">Vehicle</th>
                  <th className="px-4 py-3.5">Closed By</th>
                  <th className="px-4 py-3.5">Completed / Cancelled</th>
                  <th className="px-4 py-3.5">Duration</th>
                  <th className="px-4 py-3.5">Cost & Method</th>
                  <th className="px-4 py-3.5">Notes / Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pageItems.map((t) => {
                  const amount = Number(
                    t.payment?.final_amount ?? t.cost_charged ?? 0
                  );
                  const noteText =
                    t.status === "cancelled"
                      ? t.cancellation_reason || "Cancelled by customer"
                      : t.resolution_notes || "-";

                  return (
                    <tr
                      key={t.id}
                      onClick={() => setSelectedTicket(t)}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer align-top"
                    >
                      <td className="px-4 py-3.5 font-mono font-bold text-slate-900 whitespace-nowrap">
                        {t.ticket_no || "-"}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {t.status === "closed" ? (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            Closed
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            Cancelled
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-slate-900 whitespace-nowrap">
                        {t.service_name || "-"}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="font-medium text-slate-900">
                          {t.customer?.full_name || "Customer"}
                        </div>
                        <div className="text-xs font-mono text-slate-500">
                          {t.customer?.phone_number || t.contact || "-"}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-xs">
                        <div className="font-medium text-slate-900">
                          {t.vehicleInfo.title}
                        </div>
                        <div className="font-mono text-slate-500">
                          {t.vehicleInfo.regNumber}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-xs font-semibold text-slate-800">
                        {t.status === "closed"
                          ? t.closedByTech?.name || t.assignedTech?.name || "-"
                          : "-"}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-600">
                        {formatDateTime(
                          t.status === "cancelled" ? t.cancelled_at : t.closed_at
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-xs font-semibold text-slate-700">
                        {t.status === "closed"
                          ? formatServiceDuration(
                              t.service_duration,
                              t.completedJob?.started_at || t.reported_at,
                              t.closed_at
                            )
                          : "-"}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {t.status === "closed" ? (
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900">
                              {formatCurrencyINR(amount)}
                            </span>
                            {methodPill(t)}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">-</span>
                        )}
                      </td>
                      <td
                        className="px-4 py-3.5 text-xs text-slate-600 max-w-[220px] truncate"
                        title={noteText}
                      >
                        {noteText}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs">
            <span className="text-slate-600 font-medium">
              Page {safePage} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white disabled:opacity-50 font-semibold text-slate-700"
              >
                Prev
              </button>
              <button
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white disabled:opacity-50 font-semibold text-slate-700"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      <TicketDetailDrawer
        ticket={selectedTicket}
        open={Boolean(selectedTicket)}
        onClose={() => setSelectedTicket(null)}
      />
    </div>
  );
}
