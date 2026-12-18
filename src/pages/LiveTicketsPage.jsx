import { useEffect, useMemo, useRef, useState } from "react";
import { useOutletContext } from "react-router-dom";
import TicketDetailDrawer from "../components/b2c/TicketDetailDrawer";
import {
  formatCurrencyINR,
  formatDateShort,
  formatDateTime,
  formatElapsedTimer,
} from "../utils/b2cHelpers";

export default function LiveTicketsPage() {
  const { b2cOps } = useOutletContext();
  const {
    openTickets,
    openStats,
    loading,
    syncingDispatch,
    syncAutoDispatch,
  } = b2cOps;

  const [stageFilter, setStageFilter] = useState("all");
  const [expressOnly, setExpressOnly] = useState(false);
  const [pickupOnly, setPickupOnly] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedTicket, setSelectedTicket] = useState(null);
  const [syncMessage, setSyncMessage] = useState("");
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [alarmActive, setAlarmActive] = useState(false);

  const knownTicketIdsRef = useRef(null);
  const audioCtxRef = useRef(null);

  // 1-second tick for live elapsed job timers
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Detect newly booked B2C tickets after initial load
  useEffect(() => {
    if (loading) return;
    const currentIds = new Set(openTickets.map((t) => t.id));
    if (knownTicketIdsRef.current === null) {
      knownTicketIdsRef.current = currentIds;
      return;
    }

    let hasNewTicket = false;
    currentIds.forEach((id) => {
      if (!knownTicketIdsRef.current.has(id)) {
        hasNewTicket = true;
        knownTicketIdsRef.current.add(id);
      }
    });

    if (hasNewTicket) {
      setAlarmActive(true);
    }
  }, [openTickets, loading]);

  // Play repeating alarm chime while alarmActive is true
  useEffect(() => {
    if (!alarmActive) return;

    const playChime = () => {
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === "suspended") {
          ctx.resume().catch(() => {});
        }

        const now = ctx.currentTime;
        const notes = [880, 1174.66]; // A5 -> D6 urgent alert chime
        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now + idx * 0.16);
          gain.gain.setValueAtTime(0.001, now + idx * 0.16);
          gain.gain.exponentialRampToValueAtTime(0.25, now + idx * 0.16 + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.28);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.16);
          osc.stop(now + idx * 0.16 + 0.3);
        });
      } catch {
        // Ignore audio errors if blocked by browser policy
      }
    };

    playChime();
    const intervalId = setInterval(playChime, 1300);
    return () => clearInterval(intervalId);
  }, [alarmActive]);

  // Silence alarm as soon as user interacts within the page, and pre-warm AudioContext
  useEffect(() => {
    const handleUserInteraction = () => {
      if (audioCtxRef.current && audioCtxRef.current.state === "suspended") {
        audioCtxRef.current.resume().catch(() => {});
      }
      if (alarmActive) {
        setAlarmActive(false);
      }
    };

    window.addEventListener("pointerdown", handleUserInteraction);
    window.addEventListener("keydown", handleUserInteraction);
    return () => {
      window.removeEventListener("pointerdown", handleUserInteraction);
      window.removeEventListener("keydown", handleUserInteraction);
    };
  }, [alarmActive]);

  const handleSyncDispatch = async () => {
    setSyncMessage("");
    const res = await syncAutoDispatch();
    if (res.success) {
      const count = res.data?.dispatched_count ?? 0;
      setSyncMessage(
        count > 0
          ? `✅ Auto-dispatched ${count} waiting booking(s) to on-shift technicians.`
          : "✓ Queue checked — all eligible on-shift technicians are synced."
      );
      setTimeout(() => setSyncMessage(""), 4000);
    } else {
      setSyncMessage(`❌ Sync failed: ${res.error}`);
    }
  };

  const filteredTickets = useMemo(() => {
    return openTickets.filter((t) => {
      if (stageFilter !== "all" && t.tracking_stage !== stageFilter) return false;
      if (expressOnly && !t.isExpress) return false;
      if (pickupOnly && !t.requires_pickup) return false;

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
          t.addressInfo.text,
          t.assignedTech?.name,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        if (!hay.includes(q)) return false;
      }

      return true;
    });
  }, [openTickets, stageFilter, expressOnly, pickupOnly, search]);

  const stageTabs = [
    { id: "all", label: "All Open", count: openStats.total },
    { id: "confirmed", label: "Waiting in Queue", count: openStats.unassignedCount },
    { id: "assigned", label: "Assigned (En Route)", count: openStats.assignedCount },
    { id: "in_progress", label: "In Progress", count: openStats.inProgressCount },
  ];

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
            Live B2C Ticket Tracking
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Real-time queue, technician dispatch, live job timers, and assignment audit trail.
          </p>
        </div>

        <button
          onClick={handleSyncDispatch}
          disabled={syncingDispatch}
          className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:bg-teal-400 text-white text-xs font-bold shadow-sm transition-colors cursor-pointer self-start md:self-auto"
        >
          {syncingDispatch ? "Syncing Dispatch..." : "⚡ Sync Auto-Dispatch"}
        </button>
      </div>

      {alarmActive && (
        <div className="px-4 py-3 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold flex items-center justify-between gap-3 shadow-md animate-pulse">
          <div className="flex items-center gap-2">
            <span className="text-base">🔔</span>
            <span>
              New B2C Ticket Booked! Click anywhere on the page or press any key to silence the alarm.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setAlarmActive(false)}
            className="px-3 py-1 rounded-lg bg-slate-900 text-white text-xs font-bold shrink-0 cursor-pointer"
          >
            Silence Alarm
          </button>
        </div>
      )}

      {syncMessage && (
        <div className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-semibold shadow-sm">
          {syncMessage}
        </div>
      )}

      {/* Stage Filter Pills & Quick Toggles */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {stageTabs.map((tab) => {
              const active = stageFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setStageFilter(tab.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    active
                      ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                      : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[11px] ${
                      active
                        ? "bg-teal-500 text-white"
                        : "bg-white text-slate-700 border border-slate-200"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => setExpressOnly((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                expressOnly
                  ? "bg-amber-500 text-slate-950 border-amber-500"
                  : "bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100"
              }`}
            >
              ⚡ ASAP Express ({openStats.expressOpenCount})
            </button>
            <button
              onClick={() => setPickupOnly((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                pickupOnly
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
              }`}
            >
              🚚 Pickup Requested
            </button>
          </div>
        </div>

        <div>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="🔍 Search RN ticket #, customer name or phone, vehicle, address, or technician..."
            className="w-full px-4 py-2 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white"
          />
        </div>
      </div>

      {/* Live Tickets Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500 font-medium">
            Loading live B2C tickets...
          </div>
        ) : filteredTickets.length === 0 ? (
          <div className="p-14 text-center">
            <div className="text-4xl mb-3">🛵</div>
            <h3 className="text-base font-bold text-slate-900">
              No active B2C tickets match your filters
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              New customer bookings from Repair Now will appear here automatically in real time.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">Ticket</th>
                  <th className="px-4 py-3.5">Live Stage & Timer</th>
                  <th className="px-4 py-3.5">Service & Slot</th>
                  <th className="px-4 py-3.5">Customer</th>
                  <th className="px-4 py-3.5">Doorstep Address</th>
                  <th className="px-4 py-3.5">Vehicle</th>
                  <th className="px-4 py-3.5">Technician</th>
                  <th className="px-4 py-3.5">Charge</th>
                  <th className="px-4 py-3.5 text-center">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTickets.map((t) => {
                  const custName = t.customer?.full_name || "Customer";
                  const custPhone = t.customer?.phone_number || t.contact || null;
                  const waDigits = custPhone
                    ? String(custPhone).replace(/\D/g, "").slice(-10)
                    : "";
                  const latestDecline = t.declineLogs?.[0] || null;

                  return (
                    <tr
                      key={t.id}
                      className="hover:bg-teal-50/25 transition-colors align-top"
                    >
                      {/* Ticket */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="font-mono font-bold text-slate-900">
                          {t.ticket_no || "-"}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {formatDateTime(t.reported_at || t.created_at)}
                        </div>
                        {t.declineLogs.length > 0 && (
                          <span
                            title={latestDecline?.reason || "Technician declined"}
                            className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold"
                          >
                            ⚠️ Declined {t.declineLogs.length}×
                          </span>
                        )}
                      </td>

                      {/* Live Tracking Stage & Elapsed Timer */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {t.tracking_stage === "in_progress" ? (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-teal-50 text-teal-800 border border-teal-200">
                              <span className="w-2 h-2 rounded-full bg-teal-600 animate-pulse" />
                              In Progress
                            </span>
                            {t.activeJob?.started_at && (
                              <div className="font-mono text-xs font-bold text-teal-700 pl-1">
                                ⏱ {formatElapsedTimer(t.activeJob.started_at, nowMs)}
                              </div>
                            )}
                          </div>
                        ) : t.tracking_stage === "assigned" ? (
                          <div className="space-y-1">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-sky-50 text-sky-800 border border-sky-200">
                              <span className="w-2 h-2 rounded-full bg-sky-500" />
                              Assigned (En Route)
                            </span>
                            {t.assigned_at && (
                              <div className="text-[11px] text-slate-500 pl-1">
                                Since{" "}
                                {new Date(t.assigned_at).toLocaleTimeString([], {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                            <span className="w-2 h-2 rounded-full bg-amber-500" />
                            Waiting in Queue
                          </span>
                        )}
                      </td>

                      {/* Service & Slot */}
                      <td className="px-4 py-3.5 min-w-[165px]">
                        <div className="font-semibold text-slate-900">
                          {t.service_name || "Service Request"}
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">
                          {formatDateShort(t.scheduled_date)}
                        </div>
                        <div className="text-xs text-slate-500">
                          {t.scheduled_slot || "-"}
                        </div>
                        <div className="flex items-center gap-1 flex-wrap mt-1">
                          {t.isExpress && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                              ⚡ ASAP
                            </span>
                          )}
                          {t.requires_pickup && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                              🚚 Pickup
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Customer */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="font-semibold text-slate-900">{custName}</div>
                        <div className="text-xs font-mono text-slate-600 mt-0.5">
                          {custPhone || "-"}
                        </div>
                        {custPhone && (
                          <div className="flex items-center gap-1.5 mt-1">
                            <a
                              href={`tel:${custPhone}`}
                              className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold"
                            >
                              Call
                            </a>
                            {waDigits.length === 10 && (
                              <a
                                href={`https://wa.me/91${waDigits}`}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-bold"
                              >
                                WA ↗
                              </a>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Doorstep Address + Maps */}
                      <td className="px-4 py-3.5 max-w-[230px]">
                        <p
                          className="text-xs text-slate-700 line-clamp-2"
                          title={t.addressInfo.text}
                        >
                          {t.addressInfo.text}
                        </p>
                        {t.addressInfo.mapsUrl && (
                          <a
                            href={t.addressInfo.mapsUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 mt-1 text-[11px] font-bold text-teal-700 hover:text-teal-800"
                          >
                            📍 Open Maps ↗
                          </a>
                        )}
                      </td>

                      {/* Vehicle */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium text-slate-900 text-xs">
                            {t.vehicleInfo.title}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                              t.vehicleInfo.fuelBadge === "EV"
                                ? "bg-teal-50 text-teal-700 border border-teal-200"
                                : "bg-slate-100 text-slate-700 border border-slate-200"
                            }`}
                          >
                            {t.vehicleInfo.fuelBadge}
                          </span>
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                          {t.vehicleInfo.regNumber}
                        </div>
                      </td>

                      {/* Assigned Technician */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {t.assignedTech ? (
                          <div>
                            <div className="font-semibold text-slate-900 text-xs">
                              {t.assignedTech.name}
                            </div>
                            {t.assignedTech.phone && (
                              <div className="text-[11px] font-mono text-slate-500">
                                {t.assignedTech.phone}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div>
                            <span className="text-xs font-semibold text-amber-700">
                              Unassigned
                            </span>
                            {latestDecline && (
                              <div
                                className="text-[11px] text-slate-500 max-w-[150px] truncate mt-0.5"
                                title={latestDecline.reason}
                              >
                                Last: {latestDecline.reason}
                              </div>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Visit Charge / Subscription */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {t.covered_by_subscription ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                            ✓ Plan Covered
                          </span>
                        ) : (
                          <span className="font-bold text-slate-900">
                            {formatCurrencyINR(t.visit_charge)}
                          </span>
                        )}
                      </td>

                      {/* Details Button */}
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        <button
                          onClick={() => setSelectedTicket(t)}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-teal-600 hover:text-white text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                        >
                          Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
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
