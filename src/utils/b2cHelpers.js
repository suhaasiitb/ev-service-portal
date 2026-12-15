/**
 * Shared Repair Now B2C Operations Helpers
 * Pure JS utilities & constants (kept separate from JSX to satisfy fast-refresh ESLint rules).
 */

export function parseStaffRole(rawRole) {
  const raw = (rawRole || "").trim();
  const baseRole = raw.split(":")[0].trim().toLowerCase();
  const lower = raw.toLowerCase();

  const isManagementAllowed = ["super_admin", "admin", "manager"].includes(baseRole);

  const isTechnicianRole =
    (["technician", "engineer"].includes(baseRole) ||
      lower.includes("technician") ||
      lower.includes("engineer")) &&
    !["super_admin", "admin", "manager", "station_manager"].includes(baseRole);

  const roleLabels = {
    super_admin: "Super Admin",
    admin: "Admin",
    manager: "Operations Manager",
    station_manager: "Station Manager",
    technician: "Technician",
    engineer: "Service Engineer",
    staff: "Staff",
  };

  const displayRole =
    roleLabels[baseRole] ||
    (isTechnicianRole
      ? "Technician"
      : baseRole
        ? baseRole.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
        : "Staff");

  return {
    baseRole,
    displayRole,
    isManagementAllowed,
    isTechnicianRole,
  };
}

