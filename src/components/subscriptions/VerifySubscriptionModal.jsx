import { useEffect, useRef, useState } from "react";
import { formatCurrencyINR, formatDateTime } from "../../utils/b2cHelpers";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

const PAYMENT_MODES = [
  { id: "upi", label: "UPI" },
  { id: "cash", label: "Cash" },
  { id: "bank_transfer", label: "Bank Transfer" },
];

export default function VerifySubscriptionModal({
  subscription,
  open,
  onClose,
  onApprove,
}) {
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [collectionMethod, setCollectionMethod] = useState("upi");
  const [paymentReference, setPaymentReference] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Reset modal state whenever opened for a subscription
  useEffect(() => {
    if (open) {
      setSelectedFile(null);
      setPreviewUrl(null);
      setCollectionMethod("upi");
      setPaymentReference("");
      setErrorMsg("");
      setSubmitting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }, [open, subscription?.id]);

  // Manage local object URL cleanup
  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [selectedFile]);

  if (!open || !subscription) return null;

  const validateAndSelectFile = (file) => {
    setErrorMsg("");
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setErrorMsg("Invalid file format. Please upload a JPG, PNG, or WebP screenshot.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setErrorMsg("File exceeds 5 MB limit. Please upload a smaller screenshot.");
      return;
    }

    setSelectedFile(file);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) validateAndSelectFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    const file = e.dataTransfer?.files?.[0];
    if (file) validateAndSelectFile(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setErrorMsg("Please upload a payment screenshot before approving.");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");

    const res = await onApprove({
      subscriptionId: subscription.id,
      file: selectedFile,
      collectionMethod,
      paymentReference,
    });

    setSubmitting(false);
    if (res?.success) {
      onClose();
    } else {
      setErrorMsg(res?.error || "Failed to verify and approve subscription.");
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
        onClick={() => !submitting && onClose()}
      />

      <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
          <div>
            <h3 className="text-base font-bold">
              Verify Payment & Activate Plan
            </h3>
            <p className="text-xs text-teal-300 mt-0.5">
              Upload screenshot proof to activate 30-day subscription live
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center font-bold disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* Customer & Plan Summary */}
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 grid grid-cols-2 gap-3 text-xs">
            <div>
              <div className="text-slate-400 font-semibold uppercase text-[10px]">
                Customer
              </div>
              <div className="font-bold text-slate-900 text-sm mt-0.5">
                {subscription.customer?.full_name || "Customer"}
              </div>
              <div className="font-mono text-slate-600">
                {subscription.customer?.phone_number || "-"}
              </div>
            </div>
            <div>
              <div className="text-slate-400 font-semibold uppercase text-[10px]">
                Requested Plan
              </div>
              <div className="font-bold text-slate-900 text-sm mt-0.5">
                {subscription.plan_name}
              </div>
              <div className="font-extrabold text-teal-700 text-sm">
                {formatCurrencyINR(subscription.price_inr)}
              </div>
            </div>
            <div className="col-span-2 pt-2 border-t border-slate-200/80 text-slate-500">
              Requested at:{" "}
              <span className="font-semibold text-slate-700">
                {formatDateTime(subscription.created_at)}
              </span>
            </div>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
              {errorMsg}
            </div>
          )}

          {/* Payment Screenshot Upload (Required) */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Payment Screenshot Proof <span className="text-rose-500">*</span>
            </label>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="hidden"
            />

            {!previewUrl ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                className="border-2 border-dashed border-slate-300 hover:border-teal-500 bg-slate-50/70 hover:bg-teal-50/30 rounded-xl p-6 text-center cursor-pointer transition-colors"
              >
                <div className="text-3xl mb-2">📤</div>
                <div className="text-sm font-bold text-slate-800">
                  Click to upload or drag screenshot here
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  JPG, PNG, or WebP · Max 5 MB
                </div>
              </div>
            ) : (
              <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50">
                <div className="bg-slate-900/5 p-2 flex justify-center">
                  <img
                    src={previewUrl}
                    alt="Payment proof preview"
                    className="max-h-52 object-contain rounded-lg"
                  />
                </div>
                <div className="px-3.5 py-2.5 bg-white border-t border-slate-200 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-800 truncate">
                      {selectedFile?.name}
                    </div>
                    <div className="text-slate-500">
                      {selectedFile ? formatFileSize(selectedFile.size) : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold shrink-0 cursor-pointer"
                  >
                    Replace Screenshot
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Payment Mode */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
              Payment Mode Received
            </label>
            <div className="grid grid-cols-3 gap-2">
              {PAYMENT_MODES.map((mode) => {
                const active = collectionMethod === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setCollectionMethod(mode.id)}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      active
                        ? "bg-teal-600 text-white border-teal-600 shadow-sm"
                        : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"
                    }`}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Optional UTR / Transaction Reference */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              UTR / Transaction Reference (Optional)
            </label>
            <input
              type="text"
              value={paymentReference}
              onChange={(e) => setPaymentReference(e.target.value)}
              placeholder="e.g. UTR 435198761234 or Receipt #"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          {/* Actions */}
          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-100">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-100 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!selectedFile || submitting}
              className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 disabled:text-slate-500 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer"
            >
              {submitting
                ? "Uploading & Activating..."
                : "Upload Proof & Activate 30-Day Plan"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
