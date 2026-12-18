import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { parseStaffRole } from "../utils/b2cHelpers";
import { useB2COperations } from "../hooks/useB2COperations";
import { useTechnicianAttendance } from "../hooks/useTechnicianAttendance";

export default function RepairNowLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  const [session, setSession] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);

  const [isHovered, setIsHovered] = useState(false);
  const [isPinned, setIsPinned] = useState(() => {
    try {
      return localStorage.getItem("rn_sidebar_pinned") === "true";
    } catch {
      return false;
    }
  });
  const collapsed = !isPinned && !isHovered;

  const b2cOps = useB2COperations();
  const techAttendance = useTechnicianAttendance(null);
  const { openStats, subscriptionStats } = b2cOps;
  const { pendingCount: pendingAttendanceCount } = techAttendance;

  useEffect(() => {
    let active = true;

    async function checkAuth() {
      const {
        data: { session: currentSession },
      } = await supabase.auth.getSession();

      if (!active) return;
      if (!currentSession) {
        navigate("/", { replace: true });
        return;
      }

      setSession(currentSession);

      const { data: profile, error } = await supabase
        .from("users")
        .select("id, name, email, phone, role")
        .eq("id", currentSession.user.id)
        .maybeSingle();

      if (!active) return;

      if (error || !profile) {
        setAccessDenied(true);
        setAuthLoading(false);
        return;
      }

      const parsed = parseStaffRole(profile.role);
      if (!parsed.isManagementAllowed) {
        setUserProfile({ ...profile, displayRole: parsed.displayRole });
        setAccessDenied(true);
        setAuthLoading(false);
        return;
      }

      setUserProfile({ ...profile, displayRole: parsed.displayRole });
      setAccessDenied(false);
      setAuthLoading(false);
    }

    checkAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, updatedSession) => {
      if (!updatedSession) {
        navigate("/", { replace: true });
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [navigate]);

  const togglePin = () => {
    setIsPinned((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("rn_sidebar_pinned", String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } catch (err) {
      console.error("Logout error:", err);
    } finally {
      navigate("/", { replace: true });
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-teal-600 text-white font-extrabold flex items-center justify-center animate-pulse">
            RN
          </div>
          <p className="text-sm font-medium text-slate-500">
            Loading Repair Now Operations Portal...
          </p>
        </div>
      </div>
    );
  }

  if (accessDenied) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-lg p-8 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center text-2xl">
            🔒
          </div>
          <h2 className="text-xl font-bold text-slate-900">
            Operations Portal Access Restricted
          </h2>
          <p className="text-sm text-slate-600">
            Signed in as <span className="font-semibold text-slate-900">{session?.user?.email}</span>
            {userProfile?.displayRole ? ` (${userProfile.displayRole})` : ""}. Only Operations Managers and Admins can access this portal.
          </p>
          <button
            onClick={handleLogout}
            className="w-full py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm transition-colors"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const navItems = [
    { path: "/dashboard", label: "Dashboard", icon: "📊" },
    {
      path: "/live-tickets",
      label: "Live B2C Tickets",
      icon: "🛵",
      badge: openStats.total > 0 ? openStats.total : null,
      badgeUrgent: openStats.expressOpenCount > 0 || openStats.unassignedCount > 0,
    },
    { path: "/historical-tickets", label: "Historical Tickets", icon: "🗂️" },
    {
      path: "/subscriptions",
      label: "Subscriptions",
      icon: "🪪",
      badge:
        subscriptionStats?.pendingVerificationCount > 0
          ? subscriptionStats.pendingVerificationCount
          : null,
      badgeUrgent: true,
    },
    {
      path: "/technicians",
      label: "Technician Management",
      icon: "👨‍🔧",
      badge: pendingAttendanceCount > 0 ? pendingAttendanceCount : null,
      badgeUrgent: true,
    },
  ];

  const pageTitleMap = {
    "/dashboard": "B2C Operations Dashboard",
    "/live-tickets": "Live B2C Ticket Tracking",
    "/historical-tickets": "Historical B2C Tickets",
    "/subscriptions": "Care Plan Subscriptions",
    "/technicians": "Technician Management",
  };
  const currentTitle = pageTitleMap[location.pathname] || "Repair Now Operations";

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Persistent Deep Slate Auto-Retractable Sidebar */}
      <aside
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={`${
          collapsed ? "w-20" : "w-64"
        } bg-slate-900 text-white h-screen sticky top-0 flex flex-col border-r border-slate-800 transition-all duration-200 shrink-0 z-30`}
      >
        {/* Brand Header */}
        <div className="p-4 border-b border-slate-800 flex items-center justify-between gap-2">
          <div className={`flex items-center gap-3 min-w-0 ${collapsed ? "justify-center w-full" : ""}`}>
            <div className="w-10 h-10 rounded-xl bg-teal-600 flex items-center justify-center font-extrabold text-base text-white shrink-0 shadow-sm">
              RN
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <div className="font-bold text-sm text-white tracking-tight truncate">
                  Repair Now
                </div>
                <div className="text-[11px] font-medium text-teal-400 truncate">
                  Operations Portal
                </div>
              </div>
            )}
          </div>
          {!collapsed && (
            <button
              onClick={togglePin}
              className={`p-1.5 rounded-lg transition-colors shrink-0 ${
                isPinned
                  ? "text-teal-400 bg-slate-800 hover:bg-slate-700"
                  : "text-slate-400 hover:text-white hover:bg-slate-800"
              }`}
              title={isPinned ? "Unpin Sidebar (Auto-retract)" : "Pin Sidebar Open"}
            >
              {isPinned ? "📌" : "❯"}
            </button>
          )}
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              title={collapsed ? item.label : undefined}
              className={({ isActive }) =>
                `relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  isActive
                    ? "bg-teal-600 text-white shadow-sm"
                    : "text-slate-300 hover:bg-slate-800 hover:text-white"
                } ${collapsed ? "justify-center px-2" : ""}`
              }
            >
              <span className="text-lg shrink-0">{item.icon}</span>
              {!collapsed && (
                <span className="flex-1 truncate">{item.label}</span>
              )}
              {item.badge != null && (
                <span
                  className={`${
                    collapsed ? "absolute top-1.5 right-1.5" : ""
                  } px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    item.badgeUrgent
                      ? "bg-amber-500 text-slate-950"
                      : "bg-teal-950 text-teal-200 border border-teal-500/40"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Operator Profile + Sign Out */}
        <div className="p-3 border-t border-slate-800 space-y-2.5">
          {!collapsed && (
            <div className="px-3 py-2.5 rounded-xl bg-slate-800/70 border border-slate-700/60">
              <div className="text-xs font-bold text-white truncate">
                {userProfile?.name || session?.user?.email}
              </div>
              <div className="text-[11px] text-slate-400 truncate mt-0.5">
                {userProfile?.email || session?.user?.email}
              </div>
              <span className="inline-block mt-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-teal-500/20 text-teal-300 border border-teal-500/30">
                {userProfile?.displayRole || "Admin"}
              </span>
            </div>
          )}
          <button
            onClick={handleLogout}
            title={collapsed ? "Sign Out" : undefined}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-rose-300 hover:bg-rose-500/15 hover:text-rose-200 transition-colors cursor-pointer ${
              collapsed ? "justify-center px-2" : ""
            }`}
          >
            <span className="text-base">🚪</span>
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-slate-200 px-6 py-3.5 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <h1 className="text-lg font-bold text-slate-900 truncate">
              {currentTitle}
            </h1>
            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-teal-50 text-teal-700 border border-teal-200">
              <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
              B2C Live Operations
            </span>
          </div>
          <div className="text-xs text-slate-500 font-medium hidden md:block">
            {userProfile?.email || session?.user?.email}
          </div>
        </header>

        <main className="flex-1 p-6">
          <Outlet context={{ session, userProfile, b2cOps, techAttendance }} />
        </main>
      </div>
    </div>
  );
}
