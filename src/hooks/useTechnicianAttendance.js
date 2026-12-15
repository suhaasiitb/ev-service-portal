import { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabaseClient";

export function useTechnicianAttendance(stationId) {
  const [attendance, setAttendance] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchAttendance = useCallback(
    async (isSilent = false) => {
      if (!isSilent) setLoading(true);
      setError(null);

      try {
        let query = supabase
          .from("technician_attendance")
          .select(`
            *,
            technician:users!technician_attendance_technician_id_fkey(id, name, email, phone, role, station_id, shift_timing),
            station:stations(id, name, latitude, longitude)
          `)
          .order("check_in_time", { ascending: false });

        if (stationId) {
          query = query.eq("station_id", stationId);
        }

        const [attRes, stationsRes] = await Promise.all([
          query,
          supabase.from("stations").select("id, name, latitude, longitude"),
        ]);

        if (attRes.error) throw attRes.error;

        const stationsMap = {};
        (stationsRes.data || []).forEach((s) => {
          if (s.id) stationsMap[s.id] = s;
        });

        const normalized = (attRes.data || []).map((row) => {
          const resolvedStation =
            row.station ||
            (row.technician?.station_id
              ? stationsMap[row.technician.station_id] || null
              : null);
          return {
            ...row,
            station: resolvedStation,
          };
        });

        setAttendance(normalized);

        const pending = normalized.filter(
          (req) =>
            req.approval_status === "pending" ||
            req.check_out_approval_status === "pending"
        ).length;
        setPendingCount(pending);
      } catch (err) {
        console.error("Error fetching technician attendance:", err);
        setError(err.message);
      } finally {
        if (!isSilent) setLoading(false);
      }
    },
    [stationId]
  );

  useEffect(() => {
    fetchAttendance(false);

    const channel = supabase
      .channel("technician_attendance_live")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "technician_attendance" },
        () => {
          fetchAttendance(true);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchAttendance]);

  const approveAttendance = async (attendanceId, managerId, isCheckOut = false) => {
    const updateData = isCheckOut
      ? {
          check_out_approval_status: "approved",
          approved_by: managerId,
          approved_at: new Date().toISOString(),
        }
      : {
          approval_status: "approved",
          approved_by: managerId,
          approved_at: new Date().toISOString(),
        };

    const { data, error: upErr } = await supabase
      .from("technician_attendance")
      .update(updateData)
      .eq("id", attendanceId);

    if (!upErr) await fetchAttendance(true);
    return { data, error: upErr };
  };

  const disapproveAttendance = async (
    attendanceId,
    managerId,
    reason,
    isCheckOut = false
  ) => {
    const updateData = isCheckOut
      ? {
          check_out_approval_status: "rejected",
          rejection_reason: reason,
          approved_by: managerId,
          approved_at: new Date().toISOString(),
        }
      : {
          approval_status: "rejected",
          rejection_reason: reason,
          approved_by: managerId,
          approved_at: new Date().toISOString(),
        };

    const { data, error: upErr } = await supabase
      .from("technician_attendance")
      .update(updateData)
      .eq("id", attendanceId);

    if (!upErr) await fetchAttendance(true);
    return { data, error: upErr };
  };

  return {
    attendance,
    pendingCount,
    loading,
    error,
    refetchAttendance: () => fetchAttendance(false),
    approveAttendance,
    disapproveAttendance,
  };
}
