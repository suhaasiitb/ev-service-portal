import { Fragment, useMemo, useState } from "react";
import { useSubscriptions } from "../hooks/useSubscriptions";
import VerifySubscriptionModal from "../components/subscriptions/VerifySubscriptionModal";
import RejectSubscriptionModal from "../components/subscriptions/RejectSubscriptionModal";
import PaymentProofModal from "../components/subscriptions/PaymentProofModal";
import {
  formatCurrencyINR,
  formatDateShort,
  formatDateTime,
} from "../utils/b2cHelpers";

export default function SubscriptionsPage() {
  const {
    subscriptions,
    summary,
    loading,
    approveSubscription,
    rejectSubscription,
    getPaymentProofUrl,
  } = useSubscriptions();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [planFilter, setPlanFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [expandedSubIds, setExpandedSubIds] = useState({});

  const [verifySub, setVerifySub] = useState(null);
  const [rejectSub, setRejectSub] = useState(null);
  const [proofSub, setProofSub] = useState(null);
  const [feedbackMsg, setFeedbackMsg] = useState("");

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
          sub.payment_reference,
          sub.collector?.name,
          sub.verifier?.name,
          sub.verifier?.email,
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

  const handleApproveSubmit = async (payload) => {
    const res = await approveSubscription(payload);
    if (res.success) {
      setFeedbackMsg(
        "✅ Payment proof uploaded & 30-day subscription activated live!"
      );
      setTimeout(() => setFeedbackMsg(""), 5000);
    }
    return res;
  };

  const handleRejectSubmit = async (payload) => {
    const res = await rejectSubscription(payload);
    if (res.success) {
      setFeedbackMsg("Subscription request rejected.");
      setTimeout(() => setFeedbackMsg(""), 5000);
    }
    return res;
  };

  const statusBadge = {
    pending_verification: "bg-amber-50 text-amber-800 border-amber-200",
    active: "bg-emerald-50 text-emerald-700 border-emerald-200",
    expired: "bg-slate-100 text-slate-600 border-slate-200",
    cancelled: "bg-slate-100 text-slate-600 border-slate-200",
    rejected: "bg-rose-50 text-rose-700 border-rose-200",
  };

  const statusLabels = {
    pending_verification: "⏳ Pending Verification",
    active: "Active",
    expired: "Expired",
    cancelled: "Cancelled",
    rejected: "Rejected",
  };

  const formatCollectionMethod = (method) => {
    if (!method) return "";
    if (method === "upi") return "UPI";
    if (method === "cash") return "CASH";
    if (method === "bank_transfer") return "BANK TRANSFER";
    return method.toUpperCase();
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
          Subscriptions & Care Members
        </h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Verify payment proofs for incoming care plan requests, monitor active 30-day quotas, and inspect redemptions.
        </p>
      </div>

      {feedbackMsg && (
        <div className="px-4 py-3 rounded-xl bg-slate-900 text-white text-xs font-semibold flex items-center justify-between shadow-sm">
          <span>{feedbackMsg}</span>
          <button
            onClick={() => setFeedbackMsg("")}
            className="text-slate-400 hover:text-white font-bold ml-4"
          >
            ✕
          </button>
        </div>
      )}

      {/* KPI Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Pending Verification (Amber Alert Card) */}
        <button
          type="button"
          onClick={() =>
            setStatusFilter((prev) =>
              prev === "pending_verification" ? "all" : "pending_verification"
            )
          }
          className={`text-left rounded-xl border p-4 shadow-sm transition-all cursor-pointer ${
            summary.pendingVerificationCount > 0
              ? "bg-amber-50/90 border-amber-300 border-l-4 border-l-amber-500 hover:bg-amber-50"
              : "bg-white border-slate-200 border-l-4 border-l-amber-400 hover:bg-slate-50"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-amber-800 uppercase">
              Pending Verification
            </span>
            {statusFilter === "pending_verification" && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500 text-slate-950">
                Filtered
              </span>
            )}
          </div>
          <div className="text-2xl font-extrabold text-amber-700 mt-1">
            {loading ? "-" : summary.pendingVerificationCount}
          </div>
          <div className="text-xs text-amber-800/80 font-medium mt-0.5">
            {formatCurrencyINR(summary.pendingVerificationValue)} awaiting approval
          </div>
        </button>

        {/* Card 2: Active Members */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            Active Members
          </div>
          <div className="text-2xl font-extrabold text-teal-700 mt-1">
            {loading ? "-" : summary.activeCount}
          </div>
          <div className="text-xs text-slate-400 mt-0.5">
            30-day live care plans
          </div>
        </div>

        {/* Card 3: Collected Plan Revenue */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            Collected Plan Revenue
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {loading ? "-" : formatCurrencyINR(summary.collectedRevenue)}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            UPI {formatCurrencyINR(summary.upiRevenue)} · Cash{" "}
            {formatCurrencyINR(summary.cashRevenue)}
            {summary.bankTransferRevenue > 0
              ? ` · Bank ${formatCurrencyINR(summary.bankTransferRevenue)}`
              : ""}
          </div>
        </div>

        {/* Card 4: Service Redemptions */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            Service Redemptions
          </div>
          <div className="text-2xl font-extrabold text-slate-900 mt-1">
            {loading ? "-" : summary.totalRedemptionsCount}
          </div>
          <div className="text-xs text-slate-400 mt-0.5">
            Total covered visits used
          </div>
        </div>
      </div>

      {/* Quick Queue Pills & Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              statusFilter === "all"
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
            }`}
          >
            All ({summary.total})
          </button>

          <button
            type="button"
            onClick={() =>
              setStatusFilter((prev) =>
                prev === "pending_verification" ? "all" : "pending_verification"
              )
            }
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              statusFilter === "pending_verification"
                ? "bg-amber-500 text-slate-950 border-amber-500 shadow-sm"
                : "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
            }`}
          >
            <span>⏳ Pending Verification Only</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                statusFilter === "pending_verification"
                  ? "bg-slate-900 text-amber-300"
                  : "bg-amber-500 text-slate-950"
              }`}
            >
              {summary.pendingVerificationCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter("active")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              statusFilter === "active"
                ? "bg-teal-600 text-white border-teal-600"
                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
            }`}
          >
            Active ({summary.activeCount})
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter("rejected")}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              statusFilter === "rejected"
                ? "bg-rose-600 text-white border-rose-600"
                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
            }`}
          >
            Rejected ({summary.rejectedCount})
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="🔍 Search member, phone, plan, UTR, verifier..."
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
          />

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
          >
            <option value="all">All Statuses</option>
            <option value="pending_verification">Pending Verification</option>
            <option value="active">Active</option>
            <option value="expired">Expired</option>
            <option value="rejected">Rejected</option>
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
            <option value="pending_verification">Pending Verification</option>
            <option value="paid">Paid</option>
            <option value="rejected">Rejected</option>
            <option value="pending">Pending 1st-Visit</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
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
              Customer membership requests and active plans will appear here.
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
                  <th className="px-4 py-3.5">Payment & Verification</th>
                  <th className="px-4 py-3.5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((sub) => {
                  const isExpanded = Boolean(expandedSubIds[sub.id]);
                  const isPendingVerify =
                    sub.effectiveStatus === "pending_verification";
                  const hasGeneralQuota =
                    Number(sub.general_service_total || 0) > 0;
                  const hasWashQuota = Number(sub.washing_total || 0) > 0;
                  const hasFinitePuncture = Number(sub.puncture_total || 0) > 0;
                  const verifierName =
                    sub.verifier?.name ||
                    sub.verifier?.email ||
                    sub.collector?.name ||
                    null;

                  return (
                    <Fragment key={sub.id}>
                      <tr
                        className={`transition-colors align-top ${
                          isPendingVerify
                            ? "bg-amber-50/40 hover:bg-amber-50/75"
                            : "hover:bg-slate-50/70"
                        }`}
                      >
                        {/* Member */}
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="font-semibold text-slate-900">
                            {sub.customer?.full_name || "Customer"}
                          </div>
                          <div className="text-xs font-mono text-slate-500 mt-0.5">
                            {sub.customer?.phone_number || "-"}
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">
                            Req: {formatDateTime(sub.created_at)}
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
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                              statusBadge[sub.effectiveStatus] ||
                              statusBadge.expired
                            }`}
                          >
                            {statusLabels[sub.effectiveStatus] ||
                              sub.effectiveStatus}
                          </span>
                          {sub.effectiveStatus === "active" && (
                            <div className="text-[11px] font-semibold text-teal-700 mt-1">
                              {sub.daysRemaining}d left
                            </div>
                          )}
                        </td>

                        {/* Validity */}
                        <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-600">
                          {isPendingVerify ? (
                            <span className="text-amber-800 font-medium">
                              30 days on approval
                            </span>
                          ) : sub.effectiveStatus === "rejected" ||
                            (sub.effectiveStatus === "cancelled" &&
                              !sub.verified_at) ? (
                            <span className="text-slate-400 italic">
                              Not activated
                            </span>
                          ) : (
                            <>
                              <div>{formatDateShort(sub.starts_at)}</div>
                              <div className="text-slate-400">
                                to {formatDateShort(sub.expires_at)}
                              </div>
                            </>
                          )}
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

                        {/* Payment & Verification */}
                        <td className="px-4 py-3.5">
                          {sub.payment_status === "pending_verification" ? (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-200 whitespace-nowrap">
                              Awaiting Verification
                            </span>
                          ) : sub.payment_status === "paid" ? (
                            <div className="space-y-1">
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-teal-50 text-teal-700 border border-teal-200 whitespace-nowrap">
                                ✓ Paid{" "}
                                {sub.collection_method
                                  ? `(${formatCollectionMethod(
                                      sub.collection_method
                                    )})`
                                  : ""}
                              </span>
                              {sub.payment_reference && (
                                <div className="text-[11px] font-mono text-slate-600">
                                  Ref: {sub.payment_reference}
                                </div>
                              )}
                              {verifierName && (
                                <div className="text-[11px] text-slate-500">
                                  Verified by {verifierName}
                                  {sub.verified_at
                                    ? ` · ${formatDateShort(sub.verified_at)}`
                                    : ""}
                                </div>
                              )}
                            </div>
                          ) : sub.payment_status === "rejected" ? (
                            <div className="space-y-1 max-w-[220px]">
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                                Rejected
                              </span>
                              {sub.rejection_reason && (
                                <div
                                  className="text-[11px] text-rose-700 line-clamp-2"
                                  title={sub.rejection_reason}
                                >
                                  {sub.rejection_reason}
                                </div>
                              )}
                              {verifierName && (
                                <div className="text-[11px] text-slate-400">
                                  By {verifierName}
                                </div>
                              )}
                            </div>
                          ) : sub.payment_status === "cancelled" ? (
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-600 border border-slate-200">
                              Cancelled
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
                              Pending 1st-Visit Fee
                            </span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                          {isPendingVerify ? (
                            <div className="flex items-center justify-center gap-2">
                              <button
                                type="button"
                                onClick={() => setVerifySub(sub)}
                                className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
                              >
                                Verify & Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => setRejectSub(sub)}
                                className="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-colors cursor-pointer"
                              >
                                Reject
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-center gap-2">
                              {sub.payment_proof_path && (
                                <button
                                  type="button"
                                  onClick={() => setProofSub(sub)}
                                  className="px-3 py-1.5 rounded-lg bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-bold transition-colors cursor-pointer"
                                >
                                  🖼️ View Proof
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => toggleExpand(sub.id)}
                                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                              >
                                {sub.redemptions.length} Redemptions{" "}
                                {isExpanded ? "▴" : "▾"}
                              </button>
                            </div>
                          )}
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

      {/* Modals */}
      <VerifySubscriptionModal
        subscription={verifySub}
        open={Boolean(verifySub)}
        onClose={() => setVerifySub(null)}
        onApprove={handleApproveSubmit}
      />

      <RejectSubscriptionModal
        subscription={rejectSub}
        open={Boolean(rejectSub)}
        onClose={() => setRejectSub(null)}
        onReject={handleRejectSubmit}
      />

      <PaymentProofModal
        subscription={proofSub}
        open={Boolean(proofSub)}
        onClose={() => setProofSub(null)}
        getPaymentProofUrl={getPaymentProofUrl}
      />
    </div>
  );
}
