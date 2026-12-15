import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabaseClient";
import {
  formatCurrencyINR,
  formatDateShort,
  formatDateTime,
  formatElapsedTimer,
  formatServiceDuration,
} from "../../utils/b2cHelpers";

export default function TicketDetailDrawer({ ticket, open, onClose }) {
  const [imageUrl, setImageUrl] = useState(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!open || ticket?.tracking_stage !== "in_progress") return;
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [open, ticket?.tracking_stage]);

  useEffect(() => {
    let active = true;
    async function loadPhoto() {
      if (!open || !ticket?.image_path) {
        if (active) setImageUrl(null);
        return;
      }

      const raw = String(ticket.image_path).trim();
      if (raw.startsWith("http://") || raw.startsWith("https://")) {
        if (active) setImageUrl(raw);
        return;
      }

      const { data } = await supabase.storage
        .from("ticket-images")
        .createSignedUrl(raw, 3600);

      if (active) {
        setImageUrl(data?.signedUrl || null);
      }
    }

    loadPhoto();
    return () => {
      active = false;
    };
  }, [open, ticket?.image_path]);

  if (!open || !ticket) return null;

  const custName = ticket.customer?.full_name || "Unknown Customer";
  const custPhone = ticket.customer?.phone_number || ticket.contact || null;
  const waDigits = custPhone ? String(custPhone).replace(/\D/g, "").slice(-10) : "";

  const stageStyles = {
    confirmed: {
      label: "Confirmed • Waiting in Queue",
      cls: "bg-amber-50 text-amber-800 border-amber-200",
    },
    assigned: {
      label: "Assigned (En Route)",
      cls: "bg-sky-50 text-sky-800 border-sky-200",
    },
    in_progress: {
      label: "In Progress",
      cls: "bg-teal-50 text-teal-800 border-teal-200",
    },
    completed: {
      label: "Completed",
      cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
    },
    cancelled: {
      label: "Cancelled",
      cls: "bg-rose-50 text-rose-800 border-rose-200",
    },
  };
  const stageBadge = stageStyles[ticket.tracking_stage] || stageStyles.confirmed;

  const paymentMethod = ticket.payment?.collection_method || (ticket.covered_by_subscription ? "subscription_covered" : null);
  const paymentMethodLabels = {
    cash: "Cash",
    upi: "UPI",
    subscription_covered: "Subscription Covered",
  };

  const logActionBadge = {
    assigned: "bg-sky-50 text-sky-700 border-sky-200",
    declined: "bg-amber-50 text-amber-800 border-amber-200",
    released_on_checkout: "bg-slate-100 text-slate-700 border-slate-200",
    started: "bg-teal-50 text-teal-700 border-teal-200",
    completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="absolute inset-0 bg-slate-900/45 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative w-full max-w-2xl h-full bg-white shadow-2xl flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 bg-slate-900 text-white flex items-start justify-between gap-4 shrink-0">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="font-mono text-lg font-bold tracking-tight">
                {ticket.ticket_no || "RN-TICKET"}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${stageBadge.cls}`}
              >
                {stageBadge.label}
              </span>
              {ticket.isExpress && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-400 text-slate-950">
                  ⚡ ASAP Express
                </span>
              )}
              {ticket.requires_pickup && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-700 text-slate-100 border border-slate-600">
                  🚚 Pickup Requested
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-1.5">
              Raised on {formatDateTime(ticket.reported_at || ticket.created_at)}
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-slate-800 hover:bg-slate-700 text-slate-200 flex items-center justify-center font-bold transition-colors shrink-0"
          >
            ✕
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 bg-slate-50/50">
          {/* Live Job Timer Banner */}
          {ticket.tracking_stage === "in_progress" && ticket.activeJob?.started_at && (
            <div className="p-4 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="w-3 h-3 rounded-full bg-teal-600 animate-pulse" />
                <div>
                  <div className="text-xs font-bold text-teal-900 uppercase tracking-wider">
                    Work In Progress
                  </div>
                  <div className="text-xs text-teal-700 mt-0.5">
                    Started at {formatDateTime(ticket.activeJob.started_at)} by{" "}
                    <span className="font-semibold">
                      {ticket.assignedTech?.name || "Technician"}
                    </span>
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-xl font-mono font-extrabold text-teal-700">
                  {formatElapsedTimer(ticket.activeJob.started_at, nowMs)}
                </div>
                <div className="text-[11px] font-medium text-teal-600">Elapsed</div>
              </div>
            </div>
          )}

          {/* Customer & Location Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Customer Details
              </div>
              <div className="text-base font-bold text-slate-900">{custName}</div>
              {custPhone ? (
                <div className="flex items-center gap-2 flex-wrap pt-1">
                  <span className="text-xs font-mono text-slate-600">
                    {custPhone}
                  </span>
                  <a
                    href={`tel:${custPhone}`}
                    className="px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold"
                  >
                    Call
                  </a>
                  {waDigits.length === 10 && (
                    <a
                      href={`https://wa.me/91${waDigits}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2 py-0.5 rounded-md bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-semibold"
                    >
                      WhatsApp ↗
                    </a>
                  )}
                </div>
              ) : (
                <div className="text-xs text-slate-400">Phone not available</div>
              )}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  Doorstep Address
                </div>
                {ticket.addressInfo?.label && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                    {ticket.addressInfo.label}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                {ticket.addressInfo?.text}
              </p>
              {ticket.addressInfo?.mapsUrl && (
                <a
                  href={ticket.addressInfo.mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-bold text-teal-700 hover:text-teal-800 pt-1"
                >
                  Open in Google Maps ↗
                </a>
              )}
            </div>
          </div>

          {/* Service & Vehicle Details */}
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-3">
              Service, Schedule & Vehicle
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
              <div>
                <div className="text-xs text-slate-500">Service</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {ticket.service_name || "Service Request"}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Scheduled Date & Slot</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {formatDateShort(ticket.scheduled_date)}
                </div>
                <div className="text-xs text-slate-600">
                  {ticket.scheduled_slot || "-"}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Vehicle</div>
                <div className="font-semibold text-slate-900 mt-0.5 flex items-center gap-1.5 flex-wrap">
                  <span>{ticket.vehicleInfo.title}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      ticket.vehicleInfo.fuelBadge === "EV"
                        ? "bg-teal-50 text-teal-700 border border-teal-200"
                        : "bg-slate-100 text-slate-700 border border-slate-200"
                    }`}
                  >
                    {ticket.vehicleInfo.fuelBadge}
                  </span>
                </div>
                <div className="text-xs font-mono text-slate-500 mt-0.5">
                  {ticket.vehicleInfo.regNumber}
                </div>
              </div>
            </div>

            {ticket.customerNotes && (
              <div className="mt-4 pt-3 border-t border-slate-100">
                <div className="text-xs font-semibold text-slate-500 mb-1">
                  Customer Notes
                </div>
                <p className="text-xs text-slate-700 bg-slate-50 rounded-lg p-2.5 border border-slate-200/70">
                  {ticket.customerNotes}
                </p>
              </div>
            )}
          </div>

          {/* Billing, Technician & Completion/Cancellation */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-4">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Assignment & Billing Summary
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
              <div>
                <div className="text-xs text-slate-500">Visit Charge</div>
                {ticket.covered_by_subscription ? (
                  <div className="mt-1">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-teal-50 text-teal-700 border border-teal-200">
                      ₹0 • Subscription Covered
                    </span>
                    {ticket.subscription?.plan_name && (
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {ticket.subscription.plan_name}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="font-bold text-slate-900 mt-0.5">
                    {formatCurrencyINR(ticket.visit_charge)}
                  </div>
                )}
              </div>

              <div>
                <div className="text-xs text-slate-500">Assigned Technician</div>
                <div className="font-semibold text-slate-900 mt-0.5">
                  {ticket.assignedTech?.name || "Unassigned (In Queue)"}
                </div>
                {ticket.assignedTech?.phone && (
                  <div className="text-xs font-mono text-slate-500">
                    {ticket.assignedTech.phone}
                  </div>
                )}
              </div>

              <div>
                <div className="text-xs text-slate-500">
                  {ticket.status === "closed"
                    ? "Total Collected"
                    : ticket.status === "cancelled"
                      ? "Booking Status"
                      : "Payment Status"}
                </div>
                {ticket.status === "closed" ? (
                  <div className="mt-0.5">
                    <div className="font-bold text-slate-900">
                      {formatCurrencyINR(
                        ticket.payment?.final_amount ?? ticket.cost_charged ?? 0
                      )}
                    </div>
                    {paymentMethod && (
                      <span className="inline-block mt-0.5 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-700 border border-slate-200">
                        {paymentMethodLabels[paymentMethod] || paymentMethod}
                      </span>
                    )}
                  </div>
                ) : ticket.status === "cancelled" ? (
                  <div className="font-semibold text-rose-700 mt-0.5">
                    Cancelled
                  </div>
                ) : (
                  <div className="font-semibold text-slate-700 mt-0.5 capitalize">
                    {ticket.payment_status || "pending"}
                  </div>
                )}
              </div>
            </div>

            {ticket.status === "closed" && (
              <div className="pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-slate-500 block">Closed By</span>
                  <span className="font-semibold text-slate-900">
                    {ticket.closedByTech?.name || ticket.assignedTech?.name || "-"}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Closed At</span>
                  <span className="font-semibold text-slate-900">
                    {formatDateTime(ticket.closed_at)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Service Duration</span>
                  <span className="font-semibold text-slate-900">
                    {formatServiceDuration(
                      ticket.service_duration,
                      ticket.completedJob?.started_at || ticket.reported_at,
                      ticket.closed_at
                    )}
                  </span>
                </div>
                {ticket.resolution_notes && (
                  <div className="sm:col-span-3">
                    <span className="text-slate-500 block mb-1">
                      Technician Resolution Notes
                    </span>
                    <div className="p-2.5 rounded-lg bg-emerald-50/70 border border-emerald-200 text-emerald-900">
                      {ticket.resolution_notes}
                    </div>
                  </div>
                )}
              </div>
            )}

            {ticket.status === "cancelled" && (
              <div className="pt-3 border-t border-slate-100 text-xs space-y-1">
                <div className="text-slate-500">
                  Cancelled at:{" "}
                  <span className="font-semibold text-slate-800">
                    {formatDateTime(ticket.cancelled_at)}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800">
                  Reason: {ticket.cancellation_reason || "Cancelled by customer"}
                </div>
              </div>
            )}
          </div>

          {/* Customer Issue Photo */}
          {imageUrl && (
            <div className="bg-white rounded-xl border border-slate-200 p-4">
              <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                Uploaded Issue Photo
              </div>
              <a href={imageUrl} target="_blank" rel="noreferrer">
                <img
                  src={imageUrl}
                  alt="Customer booking upload"
                  className="w-full max-h-64 object-cover rounded-lg border border-slate-200"
                />
              </a>
            </div>
          )}

          {/* Assignment & Decline Audit Trail */}
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-3">
              Dispatch & Assignment Audit Trail ({ticket.assignmentLogs.length})
            </div>
            {ticket.assignmentLogs.length === 0 ? (
              <p className="text-xs text-slate-400 italic">
                No assignment events recorded yet.
              </p>
            ) : (
              <div className="space-y-2.5">
                {ticket.assignmentLogs.map((log) => (
                  <div
                    key={log.id}
                    className={`p-3 rounded-lg border text-xs flex items-start justify-between gap-3 ${
                      log.action === "declined"
                        ? "bg-amber-50/70 border-amber-200"
                        : "bg-slate-50 border-slate-200"
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded font-bold uppercase text-[10px] border ${
                            logActionBadge[log.action] ||
                            "bg-slate-100 text-slate-700 border-slate-200"
                          }`}
                        >
                          {log.action.replace(/_/g, " ")}
                        </span>
                        <span className="font-semibold text-slate-900">
                          {log.technician?.name || "System / Unknown"}
                        </span>
                      </div>
                      {log.reason && (
                        <p className="text-slate-700">
                          Reason: <span className="font-medium">{log.reason}</span>
                        </p>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-500 whitespace-nowrap">
                      {formatDateTime(log.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
