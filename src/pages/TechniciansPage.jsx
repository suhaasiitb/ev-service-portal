import { useState } from "react";
import { useOutletContext } from "react-router-dom";
import TechnicianRosterTab from "../components/technician/TechnicianRosterTab";
import PendingApprovalsTab from "../components/technician/PendingApprovalsTab";
import AttendanceHistoryTab from "../components/technician/AttendanceHistoryTab";
import TechnicianDetailsDrawer from "../components/technician/TechnicianDetailsDrawer";
import RejectAttendanceModal from "../components/technician/RejectAttendanceModal";
import { useTechnicianAttendance } from "../hooks/useTechnicianAttendance";
import { useTechnicians } from "../hooks/useTechnicians";

export default function TechniciansPage() {
  const { session } = useOutletContext() || {};

  const {
    attendance,
    pendingCount,
    loading: loadingAttendance,
    approveAttendance,
    disapproveAttendance,
  } = useTechnicianAttendance(null);

  const {
    technicians,
    stations,
    loading: loadingTechnicians,
    updatingId,
    updatingShiftId,
    updatingPhoneId,
    addingTechnician,
    selectedDate,
    setSelectedDate,
    updateTechnicianStation,
    updateTechnicianShift,
    updateTechnicianPhone,
    addTechnician,
  } = useTechnicians();

  const [activeTab, setActiveTab] = useState("roster");
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [rejectRecord, setRejectRecord] = useState(null);
  const [rejectIsCheckOut, setRejectIsCheckOut] = useState(false);

  const handleApprove = async (record, isCheckOut = false) => {
    if (!confirm("Are you sure you want to approve this attendance?")) return;
    const { error } = await approveAttendance(
      record.id,
      session?.user?.id,
      isCheckOut
    );
    if (error) alert("Failed to approve: " + error.message);
    else alert("✅ Attendance approved!");
  };

  const handleRejectClick = (record, isCheckOut = false) => {
    setRejectRecord(record);
    setRejectIsCheckOut(isCheckOut);
    setRejectModalOpen(true);
  };

  const handleConfirmReject = async (reason) => {
    const { error } = await disapproveAttendance(
      rejectRecord.id,
      session?.user?.id,
      reason,
      rejectIsCheckOut
    );
    if (error) alert("Failed to reject: " + error.message);
    else {
      alert("❌ Attendance disapproved.");
      setRejectModalOpen(false);
      setRejectRecord(null);
    }
  };

  const openDrawer = (record) => {
    setSelectedRecord(record);
    setDrawerOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
          Technician Management
        </h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Manage assigned stations for geo-fenced attendance, Twilio SMS OTP phones, 10-hour shifts, and selfie approvals.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-6 overflow-x-auto">
        <button
          onClick={() => setActiveTab("roster")}
          className={`pb-3.5 text-sm font-bold flex items-center gap-2 border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === "roster"
              ? "border-teal-600 text-teal-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <span>👨‍🔧 Roster & Assigned Stations</span>
          <span className="bg-teal-50 text-teal-700 border border-teal-200 px-2 py-0.5 rounded-full text-xs">
            {technicians.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab("pending")}
          className={`pb-3.5 text-sm font-bold flex items-center gap-2 border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === "pending"
              ? "border-amber-500 text-amber-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          <span>Pending Geo Approvals</span>
          {pendingCount > 0 && (
            <span className="bg-amber-100 text-amber-800 border border-amber-200 px-2 py-0.5 rounded-full text-xs">
              {pendingCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab("history")}
          className={`pb-3.5 text-sm font-bold border-b-2 whitespace-nowrap transition-colors cursor-pointer ${
            activeTab === "history"
              ? "border-teal-600 text-teal-700"
              : "border-transparent text-slate-500 hover:text-slate-800"
          }`}
        >
          Attendance History & Logs
        </button>
      </div>

      {/* Content */}
      <div>
        {activeTab === "roster" && (
          <TechnicianRosterTab
            technicians={technicians}
            stations={stations}
            loading={loadingTechnicians}
            updatingId={updatingId}
            updatingShiftId={updatingShiftId}
            updatingPhoneId={updatingPhoneId}
            addingTechnician={addingTechnician}
            selectedDate={selectedDate}
            onDateChange={setSelectedDate}
            onUpdateStation={updateTechnicianStation}
            onUpdateShift={updateTechnicianShift}
            onUpdatePhone={updateTechnicianPhone}
            onAddTechnician={addTechnician}
          />
        )}

        {activeTab === "pending" &&
          (loadingAttendance ? (
            <div className="text-center py-16 text-slate-500 font-medium">
              Loading attendance approvals...
            </div>
          ) : (
            <PendingApprovalsTab
              attendance={attendance}
              onApprove={handleApprove}
              onReject={handleRejectClick}
              onViewDetails={openDrawer}
            />
          ))}

        {activeTab === "history" &&
          (loadingAttendance ? (
            <div className="text-center py-16 text-slate-500 font-medium">
              Loading attendance history...
            </div>
          ) : (
            <AttendanceHistoryTab
              attendance={attendance}
              onViewDetails={openDrawer}
            />
          ))}
      </div>

      {/* Drawers & Modals */}
      <TechnicianDetailsDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        record={selectedRecord}
      />

      <RejectAttendanceModal
        open={rejectModalOpen}
        onClose={() => setRejectModalOpen(false)}
        onConfirm={handleConfirmReject}
        record={rejectRecord}
      />
    </div>
  );
}
