import { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "../lib/supabaseClient";

const ALLOWED_PROOF_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PROOF_FILE_BYTES = 5 * 1024 * 1024; // 5 MB (matches storage bucket limit)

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
          .select(
            "id, slug, name, tier, price_inr, duration_days, washing_quota, puncture_quota, puncture_unlimited, general_service_quota"
          )
          .order("sort_order", { ascending: true }),
        supabase
          .from("subscription_redemptions")
          .select("*")
          .order("redeemed_at", { ascending: false }),
        supabase
          .from("users")
          .select("id, name, email, phone"),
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
    const enrichedSubs = rawSubscriptions
      .map((sub) => {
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
          verifier: sub.verified_by ? usersMap[sub.verified_by] || null : null,
          redemptions: redemptionsBySubId[sub.id] || [],
        };
      })
      .sort((a, b) => {
        const aPending = a.effectiveStatus === "pending_verification" ? 0 : 1;
        const bPending = b.effectiveStatus === "pending_verification" ? 0 : 1;
        if (aPending !== bPending) return aPending - bPending;
        return (
          new Date(b.created_at || 0).getTime() -
          new Date(a.created_at || 0).getTime()
        );
      });

    const pendingVerificationSubs = enrichedSubs.filter(
      (s) => s.effectiveStatus === "pending_verification"
    );
    const activeSubs = enrichedSubs.filter((s) => s.effectiveStatus === "active");
    const rejectedSubs = enrichedSubs.filter(
      (s) => s.effectiveStatus === "rejected"
    );
    const pendingFirstVisitSubs = activeSubs.filter(
      (s) => s.payment_status === "pending"
    );
    const paidSubs = enrichedSubs.filter((s) => s.payment_status === "paid");

    let collectedRevenue = 0;
    let cashRevenue = 0;
    let upiRevenue = 0;
    let bankTransferRevenue = 0;

    paidSubs.forEach((s) => {
      const amt = Number(s.price_inr || 0);
      if (Number.isNaN(amt) || amt <= 0) return;
      collectedRevenue += amt;
      const method = (s.collection_method || "").toLowerCase();
      if (method === "upi") {
        upiRevenue += amt;
      } else if (method === "bank_transfer" || method === "online") {
        bankTransferRevenue += amt;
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
        pendingVerificationCount: pendingVerificationSubs.length,
        pendingVerificationValue: pendingVerificationSubs.reduce(
          (sum, s) => sum + Number(s.price_inr || 0),
          0
        ),
        activeCount: activeSubs.length,
        rejectedCount: rejectedSubs.length,
        pendingFirstVisitCount: pendingFirstVisitSubs.length,
        pendingFirstVisitValue: pendingFirstVisitSubs.reduce(
          (sum, s) => sum + Number(s.price_inr || 0),
          0
        ),
        collectedRevenue,
        cashRevenue,
        upiRevenue,
        bankTransferRevenue,
        totalRedemptionsCount,
      },
    };
  }, [rawSubscriptions, customers, plans, redemptions, users]);

  const approveSubscription = useCallback(
    async ({
      subscriptionId,
      file,
      collectionMethod = "upi",
      paymentReference = "",
    }) => {
      if (!subscriptionId) {
        return { success: false, error: "Subscription ID is required." };
      }
      if (!file) {
        return {
          success: false,
          error: "Payment screenshot upload is required before approving.",
        };
      }
      if (!ALLOWED_PROOF_MIME_TYPES.includes(file.type)) {
        return {
          success: false,
          error: "Only JPG, PNG, or WebP screenshots are allowed.",
        };
      }
      if (file.size > MAX_PROOF_FILE_BYTES) {
        return {
          success: false,
          error: "Payment screenshot must be 5 MB or smaller.",
        };
      }

      const safeName = (file.name || "proof.jpg").replace(/[^a-zA-Z0-9._-]/g, "_");
      const storagePath = `proofs/${subscriptionId}/${Date.now()}_${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from("subscription-proofs")
        .upload(storagePath, file, {
          cacheControl: "3600",
          upsert: false,
          contentType: file.type,
        });

      if (uploadError) {
        return {
          success: false,
          error: `Screenshot upload failed: ${uploadError.message}`,
        };
      }

      const { data, error: rpcError } = await supabase.rpc(
        "approve_customer_subscription",
        {
          p_subscription_id: subscriptionId,
          p_payment_proof_path: storagePath,
          p_collection_method: collectionMethod,
          p_payment_reference: paymentReference?.trim() || null,
        }
      );

      if (rpcError) {
        await supabase.storage
          .from("subscription-proofs")
          .remove([storagePath])
          .catch(() => {});
        return { success: false, error: rpcError.message };
      }

      await fetchSubscriptions(true);
      return { success: true, data };
    },
    [fetchSubscriptions]
  );

  const rejectSubscription = useCallback(
    async ({ subscriptionId, reason }) => {
      if (!subscriptionId) {
        return { success: false, error: "Subscription ID is required." };
      }

      const { data, error: rpcError } = await supabase.rpc(
        "reject_customer_subscription",
        {
          p_subscription_id: subscriptionId,
          p_reason: reason?.trim() || null,
        }
      );

      if (rpcError) {
        return { success: false, error: rpcError.message };
      }

      await fetchSubscriptions(true);
      return { success: true, data };
    },
    [fetchSubscriptions]
  );

  const getPaymentProofUrl = useCallback(async (proofPath) => {
    if (!proofPath) {
      return { url: null, error: "No payment proof path available." };
    }
    const { data, error: signErr } = await supabase.storage
      .from("subscription-proofs")
      .createSignedUrl(proofPath, 3600);

    if (signErr) {
      return { url: null, error: signErr.message };
    }
    return { url: data?.signedUrl || null, error: null };
  }, []);

  return {
    ...derived,
    loading,
    error,
    refetch: () => fetchSubscriptions(false),
    approveSubscription,
    rejectSubscription,
    getPaymentProofUrl,
  };
}
