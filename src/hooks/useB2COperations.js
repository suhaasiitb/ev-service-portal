import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "../lib/supabaseClient";
import {
  extractCustomerIssueNotes,
  formatVehicleSummary,
  isExpressSlot,
  resolveAddressInfo,
} from "../utils/b2cHelpers";

export function useB2COperations() {
  const [rawTickets, setRawTickets] = useState([]);
  const [techJobs, setTechJobs] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [payments, setPayments] = useState([]);
  const [users, setUsers] = useState([]);
  const [assignmentLogs, setAssignmentLogs] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);

  const [loading, setLoading] = useState(true);
  const [syncingDispatch, setSyncingDispatch] = useState(false);
  const [error, setError] = useState(null);

  const fetchAll = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    setError(null);

    try {
      const [
        ticketsRes,
        jobsRes,
        customersRes,
        addressesRes,
        paymentsRes,
        usersRes,
        logsRes,
        subsRes,
      ] = await Promise.all([
        supabase
          .from("tickets")
          .select("*")
          .eq("ticket_type", "b2c")
          .order("reported_at", { ascending: false }),
        supabase
          .from("technician_jobs")
          .select("*")
          .eq("job_type", "ticket"),
        supabase
          .from("customers")
          .select("id, full_name, phone_number, email, city, state"),
        supabase
          .from("customer_addresses")
          .select("*"),
        supabase
          .from("payments")
          .select("*"),
        supabase
          .from("users")
          .select("id, name, email, phone, role, station_id"),
        supabase
          .from("ticket_assignment_logs")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("customer_subscriptions")
          .select("*")
          .order("created_at", { ascending: false }),
      ]);

      if (ticketsRes.error) throw ticketsRes.error;

      setRawTickets(ticketsRes.data || []);
      setTechJobs(jobsRes.data || []);
      setCustomers(customersRes.data || []);
      setAddresses(addressesRes.data || []);
      setPayments(paymentsRes.data || []);
      setUsers(usersRes.data || []);
      setAssignmentLogs(logsRes.data || []);
      setSubscriptions(subsRes.data || []);
    } catch (err) {
      console.error("Error loading B2C operations:", err);
      setError(err.message || "Failed to load B2C operations");
    } finally {
      if (!isSilent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAll(false);

    const channel = supabase
      .channel("b2c_operations_realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "tickets" }, () => {
        fetchAll(true);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "technician_jobs" }, () => {
        fetchAll(true);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "ticket_assignment_logs" }, () => {
        fetchAll(true);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, () => {
        fetchAll(true);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "customer_subscriptions" }, () => {
        fetchAll(true);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchAll]);

  const enriched = useMemo(() => {
    const customersMap = {};
    customers.forEach((c) => {
      if (c.id) customersMap[c.id] = c;
    });

    const addressesMap = {};
    addresses.forEach((a) => {
      if (a.id) addressesMap[a.id] = a;
    });

    const paymentsByTicketId = {};
    payments.forEach((p) => {
      if (p.ticket_id) paymentsByTicketId[p.ticket_id] = p;
    });

    const usersMap = {};
    users.forEach((u) => {
      if (u.id) usersMap[u.id] = u;
    });

    const subsMap = {};
    subscriptions.forEach((s) => {
      if (s.id) subsMap[s.id] = s;
    });

    const activeJobByTicketId = {};
    const completedJobByTicketId = {};
    techJobs.forEach((job) => {
      const key = job.job_id ? String(job.job_id) : null;
      if (!key) return;
      if (job.status === "active") {
        if (
          !activeJobByTicketId[key] ||
          new Date(job.started_at || 0) > new Date(activeJobByTicketId[key].started_at || 0)
        ) {
          activeJobByTicketId[key] = job;
        }
      } else if (job.status === "completed") {
        if (
          !completedJobByTicketId[key] ||
          new Date(job.completed_at || 0) > new Date(completedJobByTicketId[key].completed_at || 0)
        ) {
          completedJobByTicketId[key] = job;
        }
      }
    });

    const logsByTicketId = {};
    assignmentLogs.forEach((log) => {
      if (!log.ticket_id) return;
      if (!logsByTicketId[log.ticket_id]) {
        logsByTicketId[log.ticket_id] = [];
      }
      logsByTicketId[log.ticket_id].push({
        ...log,
        technician: log.technician_id ? usersMap[log.technician_id] || null : null,
      });
    });

    const enrichedTickets = rawTickets.map((t) => {
      const activeJob = activeJobByTicketId[String(t.id)] || null;
      const completedJob = completedJobByTicketId[String(t.id)] || null;
      const payment = paymentsByTicketId[t.id] || null;
      const customer = t.customer_id ? customersMap[t.customer_id] || null : null;
      const addressObj = t.customer_address_id ? addressesMap[t.customer_address_id] || null : null;
      const addressInfo = resolveAddressInfo(t, addressObj);
      const vehicleInfo = formatVehicleSummary(t);

      const assignedTechId = activeJob?.technician_id || t.assigned_to || null;
      const assignedTech = assignedTechId ? usersMap[assignedTechId] || null : null;
      const closedByTech = t.closed_by ? usersMap[t.closed_by] || null : null;
      const collectorTech = payment?.collected_by ? usersMap[payment.collected_by] || null : null;

      let trackingStage = "confirmed";
      if (t.status === "cancelled") {
        trackingStage = "cancelled";
      } else if (t.status === "closed") {
        trackingStage = "completed";
      } else if (activeJob) {
        trackingStage = "in_progress";
      } else if (t.assigned_to) {
        trackingStage = "assigned";
      }

      const ticketLogs = logsByTicketId[t.id] || [];
      const declineLogs = ticketLogs.filter((l) => l.action === "declined");
      const express = isExpressSlot(t.scheduled_slot, t.service_slug);

      return {
        ...t,
        tracking_stage: trackingStage,
        activeJob,
        completedJob,
        payment,
        customer,
        addressInfo,
        vehicleInfo,
        assignedTech,
        closedByTech,
        collectorTech,
        assignmentLogs: ticketLogs,
        declineLogs,
        isExpress: express,
        customerNotes: extractCustomerIssueNotes(t.issue_description),
        subscription: t.subscription_id ? subsMap[t.subscription_id] || null : null,
      };
    });

    const openTickets = enrichedTickets.filter((t) => t.status === "open");
    const historicalTickets = enrichedTickets.filter(
      (t) => t.status === "closed" || t.status === "cancelled"
    );

    const unassignedCount = openTickets.filter((t) => t.tracking_stage === "confirmed").length;
    const assignedCount = openTickets.filter((t) => t.tracking_stage === "assigned").length;
    const inProgressCount = openTickets.filter((t) => t.tracking_stage === "in_progress").length;
    const expressOpenCount = openTickets.filter((t) => t.isExpress).length;

    const closedTickets = historicalTickets.filter((t) => t.status === "closed");
    const cancelledTickets = historicalTickets.filter((t) => t.status === "cancelled");

    let ticketRevenue = 0;
    let ticketCashRevenue = 0;
    let ticketUpiRevenue = 0;

    closedTickets.forEach((t) => {
      const p = t.payment;
      const amount = Number(p?.final_amount ?? t.cost_charged ?? 0);
      if (Number.isNaN(amount) || amount <= 0) return;

      ticketRevenue += amount;
      const method = (p?.collection_method || "").toLowerCase();
      if (method === "upi") {
        ticketUpiRevenue += amount;
      } else if (method === "cash") {
        ticketCashRevenue += amount;
      } else if (!t.covered_by_subscription) {
        ticketCashRevenue += amount;
      }
    });

    let subscriptionRevenue = 0;
    let subscriptionCashRevenue = 0;
    let subscriptionUpiRevenue = 0;

    const now = new Date();
    const activeSubscriptions = subscriptions.filter(
      (s) => s.status === "active" && new Date(s.expires_at) > now
    );
    const pendingVerificationSubs = subscriptions.filter(
      (s) => s.status === "pending_verification"
    );
    const pendingFirstVisitSubs = activeSubscriptions.filter(
      (s) => s.payment_status === "pending"
    );

    subscriptions.forEach((s) => {
      if (s.payment_status !== "paid") return;
      const amt = Number(s.price_inr || 0);
      if (Number.isNaN(amt) || amt <= 0) return;

      subscriptionRevenue += amt;
      const method = (s.collection_method || "").toLowerCase();
      if (method === "upi" || method === "bank_transfer" || method === "online") {
        subscriptionUpiRevenue += amt;
      } else {
        subscriptionCashRevenue += amt;
      }
    });

    const cashRevenue = ticketCashRevenue + subscriptionCashRevenue;
    const upiRevenue = ticketUpiRevenue + subscriptionUpiRevenue;
    const totalRevenue = ticketRevenue + subscriptionRevenue;

    const pendingFirstVisitValue = pendingFirstVisitSubs.reduce(
      (sum, s) => sum + Number(s.price_inr || 0),
      0
    );
    const pendingVerificationValue = pendingVerificationSubs.reduce(
      (sum, s) => sum + Number(s.price_inr || 0),
      0
    );

    return {
      tickets: enrichedTickets,
      openTickets,
      historicalTickets,
      openStats: {
        total: openTickets.length,
        unassignedCount,
        assignedCount,
        inProgressCount,
        expressOpenCount,
      },
      historicalStats: {
        total: historicalTickets.length,
        closedCount: closedTickets.length,
        cancelledCount: cancelledTickets.length,
      },
      revenueStats: {
        totalRevenue,
        cashRevenue,
        upiRevenue,
        ticketRevenue,
        subscriptionRevenue,
      },
      subscriptionStats: {
        activeCount: activeSubscriptions.length,
        pendingVerificationCount: pendingVerificationSubs.length,
        pendingVerificationValue,
        pendingFirstVisitCount: pendingFirstVisitSubs.length,
        pendingFirstVisitValue,
      },
    };
  }, [rawTickets, techJobs, customers, addresses, payments, users, assignmentLogs, subscriptions]);

  const syncAutoDispatch = useCallback(async () => {
    setSyncingDispatch(true);
    try {
      const { data, error: rpcErr } = await supabase.rpc("sync_my_auto_assignment");
      if (rpcErr) throw rpcErr;
      await fetchAll(true);
      return { success: true, data };
    } catch (err) {
      console.error("Auto-dispatch sync failed:", err);
      return { success: false, error: err.message };
    } finally {
      setSyncingDispatch(false);
    }
  }, [fetchAll]);

  return {
    ...enriched,
    loading,
    syncingDispatch,
    error,
    refetch: () => fetchAll(false),
    syncAutoDispatch,
  };
}
