import React, { useEffect, useState } from 'react';
import { Routes, Route, Link, useLocation } from 'react-router-dom';
import { 
  Wifi, 
  WifiOff, 
  RefreshCw, 
  Users, 
  ClipboardCheck, 
  BookOpen, 
  Settings, 
  AlertCircle,
  Database,
  Menu,
  X
} from 'lucide-react';
import OfflineAttendance from './components/offline/OfflineAttendance';
import OfflineGradebook from './components/offline/OfflineGradebook';
import SyncStatus from './components/offline/SyncStatus';
import ConflictResolver from './components/offline/ConflictResolver';
import HardwarePanel from './components/HardwarePanel';
import ExportPanel from './components/ExportPanel';
import { useSync } from './hooks/useSync';
import { useOnlineStatus } from './hooks/useOnlineStatus';

interface NavItem {
  path: string;
  label: string;
  icon: React.ReactNode;
}

const navItems: NavItem[] = [
  { path: '/', label: 'Dashboard', icon: <Users size={20} /> },
  { path: '/attendance', label: 'Attendance', icon: <ClipboardCheck size={20} /> },
  { path: '/grades', label: 'Gradebook', icon: <BookOpen size={20} /> },
  { path: '/sync', label: 'Sync Status', icon: <Database size={20} /> },
  { path: '/conflicts', label: 'Conflicts', icon: <AlertCircle size={20} /> },
  { path: '/hardware', label: 'Hardware', icon: <Settings size={20} /> },
  { path: '/export', label: 'Export', icon: <Database size={20} /> },
];

