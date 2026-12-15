import { useState, useEffect, useCallback } from "react";
import { supabase } from "../lib/supabaseClient";
import {
  getTechnicianShift,
  evaluateCheckInAdherence,
  evaluateShiftDuration,
} from "../utils/technicianShifts";
import {
  formatServiceDuration,
  formatVehicleSummary,
  normalizeIndianPhone,
  parseStaffRole,
} from "../utils/b2cHelpers";

export function useTechnicians(initialDate = null) {
  const todayDefault = new Date().toLocaleDateString("en-CA");
  const [selectedDate, setSelectedDate] = useState(initialDate || todayDefault);
  const [technicians, setTechnicians] = useState([]);
  const [stations, setStations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);
  const [updatingShiftId, setUpdatingShiftId] = useState(null);
  const [updatingPhoneId, setUpdatingPhoneId] = useState(null);
  const [addingTechnician, setAddingTechnician] = useState(false);

  const fetchTechniciansAndStations = useCallback(
    async (overrideDate, isSilent = false) => {
      if (!isSilent) setLoading(true);
      setError(null);

      try {
        const targetDateStr = overrideDate || selectedDate || todayDefault;
        const localTodayStr = new Date().toLocaleDateString("en-CA");
        const utcTodayStr = new Date().toISOString().split("T")[0];
        const isCurrentDay =
          targetDateStr === localTodayStr || targetDateStr === utcTodayStr;

        // 1. Fetch all stations (needed for Assigned Station geo-fenced attendance)
        const { data: stationsData, error: stationsError } = await supabase
          .from("stations")
          .select("id, name, latitude, longitude")
          .order("name");

        if (stationsError) throw stationsError;
        const validStations = stationsData || [];
        setStations(validStations);

        // 2. Fetch technicians/engineers from users table (excluding managers/admins)
        let techData = [];
        try {
          const { data: tData, error: tErr } = await supabase
            .from("users")
            .select("id, name, email, phone, role, station_id, shift_timing, shift_start, shift_end")
            .or("role.ilike.%technician%,role.ilike.%engineer%")
            .order("name");

          if (!tErr) {
            techData = tData || [];
          } else {
            const { data: fallbackData, error: fbErr } = await supabase
              .from("users")
              .select("id, name, email, phone, role, station_id")
              .or("role.ilike.%technician%,role.ilike.%engineer%")
              .order("name");
            if (fbErr) throw fbErr;
            techData = fallbackData || [];
          }
        } catch {
          const { data: fallbackData, error: fbErr } = await supabase
            .from("users")
            .select("id, name, email, phone, role, station_id")
            .or("role.ilike.%technician%,role.ilike.%engineer%")
            .order("name");
          if (fbErr) throw fbErr;
          techData = fallbackData || [];
        }

        // Keep strictly field technicians/engineers
        techData = techData.filter((u) => parseStaffRole(u.role).isTechnicianRole);

        // 3. Fetch B2C tickets
        let b2cTickets = [];
        const { data: tData, error: tErr } = await supabase
          .from("tickets")
          .select(`
            id,
            ticket_no,
            service_name,
            service_slug,
            bike_brand,
            bike_model,
            bike_number_text,
            vehicle_type,
            status,
            assigned_to,
            assigned_at,
            closed_by,
            reported_at,
            closed_at,
            cost_charged,
            covered_by_subscription,
            service_duration,
            scheduled_slot
          `)
          .eq("ticket_type", "b2c");

        if (!tErr && tData) {
          b2cTickets = tData;
        }

        const ticketsById = {};
        b2cTickets.forEach((t) => {
          if (t.id) ticketsById[String(t.id)] = t;
        });

        // 4. Fetch B2C technician_jobs (`job_type = 'ticket'`)
        let jobsData = [];
        const { data: jData, error: jErr } = await supabase
          .from("technician_jobs")
          .select("*")
          .eq("job_type", "ticket");

        if (!jErr && jData) {
          jobsData = jData;
        }

        // 5. Fetch attendance logs for target date
        let attendanceData = [];
        let attQuery = supabase
          .from("technician_attendance")
          .select(
            "id, technician_id, station_id, date, check_in_time, check_out_time, approval_status, check_out_approval_status, distance_from_station, check_out_distance, requires_approval"
          );

        if (isCurrentDay) {
          attQuery = attQuery.or(`date.eq.${localTodayStr},date.eq.${utcTodayStr}`);
        } else {
          attQuery = attQuery.eq("date", targetDateStr);
        }

        const { data: attData, error: attError } = await attQuery;
        if (!attError && attData) {
          attendanceData = attData;
        }

        const matchesTargetDate = (dateVal) => {
          if (!dateVal) return false;
          const d = new Date(dateVal);
          if (!Number.isNaN(d.getTime())) {
            const local = d.toLocaleDateString("en-CA");
            const utc = d.toISOString().split("T")[0];
            if (local === targetDateStr || utc === targetDateStr) {
              return true;
            }
            if (isCurrentDay && (local === utcTodayStr || utc === localTodayStr)) {
              return true;
            }
          }
          if (typeof dateVal === "string") {
            const prefix = dateVal.slice(0, 10);
            if (prefix === targetDateStr) return true;
            if (isCurrentDay && (prefix === localTodayStr || prefix === utcTodayStr)) {
              return true;
            }
          }
          return false;
        };

        const formattedTechs = techData.map((tech) => {
          const matchedStation = validStations.find((s) => s.id === tech.station_id);

          let activeJob = null;
          let assignedOpenTicket = null;

          if (isCurrentDay) {
            const rawActiveJob = jobsData.find(
              (j) => j.technician_id === tech.id && j.status === "active"
            );

            if (rawActiveJob) {
              const linkedTicket = ticketsById[String(rawActiveJob.job_id)] || null;
              activeJob = {
                ...rawActiveJob,
                ticket_no: linkedTicket?.ticket_no || null,
                service_name: linkedTicket?.service_name || "Doorstep B2C Service",
                vehicle: linkedTicket
                  ? formatVehicleSummary(linkedTicket)
                  : { title: rawActiveJob.bike_number_text || "2-Wheeler", regNumber: "" },
              };
            }

            assignedOpenTicket =
              b2cTickets.find(
                (t) =>
                  t.status === "open" &&
                  t.assigned_to === tech.id &&
                  (!activeJob || String(activeJob.job_id) !== String(t.id))
              ) || null;
          }

          const todayAttendance =
            attendanceData.find((a) => a.technician_id === tech.id) || null;

          // Completed B2C tickets on target date
          const completedB2CJobs = b2cTickets
            .filter((t) => {
              if (t.status !== "closed" || t.closed_by !== tech.id) return false;
              return matchesTargetDate(t.closed_at);
            })
            .map((t) => {
              const matchedJob = jobsData.find(
                (j) =>
                  String(j.job_id) === String(t.id) && j.technician_id === tech.id
              );
              const veh = formatVehicleSummary(t);
              return {
                id: t.id,
                ticket_no: t.ticket_no || "-",
                service_name: t.service_name || "Doorstep Service",
                vehicle_label: veh.isRoadsideNoVehicle
                  ? veh.title
                  : `${veh.title} (${veh.regNumber})`,
                started_at: matchedJob?.started_at || t.reported_at,
                completed_at: t.closed_at,
                duration: formatServiceDuration(
                  t.service_duration,
                  matchedJob?.started_at || t.reported_at,
                  t.closed_at
                ),
                cost_charged: Number(t.cost_charged || 0),
                covered_by_subscription: Boolean(t.covered_by_subscription),
              };
            })
            .sort(
              (a, b) =>
                new Date(b.completed_at || 0).getTime() -
                new Date(a.completed_at || 0).getTime()
            );

          const assignedShift = getTechnicianShift(tech);
          const checkInAdherence = todayAttendance?.check_in_time
            ? evaluateCheckInAdherence(
                todayAttendance.check_in_time,
                assignedShift,
                targetDateStr
              )
            : null;
          const shiftDuration = todayAttendance?.check_in_time
            ? evaluateShiftDuration(
                todayAttendance.check_in_time,
                todayAttendance.check_out_time
              )
            : null;

          return {
            ...tech,
            assigned_shift: assignedShift,
            station: matchedStation
              ? {
                  id: matchedStation.id,
                  name: matchedStation.name,
                  latitude: matchedStation.latitude,
                  longitude: matchedStation.longitude,
                }
              : null,
            is_on_job: Boolean(activeJob),
            current_job: activeJob,
            assigned_open_ticket: assignedOpenTicket,
            completed_jobs_today: completedB2CJobs,
            completed_jobs_today_count: completedB2CJobs.length,
            has_logged_today: Boolean(todayAttendance),
            today_attendance: todayAttendance,
            check_in_adherence: checkInAdherence,
            shift_duration: shiftDuration,
            is_current_day: isCurrentDay,
            selected_date: targetDateStr,
          };
        });

        setTechnicians(formattedTechs);
      } catch (err) {
        console.error("Error fetching B2C technicians:", err);
        setError(err.message || "Failed to load technicians");
      } finally {
        if (!isSilent) setLoading(false);
      }
    },
    [selectedDate, todayDefault]
  );

  const updateTechnicianShift = async (technicianId, newShiftTiming) => {
    setUpdatingShiftId(technicianId);
    try {
      const parts = newShiftTiming.split("-").map((p) => p.trim());
      const start = parts[0] ? `${parts[0]}:00` : "08:00:00";
      const end = parts[1] ? `${parts[1]}:00` : "18:00:00";

      let updatedInDb = false;

      const { error: colErr } = await supabase
        .from("users")
        .update({
          shift_timing: newShiftTiming,
          shift_start: start,
          shift_end: end,
        })
        .eq("id", technicianId);

      if (!colErr) {
        updatedInDb = true;
      }

      if (!updatedInDb) {
        const currentTech = technicians.find((t) => t.id === technicianId);
        const baseRole = (currentTech?.role || "technician").split(":")[0].trim();
        const encodedRole = `${baseRole}:shift=${newShiftTiming.replace(/\s+/g, "")}`;

        await supabase
          .from("users")
          .update({ role: encodedRole })
          .eq("id", technicianId);
      }

      if (typeof window !== "undefined") {
        localStorage.setItem(`tech_shift_${technicianId}`, newShiftTiming);
      }

      setTechnicians((prev) =>
        prev.map((tech) => {
          if (tech.id !== technicianId) return tech;
          const todayStr = new Date().toISOString().split("T")[0];
          const checkInAdherence = tech.today_attendance?.check_in_time
            ? evaluateCheckInAdherence(
                tech.today_attendance.check_in_time,
                newShiftTiming,
                todayStr
              )
            : null;
          return {
            ...tech,
            shift_timing: newShiftTiming,
            assigned_shift: newShiftTiming,
            check_in_adherence: checkInAdherence,
          };
        })
      );

      return { success: true };
    } catch (err) {
      console.error("Error updating technician shift:", err);
      return { success: false, error: err.message };
    } finally {
      setUpdatingShiftId(null);
    }
  };

  const updateTechnicianStation = async (technicianId, newStationId) => {
    setUpdatingId(technicianId);
    try {
      const targetStationId = newStationId === "" ? null : newStationId;
      const { error: upErr } = await supabase
        .from("users")
        .update({ station_id: targetStationId })
        .eq("id", technicianId);

      if (upErr) throw upErr;

      setTechnicians((prev) =>
        prev.map((tech) => {
          if (tech.id !== technicianId) return tech;
          const matchedStation = stations.find((s) => s.id === targetStationId);
          return {
            ...tech,
            station_id: targetStationId,
            station: matchedStation
              ? {
                  id: matchedStation.id,
                  name: matchedStation.name,
                  latitude: matchedStation.latitude,
                  longitude: matchedStation.longitude,
                }
              : null,
          };
        })
      );

      return { success: true };
    } catch (err) {
      console.error("Error updating technician station:", err);
      return { success: false, error: err.message };
    } finally {
      setUpdatingId(null);
    }
  };

  const updateTechnicianPhone = async (technicianId, rawPhone) => {
    const { digits, isValid } = normalizeIndianPhone(rawPhone);
    if (!isValid) {
      return {
        success: false,
        error: "Please enter a valid 10-digit Indian mobile number.",
      };
    }

    setUpdatingPhoneId(technicianId);
    try {
      const { error: phoneErr } = await supabase
        .from("users")
        .update({ phone: digits })
        .eq("id", technicianId);

      if (phoneErr) throw phoneErr;

      setTechnicians((prev) =>
        prev.map((tech) =>
          tech.id === technicianId ? { ...tech, phone: digits } : tech
        )
      );

      return { success: true, phone: digits };
    } catch (err) {
      console.error("Error updating technician phone:", err);
      return { success: false, error: err.message };
    } finally {
      setUpdatingPhoneId(null);
    }
  };

  const addTechnician = async ({ name, phone, station_id, shift_timing }) => {
    const cleanName = String(name || "").trim();
    if (cleanName.length < 2) {
      return { success: false, error: "Technician name must be at least 2 characters." };
    }

    const { digits, isValid } = normalizeIndianPhone(phone);
    if (!isValid) {
      return { success: false, error: "Please enter a valid 10-digit mobile number." };
    }

    if (!station_id) {
      return {
        success: false,
        error: "Please select an assigned station for geo-fenced attendance.",
      };
    }

    setAddingTechnician(true);
    try {
      const shiftVal = shift_timing || "08:00 - 18:00";
      const encodedRole = `technician:shift=${shiftVal.replace(/\s+/g, "")}`;
      const newId = crypto.randomUUID();
      const parts = shiftVal.split("-").map((p) => p.trim());
      const start = parts[0] ? `${parts[0]}:00` : "08:00:00";
      const end = parts[1] ? `${parts[1]}:00` : "18:00:00";

      const basePayload = {
        id: newId,
        name: cleanName,
        phone: digits,
        email: `tech.${digits}@repairnow.local`,
        role: encodedRole,
        station_id,
      };

      // Try inserting with shift columns first, then fallback to core columns
      let { error: insertErr } = await supabase.from("users").insert([
        {
          ...basePayload,
          shift_timing: shiftVal,
          shift_start: start,
          shift_end: end,
        },
      ]);

      if (insertErr && insertErr.message?.toLowerCase().includes("column")) {
        const fallback = await supabase.from("users").insert([basePayload]);
        insertErr = fallback.error;
      }

      if (insertErr) throw insertErr;

      await fetchTechniciansAndStations(selectedDate, true);
      return { success: true };
    } catch (err) {
      console.error("Error adding technician:", err);
      return { success: false, error: err.message };
    } finally {
      setAddingTechnician(false);
    }
  };

  useEffect(() => {
    fetchTechniciansAndStations(selectedDate, false);

    const channel = supabase
      .channel("technician_b2c_realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "technician_jobs" }, () => {
        fetchTechniciansAndStations(selectedDate, true);
      })
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "technician_attendance" },
        () => {
          fetchTechniciansAndStations(selectedDate, true);
        }
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "tickets" }, () => {
        fetchTechniciansAndStations(selectedDate, true);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "users" }, () => {
        fetchTechniciansAndStations(selectedDate, true);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedDate, fetchTechniciansAndStations]);

  return {
    technicians,
    stations,
    loading,
    error,
    updatingId,
    updatingShiftId,
    updatingPhoneId,
    addingTechnician,
    selectedDate,
    setSelectedDate,
    refetchTechnicians: () => fetchTechniciansAndStations(selectedDate, false),
    updateTechnicianStation,
    updateTechnicianShift,
    updateTechnicianPhone,
    addTechnician,
  };
}
