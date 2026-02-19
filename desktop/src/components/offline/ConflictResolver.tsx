import React, { useState, useEffect } from 'react';
import { 
  AlertTriangle, 
  Check, 
  X, 
  Server, 
  Laptop, 
  GitMerge,
  RefreshCw,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { useSync } from '../../hooks/useSync';
import { useDatabase } from '../../hooks/useDatabase';
import { format } from 'date-fns';

interface Conflict {
  id: string;
  table_name: string;
  record_id: string;
  local_data: string;
  server_data: string;
  conflict_type: string;
  created_at: string;
  resolved: boolean;
  resolution?: string;
}

export default function ConflictResolver() {
  const { resolveConflict } = useSync();
  const { all, run } = useDatabase();
  const [conflicts, setConflicts] = useState<Conflict[]>([]);
  const [loading, setLoading] = useState(false);
  const [expandedConflict, setExpandedConflict] = useState<string | null>(null);
  const [resolving, setResolving] = useState<string | null>(null);

  useEffect(() => {
    loadConflicts();
    
    // Listen for new conflicts
    const unsubscribe = window.electronAPI?.sync.onStatusChange(() => {
      loadConflicts();
    });

    return () => {
      unsubscribe?.();
    };
  }, []);

  const loadConflicts = async () => {
    setLoading(true);
    try {
      const result = await all('SELECT * FROM conflicts WHERE resolved = 0 ORDER BY created_at DESC');
      setConflicts(result || []);
    } catch (error) {
      console.error('Failed to load conflicts:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleResolve = async (conflictId: string, resolution: 'local' | 'server' | 'merge') => {
    setResolving(conflictId);
    try {
      await resolveConflict(conflictId, resolution);
      await loadConflicts();
    } catch (error) {
      console.error('Failed to resolve conflict:', error);
      alert('Failed to resolve conflict. Please try again.');
    } finally {
      setResolving(null);
    }
  };

  const getTableLabel = (tableName: string) => {
    const labels: Record<string, string> = {
      attendance: 'Attendance Record',
      grades: 'Grade Entry',
      students: 'Student',
      classes: 'Class',
      subjects: 'Subject',
    };
    return labels[tableName] || tableName;
  };

  const formatData = (data: string) => {
    try {
      const parsed = JSON.parse(data);
      return JSON.stringify(parsed, null, 2);
    } catch {
      return data;
    }
  };

  const getConflictSummary = (conflict: Conflict) => {
    const local = JSON.parse(conflict.local_data);
    const server = JSON.parse(conflict.server_data);
    
    const differences: string[] = [];
    const allKeys = new Set([...Object.keys(local), ...Object.keys(server)]);
    
    for (const key of allKeys) {
      if (JSON.stringify(local[key]) !== JSON.stringify(server[key])) {
        differences.push(key);
      }
    }
    
    return differences;
  };

  if (loading) {
    return (
      <div className="conflict-resolver">
        <div className="loading-spinner">
          <RefreshCw size={32} className="spin" />
          <p>Loading conflicts...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="conflict-resolver">
      <div className="resolver-header">
        <div className="header-left">
          <h2>Conflict Resolution</h2>
          <p>Review and resolve data conflicts between your local changes and server data.</p>
        </div>
        <div className="header-actions">
          <button className="btn-secondary" onClick={loadConflicts}>
            <RefreshCw size={16} />
            Refresh
          </button>
        </div>
      </div>

      {conflicts.length === 0 ? (
        <div className="no-conflicts">
          <Check size={48} className="success-icon" />
          <h3>No Conflicts</h3>
          <p>All data is in sync. No conflicts require your attention.</p>
        </div>
      ) : (
        <div className="conflicts-list">
          <div className="conflicts-summary">
            <AlertTriangle size={20} className="warning-icon" />
            <span>{conflicts.length} conflict{conflicts.length !== 1 ? 's' : ''} need{conflicts.length === 1 ? 's' : ''} resolution</span>
          </div>

          {conflicts.map((conflict) => {
            const isExpanded = expandedConflict === conflict.id;
            const differences = getConflictSummary(conflict);
            const local = JSON.parse(conflict.local_data);
            const server = JSON.parse(conflict.server_data);

            return (
              <div 
                key={conflict.id} 
                className={`conflict-card ${isExpanded ? 'expanded' : ''}`}
              >
                <div 
                  className="conflict-header"
                  onClick={() => setExpandedConflict(isExpanded ? null : conflict.id)}
                >
                  <div className="conflict-info">
                    <span className="conflict-type">{getTableLabel(conflict.table_name)}</span>
                    <span className="conflict-date">
                      {format(new Date(conflict.created_at), 'MMM d, yyyy HH:mm')}
                    </span>
                  </div>
                  <div className="conflict-meta">
                    <span className="diff-count">
                      {differences.length} field{differences.length !== 1 ? 's' : ''} differ
                    </span>
                    {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                  </div>
                </div>

                <div className="conflict-preview">
                  <div className="preview-item local">
                    <Laptop size={14} />
                    <span>Your version</span>
                  </div>
                  <div className="vs-divider">VS</div>
                  <div className="preview-item server">
                    <Server size={14} />
                    <span>Server version</span>
                  </div>
                </div>

                {isExpanded && (
                  <div className="conflict-details">
                    <div className="diff-list">
                      <h4>Changed Fields:</h4>
                      <ul>
                        {differences.map(field => (
                          <li key={field}>
                            <code>{field}</code>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="comparison">
                      <div className="comparison-side local">
                        <div className="side-header">
                          <Laptop size={16} />
                          <span>Your Local Version</span>
                        </div>
                        <pre className="data-preview">
                          {formatData(conflict.local_data)}
                        </pre>
                      </div>

                      <div className="comparison-side server">
                        <div className="side-header">
                          <Server size={16} />
                          <span>Server Version</span>
                        </div>
                        <pre className="data-preview">
                          {formatData(conflict.server_data)}
                        </pre>
                      </div>
                    </div>

                    <div className="resolution-actions">
                      <p className="resolution-hint">
                        Choose which version to keep:
                      </p>
                      <div className="action-buttons">
                        <button
                          className="resolve-btn local"
                          onClick={() => handleResolve(conflict.id, 'local')}
                          disabled={resolving === conflict.id}
                        >
                          <Laptop size={16} />
                          <span>Keep Local</span>
                          <small>Your changes will be uploaded</small>
                        </button>

                        <button
                          className="resolve-btn merge"
                          onClick={() => handleResolve(conflict.id, 'merge')}
                          disabled={resolving === conflict.id}
                        >
                          <GitMerge size={16} />
                          <span>Merge Both</span>
                          <small>Combine both versions</small>
                        </button>

                        <button
                          className="resolve-btn server"
                          onClick={() => handleResolve(conflict.id, 'server')}
                          disabled={resolving === conflict.id}
                        >
                          <Server size={16} />
                          <span>Keep Server</span>
                          <small>Your local changes will be discarded</small>
                        </button>
                      </div>

                      {resolving === conflict.id && (
                        <div className="resolving-indicator">
                          <RefreshCw size={16} className="spin" />
                          <span>Resolving conflict...</span>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div className="conflict-help">
        <h4>How Conflict Resolution Works</h4>
        <ul>
          <li>
            <strong>Keep Local:</strong> Your changes will overwrite the server data
          </li>
          <li>
            <strong>Keep Server:</strong> Server data will be used, your local changes will be discarded
          </li>
          <li>
            <strong>Merge Both:</strong> System will attempt to combine both versions (recommended when both have valid changes)
          </li>
        </ul>
      </div>
    </div>
  );
}
