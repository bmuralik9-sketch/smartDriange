import React, { useState, useEffect, useCallback } from "react";
import { Navbar } from "./components/layout/Navbar";
import { SimulationBar } from "./components/simulation/SimulationBar";
import { EmergencyModal } from "./components/common/EmergencyModal";
import { AssignWorkerModal } from "./components/common/AssignWorkerModal";
import { ComplaintAlertModal } from "./components/common/ComplaintAlertModal";
import { SocketProvider, useSocket } from "./context/SocketContext";
import { ThemeProvider } from "./context/ThemeContext";
import { AuthProvider, useAuth } from "./context/AuthContext";

// Pages
import { LoginPage } from "./pages/LoginPage";
import { HomePage } from "./pages/HomePage";
import { Dashboard } from "./pages/Dashboard";
import { LiveMapPage } from "./pages/LiveMapPage";
import { DrainsPage } from "./pages/DrainsPage";
import { SensorsPage } from "./pages/SensorsPage";
import { AlertsPage } from "./pages/AlertsPage";
import { RainfallPage } from "./pages/RainfallPage";
import { RoadFloodingPage } from "./pages/RoadFloodingPage";
import { WorkersPage } from "./pages/WorkersPage";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { PredictionPage } from "./pages/PredictionPage";
import { CitizenPortal } from "./pages/CitizenPortal";
import { WorkerPortal } from "./pages/WorkerPortal";
import { ComplaintsAdminPage } from "./pages/ComplaintsAdminPage";

// API
import { api } from "./services/api";