export function formatCurrencyINR(amount) {
  const num = typeof amount === "string" ? parseFloat(amount) : Number(amount || 0);
  if (Number.isNaN(num)) return "₹0";
  const formatted = num.toLocaleString("en-IN", {
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `₹${formatted}`;
}

export function isExpressSlot(scheduledSlot, serviceSlug) {
  const slot = (scheduledSlot || "").toLowerCase();
  if (slot.includes("asap") || slot.includes("express") || slot.includes("45 min")) {
    return true;
  }
  return serviceSlug === "puncture" && slot.includes("now");
}

export function isNoVehiclePlaceholder(bikeNumberText) {
  if (!bikeNumberText) return true;
  return String(bikeNumberText).trim().toUpperCase().startsWith("NO-VEHICLE-");
}

export function formatVehicleSummary(ticket) {
  const isRoadsideNoVehicle = isNoVehiclePlaceholder(ticket?.bike_number_text);
  const brandModel = [ticket?.bike_brand, ticket?.bike_model].filter(Boolean).join(" ").trim();
  const title = brandModel || (isRoadsideNoVehicle ? "No Vehicle Linked" : "2-Wheeler");
  const regNumber = !isRoadsideNoVehicle
    ? String(ticket?.bike_number_text || "").trim()
    : "Roadside / Unregistered";

  let fuelBadge = ticket?.vehicle_type || "ICE";
  if (fuelBadge.toUpperCase() === "EV") fuelBadge = "EV";
  else if (fuelBadge.toLowerCase() === "general") fuelBadge = "General";
  else fuelBadge = "ICE";

  return {
    title,
    regNumber,
    fuelBadge,
    isRoadsideNoVehicle,
  };
}

export function extractCustomerIssueNotes(issueDescription) {
  if (!issueDescription) return null;
  const trimmed = String(issueDescription).trim();
  if (!trimmed) return null;

  const notesIdx = trimmed.indexOf("| Notes:");
  if (notesIdx !== -1) {
    const extracted = trimmed.slice(notesIdx + "| Notes:".length).trim();
    return extracted || null;
  }

  if (!trimmed.includes("| Slot:")) {
    return trimmed;
  }

  return null;
}

export function stripGpsFromLocationText(locationText) {
  if (!locationText) return "";
  const gpsIdx = locationText.indexOf("| GPS:");
  return (gpsIdx !== -1 ? locationText.slice(0, gpsIdx) : locationText).trim();
}

export function resolveAddressInfo(ticket, addressObj) {
  let cleanText = "";
  let label = addressObj?.label || null;

  if (addressObj) {
    cleanText = [
      addressObj.house_flat,
      addressObj.street_area,
      addressObj.landmark,
      addressObj.city,
      addressObj.state,
      addressObj.pincode,
    ]
      .filter((v) => v && String(v).trim())
      .map((v) => String(v).trim())
      .join(", ");
  }

  if (!cleanText && ticket?.location) {
    cleanText = stripGpsFromLocationText(ticket.location);
  }

  let mapsUrl = null;
  let lat = null;
  let lng = null;

  if (
    addressObj &&
    addressObj.latitude != null &&
    addressObj.longitude != null &&
    !Number.isNaN(Number(addressObj.latitude)) &&
    !Number.isNaN(Number(addressObj.longitude))
  ) {
    lat = Number(addressObj.latitude);
    lng = Number(addressObj.longitude);
    mapsUrl = `https://www.google.com/maps?q=${lat},${lng}`;
  } else if (ticket?.location) {
    const gpsMatch = ticket.location.match(/https:\/\/maps\.google\.com\/\?q=([0-9.-]+),([0-9.-]+)/i);
    if (gpsMatch?.[1] && gpsMatch?.[2]) {
      lat = Number(gpsMatch[1]);
      lng = Number(gpsMatch[2]);
      mapsUrl = `https://www.google.com/maps?q=${lat},${lng}`;
    } else if (cleanText) {
      mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cleanText)}`;
    }
  } else if (cleanText) {
    mapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cleanText)}`;
  }

  return {
    text: cleanText || "Doorstep address not specified",
    label,
    city: addressObj?.city || null,
    mapsUrl,
    lat,
    lng,
  };
}

export function formatElapsedTimer(startedAt, nowMs = Date.now()) {
  if (!startedAt) return "0m 00s";
  const startMs = new Date(startedAt).getTime();
  if (Number.isNaN(startMs)) return "0m 00s";

  const totalSecs = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const hrs = Math.floor(totalSecs / 3600);
  const mins = Math.floor((totalSecs % 3600) / 60);
  const secs = totalSecs % 60;

  const pad = (n) => (n < 10 ? `0${n}` : `${n}`);
  if (hrs > 0) {
    return `${hrs}h ${pad(mins)}m ${pad(secs)}s`;
  }
  return `${mins}m ${pad(secs)}s`;
}

export function formatServiceDuration(serviceDuration, startIso, endIso) {
  if (serviceDuration && typeof serviceDuration === "string") {
    const hms = serviceDuration.match(/^(\d+):(\d{2}):(\d{2})/);
    if (hms) {
      const h = parseInt(hms[1], 10);
      const m = parseInt(hms[2], 10);
      const s = parseInt(hms[3], 10);
      if (h > 0) return `${h}h ${m}m`;
      if (m > 0) return s > 0 ? `${m}m ${s}s` : `${m}m`;
      return `${s}s`;
    }
    return serviceDuration;
  }

  if (startIso && endIso) {
    const startMs = new Date(startIso).getTime();
    const endMs = new Date(endIso).getTime();
    if (!Number.isNaN(startMs) && !Number.isNaN(endMs) && endMs >= startMs) {
      const totalMins = Math.floor((endMs - startMs) / 60000);
      const hrs = Math.floor(totalMins / 60);
      const mins = totalMins % 60;
      if (hrs > 0) return `${hrs}h ${mins}m`;
      if (mins > 0) return `${mins}m`;
      const secs = Math.max(1, Math.floor((endMs - startMs) / 1000));
      return `${secs}s`;
    }
  }

  return "-";
}

export function normalizeIndianPhone(raw) {
  const onlyDigits = String(raw || "").replace(/\D/g, "");
  const digits = onlyDigits.length >= 10 ? onlyDigits.slice(-10) : onlyDigits;
  return {
    digits,
    isValid: /^\d{10}$/.test(digits),
  };
}

export function formatDateShort(val) {
  if (!val) return "-";
  const d = typeof val === "string" && /^\d{4}-\d{2}-\d{2}$/.test(val)
    ? new Date(`${val}T00:00:00`)
    : new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(val) {
  if (!val) return "-";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getLocalTodayStr() {
  return new Date().toLocaleDateString("en-CA");
}
