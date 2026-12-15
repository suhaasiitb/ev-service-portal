import { Fragment, useMemo, useState } from "react";
import { useSubscriptions } from "../hooks/useSubscriptions";
import {
  formatCurrencyINR,
  formatDateShort,
  formatDateTime,
} from "../utils/b2cHelpers";

export default function SubscriptionsPage() {
  const { subscriptions, summary, loading } = useSubscriptions();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [planFilter, setPlanFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [expandedSubIds, setExpandedSubIds] = useState({});

  const uniquePlanNames = useMemo(() => {
    const names = new Set();
    subscriptions.forEach((s) => {
      if (s.plan_name) names.add(s.plan_name);
    });
    return Array.from(names);
  }, [subscriptions]);

  const filtered = useMemo(() => {
    return subscriptions.filter((sub) => {
      if (statusFilter !== "all" && sub.effectiveStatus !== statusFilter) {
        return false;
      }
      if (planFilter !== "all" && sub.plan_name !== planFilter) {
        return false;
      }
      if (paymentFilter !== "all" && sub.payment_status !== paymentFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = [
          sub.customer?.full_name,
          sub.customer?.phone_number,
          sub.plan_name,
          sub.plan_slug,
          sub.collector?.name,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [subscriptions, statusFilter, planFilter, paymentFilter, search]);

  const toggleExpand = (subId) => {
    setExpandedSubIds((prev) => ({ ...prev, [subId]: !prev[subId] }));
  };

  const statusBadge = {
    active: "bg-emerald-50 text-emerald-700 border-emerald-200",
    expired: "bg-slate-100 text-slate-600 border-slate-200",
    cancelled: "bg-rose-50 text-rose-700 border-rose-200",
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
          Subscriptions & Care Members
        </h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Track active care plans, 1st-visit fee collection, remaining quotas, and redemption history.
        </p>
      </div>

      {/* KPI Summary Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            Active Members
          </div>
          <div className="text-2xl font-extrabold text-teal-700 mt-1">
            {loading ? "-" : summary.activeCount}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            Pending 1st-Visit Fee
          </div>
          <div className="text-2xl font-extrabold text-amber-600 mt-1">
            {loading ? "-" : summary.pendingFirstVisitCount}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            {formatCurrencyINR(summary.pendingFirstVisitValue)} to collect
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            Collected Plan Revenue
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {loading ? "-" : formatCurrencyINR(summary.collectedRevenue)}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            Cash {formatCurrencyINR(summary.cashRevenue)} · UPI{" "}
            {formatCurrencyINR(summary.upiRevenue)}
          </div>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            Service Redemptions
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {loading ? "-" : summary.totalRedemptionsCount}
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="🔍 Search member name, phone, plan..."
          className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="expired">Expired</option>
          <option value="cancelled">Cancelled</option>
        </select>

        <select
          value={planFilter}
          onChange={(e) => setPlanFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
        >
          <option value="all">All Plans</option>
          {uniquePlanNames.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>

        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
        >
          <option value="all">All Payment Statuses</option>
          <option value="pending">Pending 1st-Visit</option>
          <option value="paid">Paid</option>
        </select>
      </div>

      {/* Subscriptions Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">
            Loading subscriptions...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-14 text-center">
            <div className="text-4xl mb-2">🪪</div>
            <p className="font-bold text-slate-800">No subscriptions found</p>
            <p className="text-xs text-slate-500 mt-1">
              Customer memberships activated in Repair Now will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">Member</th>
                  <th className="px-4 py-3.5">Plan</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Validity</th>
                  <th className="px-4 py-3.5">Service Quotas</th>
                  <th className="px-4 py-3.5">Payment & Collection</th>
                  <th className="px-4 py-3.5 text-center">Redemptions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((sub) => {
                  const isExpanded = Boolean(expandedSubIds[sub.id]);
                  const hasGeneralQuota = Number(sub.general_service_total || 0) > 0;
                  const hasWashQuota = Number(sub.washing_total || 0) > 0;
                  const hasFinitePuncture = Number(sub.puncture_total || 0) > 0;

                  return (
                    <Fragment key={sub.id}>
                      <tr className="hover:bg-slate-50/70 transition-colors align-top">
                        {/* Member */}
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="font-semibold text-slate-900">
                            {sub.customer?.full_name || "Customer"}
                          </div>
                          <div className="text-xs font-mono text-slate-500 mt-0.5">
                            {sub.customer?.phone_number || "-"}
                          </div>
                        </td>

                        {/* Plan */}
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="font-bold text-slate-900">
                            {sub.plan_name}
                          </div>
                          <div className="text-xs font-semibold text-teal-700 mt-0.5">
                            {formatCurrencyINR(sub.price_inr)}
                          </div>
                        </td>

                        {/* Status */}
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold capitalize border ${
                              statusBadge[sub.effectiveStatus] || statusBadge.expired
                            }`}
                          >
                            {sub.effectiveStatus}
                          </span>
                          {sub.effectiveStatus === "active" && (
                            <div className="text-[11px] font-semibold text-teal-700 mt-1">
                              {sub.daysRemaining}d left
                            </div>
                          )}
                        </td>

                        {/* Validity */}
                        <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-600">
                          <div>{formatDateShort(sub.starts_at)}</div>
                          <div className="text-slate-400">
                            to {formatDateShort(sub.expires_at)}
                          </div>
                        </td>

                        {/* Quotas */}
                        <td className="px-4 py-3.5">
                          <div className="flex flex-wrap gap-1.5 max-w-[260px]">
                            {hasWashQuota && (
                              <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-sky-50 text-sky-800 border border-sky-200">
                                Wash: {sub.washing_used}/{sub.washing_total}
                              </span>
                            )}
                            {sub.puncture_unlimited ? (
                              <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-teal-50 text-teal-800 border border-teal-200">
                                Puncture: ∞ ({sub.puncture_used} used)
                              </span>
                            ) : hasFinitePuncture ? (
                              <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-teal-50 text-teal-800 border border-teal-200">
                                Puncture: {sub.puncture_used}/{sub.puncture_total}
                              </span>
                            ) : null}
                            {hasGeneralQuota && (
                              <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200">
                                General: {sub.general_service_used}/
                                {sub.general_service_total}
                              </span>
                            )}
                          </div>
                        </td>

                        {/* Payment Status */}
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          {sub.payment_status === "paid" ? (
                            <div className="space-y-0.5">
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-50 text-teal-700 border border-teal-200">
                                ✓ Paid{" "}
                                {sub.collection_method
                                  ? `(${sub.collection_method.toUpperCase()})`
                                  : ""}
                              </span>
                              {sub.collector?.name && (
                                <div className="text-[11px] text-slate-500">
                                  By {sub.collector.name}
                                </div>
                              )}
                            </div>
                          ) : sub.payment_status === "cancelled" ? (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                              Cancelled
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                              Pending 1st-Visit Fee
                            </span>
                          )}
                        </td>

                        {/* Expand Redemptions */}
                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                          <button
                            onClick={() => toggleExpand(sub.id)}
                            className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                          >
                            {sub.redemptions.length} Redemptions{" "}
                            {isExpanded ? "▴" : "▾"}
                          </button>
                        </td>
                      </tr>

                      {/* Expanded Redemptions Row */}
                      {isExpanded && (
                        <tr className="bg-slate-50/80">
                          <td colSpan={7} className="px-6 py-4">
                            <div className="bg-white rounded-xl border border-slate-200 p-4">
                              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2.5">
                                Redemption History ({sub.redemptions.length})
                              </div>
                              {sub.redemptions.length === 0 ? (
                                <p className="text-xs text-slate-400 italic">
                                  No services redeemed on this subscription yet.
                                </p>
                              ) : (
                                <table className="w-full text-left text-xs border-collapse">
                                  <thead>
                                    <tr className="border-b border-slate-200 text-slate-500">
                                      <th className="py-2 pr-4">Ticket No</th>
                                      <th className="py-2 pr-4">Service</th>
                                      <th className="py-2 pr-4">Status</th>
                                      <th className="py-2 pr-4">Redeemed At</th>
                                      <th className="py-2">Refunded At</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100">
                                    {sub.redemptions.map((r) => (
                                      <tr key={r.id}>
                                        <td className="py-2 pr-4 font-mono font-bold text-slate-900">
                                          {r.ticket_no}
                                        </td>
                                        <td className="py-2 pr-4 font-semibold text-slate-800">
                                          {r.service_name}
                                        </td>
                                        <td className="py-2 pr-4">
                                          <span
                                            className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] border ${
                                              r.status === "refunded"
                                                ? "bg-amber-50 text-amber-800 border-amber-200"
                                                : "bg-teal-50 text-teal-700 border-teal-200"
                                            }`}
                                          >
                                            {r.status}
                                          </span>
                                        </td>
                                        <td className="py-2 pr-4 text-slate-600">
                                          {formatDateTime(r.redeemed_at)}
                                        </td>
                                        <td className="py-2 text-slate-500">
                                          {r.refunded_at
                                            ? formatDateTime(r.refunded_at)
                                            : "-"}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