function AppContent() {
  const { currentUser } = useAuth();
  const getDefaultPage = (user) => {
    if (user?.role === "citizen") return "citizen";
    if (user?.role === "worker") return "worker";
    return "dashboard";
  };

  const [navState, setNavState] = useState(() => {
    const initialPage = getDefaultPage(currentUser);
    return { stack: [initialPage], index: 0 };
  });
  const activePage = navState.stack[navState.index] || "dashboard";

  const navigateTo = useCallback((pageId, { replace = false } = {}) => {
    setNavState((prev) => {
      const current = prev.stack[prev.index];
      if (current === pageId) return prev;
      if (replace) {
        const nextStack = [...prev.stack];
        nextStack[prev.index] = pageId;
        window.history.replaceState({ pageId, navIndex: prev.index }, "", `#${pageId}`);
        return { stack: nextStack, index: prev.index };
      }
      const nextStack = [...prev.stack.slice(0, prev.index + 1), pageId];
      const nextIndex = nextStack.length - 1;
      window.history.pushState({ pageId, navIndex: nextIndex }, "", `#${pageId}`);
      return { stack: nextStack, index: nextIndex };
    });
  }, []);

  const canGoBack = navState.index > 0;
  const canGoForward = navState.index < navState.stack.length - 1;

  const handleGoBack = useCallback(() => {
    if (canGoBack) {
      window.history.back();
    }
  }, [canGoBack]);

  const handleGoForward = useCallback(() => {
    if (canGoForward) {
      window.history.forward();
    }
  }, [canGoForward]);

  // Sync browser Back/Forward arrows with SPA page state
  useEffect(() => {
    const initialPage = getDefaultPage(currentUser);
    if (!window.history.state?.pageId) {
      window.history.replaceState({ pageId: initialPage, navIndex: 0 }, "", `#${initialPage}`);
    }

    const onPopState = (event) => {
      const state = event.state;
      setNavState((prev) => {
        if (
          state &&
          typeof state.navIndex === "number" &&
          prev.stack[state.navIndex] &&
          prev.stack[state.navIndex] === state.pageId
        ) {
          return { ...prev, index: state.navIndex };
        }
        const hashPage = window.location.hash.replace("#", "");
        if (hashPage) {
          const foundIdx = prev.stack.lastIndexOf(hashPage);
          if (foundIdx !== -1) {
            return { ...prev, index: foundIdx };
          }
          return { stack: [...prev.stack, hashPage], index: prev.stack.length };
        }
        return prev;
      });
    };

    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const [drains, setDrains] = useState([]);
  const [sensors, setSensors] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [workers, setWorkers] = useState([]);
  const [roads, setRoads] = useState([]);
  const [rainfall, setRainfall] = useState({});
  const [canals, setCanals] = useState([]);
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);

  // Modals state
  const [activeAlertForModal, setActiveAlertForModal] = useState(null);
  const [workerAssignAlert, setWorkerAssignAlert] = useState(null);

  const {
    latestEvent,
    isLiveMonitoringActive,
    activeComplaintPopup,
    setActiveComplaintPopup,
    dismissComplaintPopup,
    addNotification
  } = useSocket();

  const SEEDED_COMPLAINT_IDS = useCallback(
    () => new Set(["CMP-2026-001", "CMP-2026-002", "CMP-2026-003"]),
    []
  );

  const getDismissedPopupIds = useCallback(() => {
    try {
      const raw = sessionStorage.getItem("smart_drainage_dismissed_popups");
      return raw ? new Set(JSON.parse(raw)) : new Set();
    } catch {
      return new Set();
    }
  }, []);

  const markPopupDismissed = useCallback((complaintId) => {
    if (!complaintId) return;
    try {
      const current = getDismissedPopupIds();
      current.add(complaintId);
      sessionStorage.setItem("smart_drainage_dismissed_popups", JSON.stringify([...current]));
    } catch {
      // ignore storage errors
    }
  }, [getDismissedPopupIds]);

  const handleDismissComplaintPopup = useCallback(() => {
    if (activeComplaintPopup?.complaintId) {
      markPopupDismissed(activeComplaintPopup.complaintId);
    }
    dismissComplaintPopup();
  }, [activeComplaintPopup, dismissComplaintPopup, markPopupDismissed]);

  // Load all initial data from backend API
  const loadInitialData = useCallback(async (isSilent = false) => {
    try {
      if (!isSilent) setLoading(true);
      const [drainsRes, sensorsRes, alertsRes, workersRes, roadsRes, rainRes, canalsRes, complaintsRes] =
        await Promise.all([
          api.getDrains(),
          api.getSensors(),
          api.getAlerts(),
          api.getWorkers(),
          api.getRoadFlooding(),
          api.getRainfall(),
          api.getCanals(),
          api.getComplaints()
        ]);

      setDrains(drainsRes.data || []);
      setSensors(sensorsRes.data || []);
      setAlerts(alertsRes.data || []);
      setWorkers(workersRes.data || []);
      setRoads(roadsRes.data || []);
      setRainfall(rainRes.data || {});
      setCanals(canalsRes.data || []);
      const nextComplaints = complaintsRes.data || [];
      setComplaints((prev) => {
        if (
          prev.length === nextComplaints.length &&
          prev.every(
            (item, idx) =>
              item.complaintId === nextComplaints[idx]?.complaintId &&
              item.status === nextComplaints[idx]?.status &&
              item.assignedWorker === nextComplaints[idx]?.assignedWorker &&
              item.resolvedAt === nextComplaints[idx]?.resolvedAt
          )
        ) {
          return prev;
        }
        return nextComplaints;
      });

      // Surface any newly filed Pending citizen complaints (works across tabs/reloads too)
      const seededIds = SEEDED_COMPLAINT_IDS();
      const dismissedIds = getDismissedPopupIds();
      const newestPending = nextComplaints.find(
        (c) =>
          c.status === "Pending" &&
          !seededIds.has(c.complaintId) &&
          !dismissedIds.has(c.complaintId)
      );
      if (newestPending) {
        addNotification({
          id: `NOTIF-CMP-NEW-${newestPending.complaintId}`,
          alertId: newestPending.complaintId,
          title: `👤 New Citizen Complaint: ${newestPending.category}`,
          message: `${newestPending.location} — ${newestPending.description}`,
          time: "Just now",
          type: "COMPLAINT",
          read: false,
          data: newestPending
        });
        setActiveComplaintPopup((curr) => curr || newestPending);
      }
    } catch (err) {
      console.error("Failed to load initial municipal data:", err);
    } finally {
      if (!isSilent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (currentUser) {
      loadInitialData(false);
    }
  }, [currentUser, loadInitialData]);

  // Synchronize default page when switching role
  useEffect(() => {
    if (!currentUser) return;
    const defaultPage = getDefaultPage(currentUser);
    setNavState({ stack: [defaultPage], index: 0 });
    window.history.replaceState({ pageId: defaultPage, navIndex: 0 }, "", `#${defaultPage}`);
  }, [currentUser?.role]);

  // LIVE MONITORING FIX: Automatic resilient background polling (every 3.5s)
  useEffect(() => {
    if (!currentUser || !isLiveMonitoringActive) return;
    const interval = setInterval(() => {
      loadInitialData(true);
    }, 3500);
    return () => clearInterval(interval);
  }, [currentUser, isLiveMonitoringActive, loadInitialData]);

  // Handle real-time WebSocket events
  useEffect(() => {
    if (!latestEvent) return;

    const { type, data } = latestEvent;

    if (type === "alert_new") {
      setAlerts((prev) => [data, ...prev.filter((a) => a.alertId !== data.alertId)]);
      if (data.type === "CRITICAL" || data.riskLevel === "CRITICAL" || data.message?.includes("Blockage")) {
        setActiveAlertForModal(data);
      }
    } else if (type === "alert_update") {
      setAlerts((prev) => prev.map((a) => (a.alertId === data.alertId ? data : a)));
    } else if (type === "complaint_new") {
      setComplaints((prev) => [data, ...prev.filter((c) => c.complaintId !== data.complaintId)]);
    } else if (type === "complaint_update") {
      setComplaints((prev) => prev.map((c) => (c.complaintId === data.complaintId ? data : c)));
    } else if (type === "drain_update") {
      setDrains((prev) => prev.map((d) => (d.drainId === data.drainId ? data : d)));
    } else if (type === "sensor_update") {
      setSensors((prev) => prev.map((s) => (s.sensorId === data.sensorId ? data : s)));
    } else if (type === "worker_update") {
      setWorkers((prev) => prev.map((w) => (w.workerId === data.workerId ? data : w)));
    } else if (type === "road_update") {
      setRoads((prev) => prev.map((r) => (r.roadId === data.roadId ? data : r)));
    } else if (type === "rainfall_update") {
      setRainfall(data);
    } else if (type === "system_reset") {
      loadInitialData(false);
    }
  }, [latestEvent, loadInitialData]);

  // Alert Action Handlers
  const handleAcknowledgeAlert = async (alert) => {
    try {
      await api.updateAlert(alert.alertId, { status: "Acknowledged" });
      loadInitialData(true);
      setActiveAlertForModal(null);
    } catch (err) {
      console.error(err);
    }
  };

  const handleResolveAlert = async (alert) => {
    try {
      await api.updateAlert(alert.alertId, { status: "Resolved" });
      loadInitialData(true);
      setActiveAlertForModal(null);
    } catch (err) {
      console.error(err);
    }
  };

  const handleOpenAssignModal = (alert) => {
    setActiveAlertForModal(null);
    setWorkerAssignAlert(alert);
  };

  const handleConfirmWorkerAssign = async (alert, workerName) => {
    try {
      await api.updateAlert(alert.alertId, {
        status: "Assigned",
        assignedWorker: workerName
      });
      loadInitialData(true);
      setWorkerAssignAlert(null);
    } catch (err) {
      console.error(err);
    }
  };

  const handleAssignComplaintWorker = async (complaintId, workerLabel) => {
    try {
      markPopupDismissed(complaintId);
      await api.updateComplaint(complaintId, {
        assignedWorker: workerLabel,
        status: "Worker Dispatched"
      });
      loadInitialData(true);
    } catch (err) {
      console.error(err);
    }
  };

  const handleResolveComplaintFromPopup = async (complaintId) => {
    try {
      markPopupDismissed(complaintId);
      await api.updateComplaint(complaintId, {
        status: "Resolved",
        resolutionNotes: "Verified and resolved by municipal command."
      });
      loadInitialData(true);
    } catch (err) {
      console.error(err);
    }
  };

  // MANDATORY LOGIN GATE: Show Flipkart-Style Login Page on Startup if not authenticated
  if (!currentUser) {
    return (
      <LoginPage
        onLoginSuccess={(user) => {
          navigateTo(getDefaultPage(user), { replace: true });
        }}
      />
    );
  }

  return (
    <div className="min-h-screen text-slate-800 flex flex-col font-sans selection:bg-blue-500 selection:text-white pb-4">
      
      {/* Real-Time Simulation Trigger Bar */}
      <SimulationBar onSimulationRun={() => loadInitialData(true)} />

      {/* Main Header / Navigation */}
      <Navbar
        activePage={activePage}
        setActivePage={navigateTo}
        alerts={alerts}
        complaints={complaints}
        onOpenAlert={setActiveAlertForModal}
        canGoBack={canGoBack}
        canGoForward={canGoForward}
        onGoBack={handleGoBack}
        onGoForward={handleGoForward}
        onRefresh={() => loadInitialData(true)}
      />

      {/* Main Page Body */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5">
        {loading ? (
          <div className="flex h-96 items-center justify-center font-mono text-sm text-[#2874F0]">
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full bg-[#2874F0] animate-ping" />
              Loading AP Capital Drainage Telemetry (Vijayawada • Guntur • Mangalagiri)...
            </span>
          </div>
        ) : (
          <>
            {/* Citizen Specific Portal */}
            {activePage === "citizen" && (
              <CitizenPortal
                drains={drains}
                complaints={complaints}
                onRefresh={() => loadInitialData(true)}
              />
            )}

            {/* Worker Specific Portal */}
            {activePage === "worker" && (
              <WorkerPortal
                alerts={alerts}
                complaints={complaints}
                drains={drains}
                onRefresh={() => loadInitialData(true)}
                onNavigate={navigateTo}
              />
            )}

            {/* Government Complaints Triage */}
            {activePage === "complaints" && (
              <ComplaintsAdminPage
                complaints={complaints}
                workers={workers}
                onRefresh={() => loadInitialData(true)}
                onShowPopup={(complaint) => setActiveComplaintPopup(complaint)}
              />
            )}

            {activePage === "home" && (
              <HomePage onEnterDashboard={(page) => navigateTo(page || "dashboard")} />
            )}

            {activePage === "dashboard" && (
              <Dashboard
                drains={drains}
                sensors={sensors}
                alerts={alerts}
                workers={workers}
                roads={roads}
                rainfall={rainfall}
                onNavigate={navigateTo}
                onOpenAlert={setActiveAlertForModal}
              />
            )}

            {activePage === "map" && (
              <LiveMapPage
                drains={drains}
                sensors={sensors}
                canals={canals}
                roads={roads}
                rainfall={rainfall}
                onAssignWorker={handleOpenAssignModal}
                onOpenAlert={setActiveAlertForModal}
              />
            )}

            {activePage === "drains" && (
              <DrainsPage
                drains={drains}
                sensors={sensors}
                onAssignWorker={handleOpenAssignModal}
                onNavigate={navigateTo}
              />
            )}

            {activePage === "sensors" && (
              <SensorsPage
                sensors={sensors}
                drains={drains}
                onRefresh={() => loadInitialData(true)}
              />
            )}

            {activePage === "alerts" && (
              <AlertsPage
                alerts={alerts}
                workers={workers}
                onRefresh={() => loadInitialData(true)}
                onAssignWorker={handleOpenAssignModal}
                onNavigate={navigateTo}
              />
            )}

            {activePage === "rainfall" && (
              <RainfallPage
                rainfall={rainfall}
                onRefresh={() => loadInitialData(true)}
              />
            )}

            {activePage === "roads" && (
              <RoadFloodingPage roads={roads} onNavigate={navigateTo} />
            )}

            {activePage === "workers" && (
              <WorkersPage workers={workers} onRefresh={() => loadInitialData(true)} />
            )}

            {activePage === "analytics" && (
              <AnalyticsPage />
            )}

            {activePage === "prediction" && (
              <PredictionPage />
            )}
          </>
        )}
      </main>

      {/* Emergency Modal for Critical Blockages */}
      <EmergencyModal
        alert={activeAlertForModal}
        onClose={() => setActiveAlertForModal(null)}
        onAcknowledge={handleAcknowledgeAlert}
        onAssignWorker={handleOpenAssignModal}
        onViewMap={() => {
          setActiveAlertForModal(null);
          navigateTo("map");
        }}
        onResolve={handleResolveAlert}
      />

      {/* New Citizen Complaint Popup Modal on Government Portal */}
      {currentUser?.role === "government" && (
        <ComplaintAlertModal
          key={activeComplaintPopup?.complaintId || "complaint-popup"}
          complaint={activeComplaintPopup}
          workers={workers}
          onClose={handleDismissComplaintPopup}
          onAssignWorker={handleAssignComplaintWorker}
          onResolve={handleResolveComplaintFromPopup}
          onViewComplaints={() => {
            handleDismissComplaintPopup();
            navigateTo("complaints");
          }}
        />
      )}

      {/* Assign Sanitation Worker Modal */}
      <AssignWorkerModal
        isOpen={!!workerAssignAlert}
        onClose={() => setWorkerAssignAlert(null)}
        alert={workerAssignAlert}
        workers={workers}
        onAssign={handleConfirmWorkerAssign}
      />

      {/* Enterprise Municipal Footer */}
      <footer className="w-full px-3 sm:px-6 my-4 mt-auto">
        <div className="max-w-7xl mx-auto p-3.5 ent-card flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-slate-900">SMART DRAINAGE</span>
            <span className="ent-badge ent-badge-neutral text-[10px]">ENTERPRISE CONSOLE</span>
            <span className="text-slate-300">•</span>
            <span>Andhra Pradesh Capital Region (Vijayawada • Guntur • Mangalagiri • Tadepalli)</span>
          </div>
          <span className="ent-badge ent-badge-info text-xs">
            Signed in as: <strong className="text-blue-900 ml-1">{currentUser?.role?.toUpperCase()}</strong> ({currentUser?.name})
          </span>
        </div>
      </footer>

    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <SocketProvider>
          <AppContent />
        </SocketProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}
