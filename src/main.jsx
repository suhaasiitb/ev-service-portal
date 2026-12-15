import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import LoginPage from "./pages/LoginPage.jsx";
import RepairNowLayout from "./layouts/RepairNowLayout.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import LiveTicketsPage from "./pages/LiveTicketsPage.jsx";
import HistoricalTicketsPage from "./pages/HistoricalTicketsPage.jsx";
import SubscriptionsPage from "./pages/SubscriptionsPage.jsx";
import TechniciansPage from "./pages/TechniciansPage.jsx";
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <BrowserRouter basename="/ev-service-portal">
    <Routes>
      <Route path="/" element={<LoginPage />} />

      <Route element={<RepairNowLayout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/live-tickets" element={<LiveTicketsPage />} />
        <Route path="/historical-tickets" element={<HistoricalTicketsPage />} />
        <Route path="/subscriptions" element={<SubscriptionsPage />} />
        <Route path="/technicians" element={<TechniciansPage />} />
      </Route>

      {/* Legacy B2B routes redirect cleanly to Dashboard (or Login via RepairNowLayout if unauthenticated) */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  </BrowserRouter>
);
