import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "../lib/supabaseClient";

export function useSubscriptions() {
  const [rawSubscriptions, setRawSubscriptions] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [plans, setPlans] = useState([]);
  const [redemptions, setRedemptions] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchSubscriptions = useCallback(async (isSilent = false) => {
    if (!isSilent) setLoading(true);
    setError(null);

    try {
      const [subsRes, custsRes, plansRes, redempRes, usersRes] = await Promise.all([
        supabase
          .from("customer_subscriptions")
          .select("*")
          .order("created_at", { ascending: false }),
        supabase
          .from("customers")
          .select("id, full_name, phone_number, email, city"),
        supabase
          .from("membership_plans")
          .select("id, slug, name, tier, price_inr, duration_days, washing_quota, puncture_quota, puncture_unlimited, general_service_quota")
          .order("sort_order", { ascending: true }),
        supabase
          .from("subscription_redemptions")
          .select("*")
          .order("redeemed_at", { ascending: false }),
        supabase
          .from("users")
          .select("id, name, phone"),
      ]);

      if (subsRes.error) throw subsRes.error;

      setRawSubscriptions(subsRes.data || []);
      setCustomers(custsRes.data || []);
      setPlans(plansRes.data || []);
      setRedemptions(redempRes.data || []);
      setUsers(usersRes.data || []);
    } catch (err) {
      console.error("Error fetching subscriptions:", err);
      setError(err.message || "Failed to load subscriptions");
    } finally {
      if (!isSilent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSubscriptions(false);

    const channel = supabase
      .channel("subscriptions_realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "customer_subscriptions" },
        () => fetchSubscriptions(true)
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "subscription_redemptions" },
        () => fetchSubscriptions(true)
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchSubscriptions]);

  const derived = useMemo(() => {
    const customersMap = {};
    customers.forEach((c) => {
      if (c.id) customersMap[c.id] = c;
    });

    const plansMap = {};
    plans.forEach((p) => {
      if (p.id) plansMap[p.id] = p;
    });

    const usersMap = {};
    users.forEach((u) => {
      if (u.id) usersMap[u.id] = u;
    });

    const redemptionsBySubId = {};
    redemptions.forEach((r) => {
      if (!r.subscription_id) return;
      if (!redemptionsBySubId[r.subscription_id]) {
        redemptionsBySubId[r.subscription_id] = [];
      }
      redemptionsBySubId[r.subscription_id].push(r);
    });

    const nowMs = Date.now();
    const enrichedSubs = rawSubscriptions.map((sub) => {
      const expiresMs = new Date(sub.expires_at).getTime();
      const isPastExpiry = !Number.isNaN(expiresMs) && expiresMs <= nowMs;
      const effectiveStatus =
        sub.status === "active" && isPastExpiry ? "expired" : sub.status;
      const daysRemaining =
        effectiveStatus === "active" && !Number.isNaN(expiresMs)
          ? Math.max(0, Math.ceil((expiresMs - nowMs) / 86400000))
          : 0;

      return {
        ...sub,
        effectiveStatus,
        daysRemaining,
        customer: sub.customer_id ? customersMap[sub.customer_id] || null : null,
        plan: sub.plan_id ? plansMap[sub.plan_id] || null : null,
        collector: sub.collected_by ? usersMap[sub.collected_by] || null : null,
        redemptions: redemptionsBySubId[sub.id] || [],
      };
    });

    const activeSubs = enrichedSubs.filter((s) => s.effectiveStatus === "active");
    const pendingSubs = activeSubs.filter((s) => s.payment_status === "pending");
    const paidSubs = enrichedSubs.filter((s) => s.payment_status === "paid");

    let collectedRevenue = 0;
    let cashRevenue = 0;
    let upiRevenue = 0;

    paidSubs.forEach((s) => {
      const amt = Number(s.price_inr || 0);
      if (Number.isNaN(amt) || amt <= 0) return;
      collectedRevenue += amt;
      if ((s.collection_method || "").toLowerCase() === "upi") {
        upiRevenue += amt;
      } else {
        cashRevenue += amt;
      }
    });

    const totalRedemptionsCount = redemptions.filter(
      (r) => r.status === "redeemed"
    ).length;

    return {
      subscriptions: enrichedSubs,
      plans,
      summary: {
        total: enrichedSubs.length,
        activeCount: activeSubs.length,
        pendingFirstVisitCount: pendingSubs.length,
        pendingFirstVisitValue: pendingSubs.reduce(
          (sum, s) => sum + Number(s.price_inr || 0),
          0
        ),
        collectedRevenue,
        cashRevenue,
        upiRevenue,
        totalRedemptionsCount,
      },
    };
  }, [rawSubscriptions, customers, plans, redemptions, users]);

  return {
    ...derived,
    loading,
    error,
    refetch: () => fetchSubscriptions(false),
  };
}
