import React, { useState, useEffect } from 'react';
import { 
  RefreshCw, 
  CheckCircle2, 
  AlertCircle, 
  Clock, 
  Database,
  Trash2,
  Play,
  Pause,
  Settings,
  Download,
  Upload,
  X
} from 'lucide-react';
import { useSync } from '../../hooks/useSync';
import { useDatabase } from '../../hooks/useDatabase';
import { format } from 'date-fns';

interface QueueItem {
  id: string;
  table_name: string;
  record_id: string;
  operation: 'create' | 'update' | 'delete';
  created_at: string;
  retry_count: number;
  error_message?: string;
}

export default function SyncStatus() {
  const { status, progress, triggerSync, getQueue } = useSync();
  const { all, run } = useDatabase();
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const [syncConfig, setSyncConfig] = useState({
    autoSync: true,
    syncInterval: 60,
    conflictResolution: 'manual',
  });

  useEffect(() => {
    loadQueue();
    const interval = setInterval(loadQueue, 5000);
    return () => clearInterval(interval);
  }, []);

  const loadQueue = async () => {
    try {
      const items = await getQueue();
      setQueue(items);
    } catch (error) {
      console.error('Failed to load queue:', error);
    }
  };

  const clearQueue = async () => {
    if (!confirm('Are you sure you want to clear the sync queue? This will remove all pending changes.')) {
      return;
    }

    try {
      await run('DELETE FROM sync_queue');
      setQueue([]);
    } catch (error) {
      console.error('Failed to clear queue:', error);
    }
  };

  const handleSync = async () => {
    await triggerSync();
    await loadQueue();
  };

  const getOperationIcon = (operation: string) => {
    switch (operation) {
      case 'create':
        return <Download size={14} className="op-create" />;
      case 'update':
        return <RefreshCw size={14} className="op-update" />;
      case 'delete':
        return <Trash2 size={14} className="op-delete" />;
      default:
        return null;
    }
  };

  const getTableLabel = (tableName: string) => {
    const labels: Record<string, string> = {
      attendance: 'Attendance',
      grades: 'Grades',
      students: 'Students',
      classes: 'Classes',
      subjects: 'Subjects',
    };
    return labels[tableName] || tableName;
  };

  return (
    <div className="sync-status-page">
      <div className="sync-header">
        <h2>Sync Status</h2>
        <div className="header-actions">
          <button className="btn-icon" onClick={() => setShowSettings(true)}>
            <Settings size={18} />
          </button>
          <button 
            className={`sync-now-btn ${status.isSyncing ? 'syncing' : ''}`}
            onClick={handleSync}
            disabled={status.isSyncing || !status.isOnline}
          >
            <RefreshCw size={16} className={status.isSyncing ? 'spin' : ''} />
            <span>{status.isSyncing ? 'Syncing...' : 'Sync Now'}</span>
          </button>
        </div>
      </div>

      {/* Status Overview */}
      <div className="status-overview">
        <div className={`status-card ${status.isOnline ? 'online' : 'offline'}`}>
          <div className="status-icon">
            {status.isOnline ? <CheckCircle2 size={32} /> : <AlertCircle size={32} />}
          </div>
          <div className="status-info">
            <span className="status-label">Connection</span>
            <span className="status-value">
              {status.isOnline ? 'Online' : 'Offline'}
            </span>
          </div>
        </div>

        <div className="status-card">
          <div className="status-icon">
            <Database size={32} />
          </div>
          <div className="status-info">
            <span className="status-label">Pending Changes</span>
            <span className="status-value">{status.pendingChanges}</span>
          </div>
        </div>

        <div className="status-card">
          <div className="status-icon">
            <AlertCircle size={32} />
          </div>
          <div className="status-info">
            <span className="status-label">Conflicts</span>
            <span className="status-value">{status.conflicts}</span>
          </div>
        </div>

        <div className="status-card">
          <div className="status-icon">
            <Clock size={32} />
          </div>
          <div className="status-info">
            <span className="status-label">Last Sync</span>
            <span className="status-value">
              {status.lastSync 
                ? format(new Date(status.lastSync), 'MMM d, HH:mm')
                : 'Never'}
            </span>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      {progress && (
        <div className="sync-progress">
          <div className="progress-header">
            <span>Syncing... {progress.completed}/{progress.total}</span>
            <span>{Math.round((progress.completed / progress.total) * 100)}%</span>
          </div>
          <div className="progress-bar">
            <div 
              className="progress-fill"
              style={{ width: `${(progress.completed / progress.total) * 100}%` }}
            />
          </div>
          <div className="progress-stats">
            <span className="success">✓ {progress.succeeded} succeeded</span>
            {progress.failed > 0 && (
              <span className="error">✗ {progress.failed} failed</span>
            )}
            {progress.conflicts > 0 && (
              <span className="warning">⚠ {progress.conflicts} conflicts</span>
            )}
          </div>
        </div>
      )}

      {/* Sync Queue */}
      <div className="sync-queue-section">
        <div className="section-header">
          <h3>Sync Queue</h3>
          <div className="section-actions">
            <button 
              className="btn-text"
              onClick={clearQueue}
              disabled={queue.length === 0}
            >
              <Trash2 size={14} />
              Clear Queue
            </button>
            <button className="btn-text" onClick={loadQueue}>
              <RefreshCw size={14} />
              Refresh
            </button>
          </div>
        </div>

        {queue.length === 0 ? (
          <div className="empty-queue">
            <CheckCircle2 size={48} className="empty-icon" />
            <p>All changes are synced!</p>
            <span>Your local data is up to date with the server.</span>
          </div>
        ) : (
          <div className="queue-list">
            <table className="queue-table">
              <thead>
                <tr>
                  <th>Operation</th>
                  <th>Table</th>
                  <th>Record ID</th>
                  <th>Created</th>
                  <th>Retries</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {queue.map((item) => (
                  <tr key={item.id} className={item.retry_count > 0 ? 'has-error' : ''}>
                    <td>
                      <span className={`op-badge op-${item.operation}`}>
                        {getOperationIcon(item.operation)}
                        {item.operation}
                      </span>
                    </td>
                    <td>{getTableLabel(item.table_name)}</td>
                    <td className="record-id">{item.record_id.substring(0, 8)}...</td>
                    <td>{format(new Date(item.created_at), 'MMM d, HH:mm')}</td>
                    <td>
                      {item.retry_count > 0 ? (
                        <span className="retry-count">{item.retry_count}/5</span>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td>
                      {item.retry_count >= 5 ? (
                        <span className="status-error">Failed</span>
                      ) : item.error_message ? (
                        <span className="status-warning" title={item.error_message}>
                          Retry
                        </span>
                      ) : (
                        <span className="status-pending">Pending</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Last Error */}
      {status.lastError && (
        <div className="sync-error-banner">
          <AlertCircle size={20} />
          <span>Last sync failed: {status.lastError}</span>
        </div>
      )}

      {/* Settings Modal */}
      {showSettings && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h3>Sync Settings</h3>
              <button className="btn-icon" onClick={() => setShowSettings(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>
                  <input
                    type="checkbox"
                    checked={syncConfig.autoSync}
                    onChange={(e) => setSyncConfig({ ...syncConfig, autoSync: e.target.checked })}
                  />
                  Enable auto-sync
                </label>
              </div>

              <div className="form-group">
                <label>Sync Interval (seconds)</label>
                <input
                  type="number"
                  min="10"
                  max="3600"
                  value={syncConfig.syncInterval}
                  onChange={(e) => setSyncConfig({ ...syncConfig, syncInterval: parseInt(e.target.value) || 60 })}
                  disabled={!syncConfig.autoSync}
                />
              </div>

              <div className="form-group">
                <label>Conflict Resolution</label>
                <select
                  value={syncConfig.conflictResolution}
                  onChange={(e) => setSyncConfig({ ...syncConfig, conflictResolution: e.target.value })}
                >
                  <option value="manual">Manual (Review conflicts)</option>
                  <option value="local">Always use local changes</option>
                  <option value="server">Always use server changes</option>
                  <option value="last-write-wins">Last write wins</option>
                </select>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn-secondary" onClick={() => setShowSettings(false)}>
                Cancel
              </button>
              <button className="btn-primary" onClick={() => setShowSettings(false)}>
                Save Settings
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
