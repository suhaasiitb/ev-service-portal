import { useEffect, useState } from "react";
import { formatCurrencyINR, formatDateTime } from "../../utils/b2cHelpers";

export default function PaymentProofModal({
  subscription,
  open,
  onClose,
  getPaymentProofUrl,
}) {
  const [signedUrl, setSignedUrl] = useState(null);
  const [loadingUrl, setLoadingUrl] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    let active = true;

    async function loadProof() {
      if (!open || !subscription?.payment_proof_path) {
        if (active) {
          setSignedUrl(null);
          setErrorMsg("");
        }
        return;
      }

      setLoadingUrl(true);
      setErrorMsg("");
      const { url, error } = await getPaymentProofUrl(
        subscription.payment_proof_path
      );

      if (!active) return;
      setLoadingUrl(false);

      if (error || !url) {
        setErrorMsg(error || "Unable to generate signed URL for payment proof.");
        setSignedUrl(null);
      } else {
        setSignedUrl(url);
      }
    }

    loadProof();
    return () => {
      active = false;
    };
  }, [open, subscription?.payment_proof_path, getPaymentProofUrl]);

  if (!open || !subscription) return null;

  const verifierLabel =
    subscription.verifier?.name ||
    subscription.verifier?.email ||
    subscription.collector?.name ||
    "Operations Admin";

  const formatMethod = (method) => {
    if (!method) return "-";
    if (method === "upi") return "UPI";
    if (method === "cash") return "Cash";
    if (method === "bank_transfer") return "Bank Transfer";
    return method.toUpperCase();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-900/65 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div>
            <h3 className="text-base font-bold">Verified Payment Proof</h3>
            <p className="text-xs text-slate-300 mt-0.5">
              {subscription.customer?.full_name || "Customer"} ·{" "}
              {subscription.plan_name} ({formatCurrencyINR(subscription.price_inr)})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center font-bold"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* Proof Image */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
            {loadingUrl ? (
              <div className="p-14 text-center text-xs font-medium text-slate-500">
                Loading secure payment screenshot...
              </div>
            ) : errorMsg ? (
              <div className="p-8 text-center text-xs font-semibold text-rose-600 bg-rose-50">
                {errorMsg}
              </div>
            ) : signedUrl ? (
              <div>
                <div className="p-3 bg-slate-900/5 flex justify-center">
                  <img
                    src={signedUrl}
                    alt="Subscription payment proof"
                    className="max-h-80 object-contain rounded-lg"
                  />
                </div>
                <div className="px-4 py-2.5 bg-white border-t border-slate-200 flex items-center justify-between text-xs">
                  <span className="text-slate-500 font-medium">
                    Private bucket signed URL (valid 1 hour)
                  </span>
                  <a
                    href={signedUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-teal-700 hover:underline"
                  >
                    Open Full Image ↗
                  </a>
                </div>
              </div>
            ) : (
              <div className="p-10 text-center text-xs text-slate-400">
                No proof image found.
              </div>
            )}
          </div>

          {/* Verification Metadata */}
          <div className="grid grid-cols-2 gap-4 bg-slate-50 rounded-xl border border-slate-200 p-4 text-xs">
            <div>
              <span className="text-slate-400 font-semibold uppercase text-[10px] block">
                Payment Mode
              </span>
              <span className="font-bold text-slate-900 mt-0.5 block">
                {formatMethod(subscription.collection_method)}
              </span>
            </div>
            <div>
              <span className="text-slate-400 font-semibold uppercase text-[10px] block">
                UTR / Reference
              </span>
              <span className="font-mono font-semibold text-slate-800 mt-0.5 block">
                {subscription.payment_reference || "—"}
              </span>
            </div>
            <div>
              <span className="text-slate-400 font-semibold uppercase text-[10px] block">
                Verified By
              </span>
              <span className="font-semibold text-slate-900 mt-0.5 block">
                {verifierLabel}
              </span>
            </div>
            <div>
              <span className="text-slate-400 font-semibold uppercase text-[10px] block">
                Verified At
              </span>
              <span className="font-semibold text-slate-800 mt-0.5 block">
                {formatDateTime(
                  subscription.verified_at || subscription.collected_at
                )}
              </span>
            </div>
          </div>
        </div>

        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-100 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-black text-white text-xs font-bold cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
