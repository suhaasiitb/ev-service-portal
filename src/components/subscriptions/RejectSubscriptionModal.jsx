import { useEffect, useState } from "react";
import { formatCurrencyINR } from "../../utils/b2cHelpers";

const QUICK_REASONS = [
  "Payment not received",
  "Invalid or unreadable screenshot",
  "Amount mismatch",
  "Duplicate subscription request",
];

export default function RejectSubscriptionModal({
  subscription,
  open,
  onClose,
  onReject,
}) {
  const [reason, setReason] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) {
      setReason("");
      setErrorMsg("");
      setSubmitting(false);
    }
  }, [open, subscription?.id]);

  if (!open || !subscription) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!reason.trim()) {
      setErrorMsg("Please enter a rejection reason.");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");
    const res = await onReject({
      subscriptionId: subscription.id,
      reason: reason.trim(),
    });
    setSubmitting(false);

    if (res?.success) {
      onClose();
    } else {
      setErrorMsg(res?.error || "Failed to reject subscription.");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
        onClick={() => !submitting && onClose()}
      />

      <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden">
        <div className="px-6 py-4 bg-rose-50 border-b border-rose-100 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-rose-900">
              Reject Subscription Request
            </h3>
            <p className="text-xs text-rose-700 mt-0.5">
              {subscription.customer?.full_name || "Customer"} ·{" "}
              {subscription.plan_name} ({formatCurrencyINR(subscription.price_inr)})
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-rose-100 hover:bg-rose-200 text-rose-700 flex items-center justify-center font-bold"
          >
            ✕
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {errorMsg}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Quick Reasons
            </label>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_REASONS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setReason(preset)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold cursor-pointer"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Rejection Reason <span className="text-rose-500">*</span>
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Payment not received / Invalid screenshot"
              required
              className="w-full border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm h-28 resize-none focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-rose-400 text-white text-xs font-bold shadow-sm cursor-pointer"
            >
              {submitting ? "Rejecting..." : "Reject Subscription"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