function App() {
  const location = useLocation();
  const { isOnline } = useOnlineStatus();
  const { status, triggerSync, pendingChanges } = useSync();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [showUpdateNotification, setShowUpdateNotification] = useState(false);
  const [updateInfo, setUpdateInfo] = useState<any>(null);

  useEffect(() => {
    // Listen for update events
    const unsubscribeAvailable = window.electronAPI?.updates.onAvailable((info) => {
      setUpdateInfo(info);
      setShowUpdateNotification(true);
    });

    // Listen for deep links
    const unsubscribeDeepLink = window.electronAPI?.deepLink.onDeepLink((data) => {
      console.log('Deep link received:', data);
      // Handle deep link navigation
    });

    // Listen for menu events
    const unsubscribeSyncSettings = window.electronAPI?.menu.onSyncSettings(() => {
      // Navigate to sync settings
    });

    const unsubscribeSyncQueue = window.electronAPI?.menu.onSyncQueue(() => {
      // Navigate to sync queue
    });

    return () => {
      unsubscribeAvailable?.();
      unsubscribeDeepLink?.();
      unsubscribeSyncSettings?.();
      unsubscribeSyncQueue?.();
    };
  }, []);

  const handleSync = async () => {
    await triggerSync();
  };

  const handleInstallUpdate = () => {
    // The update will be installed when app quits
    setShowUpdateNotification(false);
  };

  return (
    <div className="app-container">
      {/* Top Bar */}
      <header className="top-bar">
        <div className="top-bar-left">
          <button 
            className="menu-toggle"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <h1 className="app-title">SIS Desktop</h1>
        </div>
        
        <div className="top-bar-right">
          {/* Online/Offline Indicator */}
          <div className={`status-indicator ${isOnline ? 'online' : 'offline'}`}>
            {isOnline ? <Wifi size={16} /> : <WifiOff size={16} />}
            <span>{isOnline ? 'Online' : 'Offline'}</span>
          </div>

          {/* Sync Status */}
          <button 
            className={`sync-button ${status.isSyncing ? 'syncing' : ''}`}
            onClick={handleSync}
            disabled={status.isSyncing || !isOnline}
          >
            <RefreshCw size={16} className={status.isSyncing ? 'spin' : ''} />
            <span>Sync</span>
            {pendingChanges > 0 && (
              <span className="sync-badge">{pendingChanges}</span>
            )}
          </button>

          {/* Last Sync Time */}
          {status.lastSync && (
            <span className="last-sync">
              Last sync: {new Date(status.lastSync).toLocaleTimeString()}
            </span>
          )}
        </div>
      </header>

      {/* Main Layout */}
      <div className="main-layout">
        {/* Sidebar */}
        <aside className={`sidebar ${sidebarOpen ? 'open' : 'closed'}`}>
          <nav className="sidebar-nav">
            {navItems.map((item) => (
              <Link
                key={item.path}
                to={item.path}
                className={`nav-item ${location.pathname === item.path ? 'active' : ''}`}
              >
                {item.icon}
                <span>{item.label}</span>
              </Link>
            ))}
          </nav>

          {/* Sync Info Panel */}
          <div className="sync-info">
            <h3>Sync Status</h3>
            <div className="sync-info-item">
              <span>Pending:</span>
              <span className={pendingChanges > 0 ? 'warning' : ''}>
                {pendingChanges} changes
              </span>
            </div>
            <div className="sync-info-item">
              <span>Conflicts:</span>
              <span className={status.conflicts > 0 ? 'error' : ''}>
                {status.conflicts} issues
              </span>
            </div>
            {status.lastError && (
              <div className="sync-error">
                <AlertCircle size={14} />
                <span>Sync failed</span>
              </div>
            )}
          </div>

          {/* Version Info */}
          <div className="version-info">
            <span>v{window.electronAPI?.app?.getVersion?.() || '1.0.0'}</span>
          </div>
        </aside>

        {/* Main Content */}
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/attendance" element={<OfflineAttendance />} />
            <Route path="/grades" element={<OfflineGradebook />} />
            <Route path="/sync" element={<SyncStatus />} />
            <Route path="/conflicts" element={<ConflictResolver />} />
            <Route path="/hardware" element={<HardwarePanel />} />
            <Route path="/export" element={<ExportPanel />} />
          </Routes>
        </main>
      </div>

      {/* Update Notification */}
      {showUpdateNotification && (
        <div className="update-notification">
          <div className="update-content">
            <h3>Update Available</h3>
            <p>Version {updateInfo?.version} is ready to install.</p>
            <div className="update-actions">
              <button onClick={() => setShowUpdateNotification(false)}>
                Later
              </button>
              <button className="primary" onClick={handleInstallUpdate}>
                Install Now
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Dashboard Component
function Dashboard() {
  return (
    <div className="dashboard">
      <h2>Dashboard</h2>
      <div className="dashboard-grid">
        <DashboardCard 
          title="Students" 
          value="0" 
          icon={<Users size={32} />}
          color="#3b82f6"
        />
        <DashboardCard 
          title="Today's Attendance" 
          value="0" 
          icon={<ClipboardCheck size={32} />}
          color="#10b981"
        />
        <DashboardCard 
          title="Pending Grades" 
          value="0" 
          icon={<BookOpen size={32} />}
          color="#f59e0b"
        />
        <DashboardCard 
          title="Sync Queue" 
          value="0" 
          icon={<Database size={32} />}
          color="#8b5cf6"
        />
      </div>
      
      <div className="quick-actions">
        <h3>Quick Actions</h3>
        <div className="action-buttons">
          <Link to="/attendance" className="action-button">
            <ClipboardCheck size={24} />
            <span>Take Attendance</span>
          </Link>
          <Link to="/grades" className="action-button">
            <BookOpen size={24} />
            <span>Enter Grades</span>
          </Link>
          <Link to="/sync" className="action-button">
            <RefreshCw size={24} />
            <span>Sync Data</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

// Dashboard Card Component
function DashboardCard({ 
  title, 
  value, 
  icon, 
  color 
}: { 
  title: string; 
  value: string; 
  icon: React.ReactNode; 
  color: string;
}) {
  return (
    <div className="dashboard-card" style={{ borderLeftColor: color }}>
      <div className="dashboard-card-icon" style={{ color }}>
        {icon}
      </div>
      <div className="dashboard-card-content">
        <span className="dashboard-card-value">{value}</span>
        <span className="dashboard-card-title">{title}</span>
      </div>
    </div>
  );
}

export default App;
