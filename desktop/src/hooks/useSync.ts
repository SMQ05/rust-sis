import { useState, useEffect, useCallback } from 'react';

export interface SyncState {
  isOnline: boolean;
  isSyncing: boolean;
  pendingChanges: number;
  conflicts: number;
  lastSync: string | null;
  lastError: string | null;
}

export function useSync() {
  const [status, setStatus] = useState<SyncState>({
    isOnline: true,
    isSyncing: false,
    pendingChanges: 0,
    conflicts: 0,
    lastSync: null,
    lastError: null,
  });

  const [progress, setProgress] = useState<any>(null);

  useEffect(() => {
    // Get initial status
    loadStatus();

    // Subscribe to status changes
    const unsubscribeStatus = window.electronAPI?.sync.onStatusChange((newStatus) => {
      setStatus(newStatus);
    });

    // Subscribe to progress updates
    const unsubscribeProgress = window.electronAPI?.sync.onProgress((prog) => {
      setProgress(prog);
    });

    return () => {
      unsubscribeStatus?.();
      unsubscribeProgress?.();
    };
  }, []);

  const loadStatus = async () => {
    try {
      const status = await window.electronAPI?.sync.getStatus();
      if (status) {
        setStatus(status);
      }
    } catch (error) {
      console.error('Failed to load sync status:', error);
    }
  };

  const triggerSync = useCallback(async () => {
    try {
      await window.electronAPI?.sync.trigger();
    } catch (error) {
      console.error('Sync failed:', error);
    }
  }, []);

  const getQueue = useCallback(async () => {
    try {
      return await window.electronAPI?.sync.getQueue() || [];
    } catch (error) {
      console.error('Failed to get queue:', error);
      return [];
    }
  }, []);

  const resolveConflict = useCallback(async (conflictId: string, resolution: 'local' | 'server' | 'merge') => {
    try {
      await window.electronAPI?.sync.resolveConflict(conflictId, resolution);
    } catch (error) {
      console.error('Failed to resolve conflict:', error);
      throw error;
    }
  }, []);

  return {
    status,
    progress,
    pendingChanges: status.pendingChanges,
    triggerSync,
    getQueue,
    resolveConflict,
    refresh: loadStatus,
  };
}
