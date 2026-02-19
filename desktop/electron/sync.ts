import { BrowserWindow, net } from 'electron';
import axios, { AxiosInstance } from 'axios';
import log from 'electron-log';
import { DatabaseManager, SyncQueueItem, ConflictRecord } from './database';
import { v4 as uuidv4 } from 'uuid';

interface SyncConfig {
  apiUrl: string;
  apiKey?: string;
  syncInterval: number;
  batchSize: number;
  conflictResolution: 'last-write-wins' | 'manual';
}

interface SyncStatus {
  isOnline: boolean;
  isSyncing: boolean;
  pendingChanges: number;
  conflicts: number;
  lastSync: string | null;
  lastError: string | null;
}

export class SyncEngine {
  private db: DatabaseManager;
  private config: SyncConfig;
  private apiClient: AxiosInstance;
  private syncIntervalId: NodeJS.Timeout | null = null;
  private status: SyncStatus;
  private currentUser: any = null;

  constructor(db: DatabaseManager, config?: Partial<SyncConfig>) {
    this.db = db;
    this.config = {
      apiUrl: 'http://localhost:8000/api',
      syncInterval: 60000, // 1 minute
      batchSize: 100,
      conflictResolution: 'manual',
      ...config,
    };

    this.status = {
      isOnline: net.isOnline(),
      isSyncing: false,
      pendingChanges: 0,
      conflicts: 0,
      lastSync: null,
      lastError: null,
    };

    this.apiClient = axios.create({
      baseURL: this.config.apiUrl,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Setup API interceptors
    this.setupApiInterceptors();
  }

  async initialize(): Promise<void> {
    log.info('Initializing sync engine');

    // Load current user
    this.currentUser = this.db.getCurrentUser();

    // Load saved config
    const savedConfig = this.db.getMetadata('sync_config');
    if (savedConfig) {
      this.config = { ...this.config, ...JSON.parse(savedConfig) };
    }

    // Load saved status
    const savedStatus = this.db.getMetadata('sync_status');
    if (savedStatus) {
      this.status = { ...this.status, ...JSON.parse(savedStatus) };
    }

    // Setup online/offline detection
    this.setupNetworkDetection();

    // Start auto-sync
    this.startAutoSync();

    // Initial status broadcast
    this.broadcastStatus();
  }

  private setupApiInterceptors(): void {
    // Request interceptor
    this.apiClient.interceptors.request.use(
      (config) => {
        if (this.currentUser?.token) {
          config.headers.Authorization = `Bearer ${this.currentUser.token}`;
        }
        if (this.config.apiKey) {
          config.headers['X-API-Key'] = this.config.apiKey;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor
    this.apiClient.interceptors.response.use(
      (response) => response,
      async (error) => {
        if (error.response?.status === 401) {
          // Token expired - notify renderer
          this.notifyRenderer('auth:expired', {});
        }
        return Promise.reject(error);
      }
    );
  }

  private setupNetworkDetection(): void {
    // Monitor online status
    const checkOnline = async () => {
      try {
        await this.apiClient.get('/health', { timeout: 5000 });
        this.setOnlineStatus(true);
      } catch (error) {
        this.setOnlineStatus(false);
      }
    };

    // Check every 30 seconds
    setInterval(checkOnline, 30000);
    checkOnline();
  }

  private setOnlineStatus(isOnline: boolean): void {
    if (this.status.isOnline !== isOnline) {
      this.status.isOnline = isOnline;
      log.info(`Network status changed: ${isOnline ? 'online' : 'offline'}`);
      this.broadcastStatus();

      if (isOnline) {
        // Trigger sync when coming back online
        this.triggerSync();
      }
    }
  }

  private startAutoSync(): void {
    if (this.syncIntervalId) {
      clearInterval(this.syncIntervalId);
    }

    this.syncIntervalId = setInterval(() => {
      if (this.status.isOnline && !this.status.isSyncing) {
        this.triggerSync();
      }
    }, this.config.syncInterval);

    log.info(`Auto-sync started with interval: ${this.config.syncInterval}ms`);
  }

  private stopAutoSync(): void {
    if (this.syncIntervalId) {
      clearInterval(this.syncIntervalId);
      this.syncIntervalId = null;
      log.info('Auto-sync stopped');
    }
  }

  async triggerSync(): Promise<void> {
    if (this.status.isSyncing || !this.status.isOnline) {
      log.info('Sync skipped: already syncing or offline');
      return;
    }

    this.status.isSyncing = true;
    this.broadcastStatus();

    try {
      log.info('Starting sync...');

      // Step 1: Pull changes from server
      await this.pullFromServer();

      // Step 2: Push local changes to server
      await this.pushToServer();

      // Step 3: Resolve conflicts if any
      await this.processConflicts();

      // Update last sync time
      this.status.lastSync = new Date().toISOString();
      this.status.lastError = null;
      this.saveStatus();

      log.info('Sync completed successfully');
    } catch (error: any) {
      log.error('Sync failed:', error);
      this.status.lastError = error.message;
    } finally {
      this.status.isSyncing = false;
      this.updateStats();
      this.broadcastStatus();
    }
  }

  private async pullFromServer(): Promise<void> {
    const lastSync = this.db.getMetadata('last_sync') || '1970-01-01T00:00:00Z';

    try {
      // Pull students
      const studentsResponse = await this.apiClient.get('/sync/students', {
        params: { since: lastSync },
      });

      if (studentsResponse.data?.data) {
        for (const student of studentsResponse.data.data) {
          this.db.upsertStudent({
            ...student,
            sync_status: 'synced',
            last_modified: new Date().toISOString(),
          });
        }
      }

      // Pull classes
      const classesResponse = await this.apiClient.get('/sync/classes', {
        params: { since: lastSync },
      });

      if (classesResponse.data?.data) {
        for (const cls of classesResponse.data.data) {
          const stmt = this.db['db']?.prepare(`
            INSERT INTO classes (id, name, grade_level, teacher_id, room_number, schedule, sync_status, last_modified, server_id)
            VALUES (?, ?, ?, ?, ?, ?, 'synced', ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              grade_level = excluded.grade_level,
              teacher_id = excluded.teacher_id,
              room_number = excluded.room_number,
              schedule = excluded.schedule,
              sync_status = 'synced',
              last_modified = excluded.last_modified,
              server_id = excluded.server_id
          `);
          stmt?.run(cls.id, cls.name, cls.grade_level, cls.teacher_id, cls.room_number, 
            JSON.stringify(cls.schedule), new Date().toISOString(), cls.server_id);
        }
      }

      // Pull subjects
      const subjectsResponse = await this.apiClient.get('/sync/subjects', {
        params: { since: lastSync },
      });

      if (subjectsResponse.data?.data) {
        for (const subject of subjectsResponse.data.data) {
          const stmt = this.db['db']?.prepare(`
            INSERT INTO subjects (id, name, code, description, sync_status, last_modified, server_id)
            VALUES (?, ?, ?, ?, 'synced', ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              name = excluded.name,
              code = excluded.code,
              description = excluded.description,
              sync_status = 'synced',
              last_modified = excluded.last_modified,
              server_id = excluded.server_id
          `);
          stmt?.run(subject.id, subject.name, subject.code, subject.description, 
            new Date().toISOString(), subject.server_id);
        }
      }

      log.info('Pull from server completed');
    } catch (error: any) {
      log.error('Pull from server failed:', error);
      throw error;
    }
  }

  private async pushToServer(): Promise<void> {
    const queue = this.db.getPendingQueue(this.config.batchSize);

    if (queue.length === 0) {
      log.info('No pending changes to push');
      return;
    }

    log.info(`Pushing ${queue.length} changes to server`);

    const results = {
      succeeded: 0,
      failed: 0,
      conflicts: 0,
    };

    for (const item of queue) {
      try {
        await this.pushItem(item);
        this.db.removeFromQueue(item.id);
        results.succeeded++;
      } catch (error: any) {
        if (error.response?.status === 409) {
          // Conflict detected
          this.handleConflict(item, error.response.data);
          results.conflicts++;
        } else {
          // Other error - increment retry
          this.db.incrementRetry(item.id, error.message);
          results.failed++;
        }
      }

      // Notify progress
      this.notifyRenderer('sync:progress', {
        total: queue.length,
        completed: results.succeeded + results.failed + results.conflicts,
        ...results,
      });
    }

    log.info(`Push completed: ${results.succeeded} succeeded, ${results.failed} failed, ${results.conflicts} conflicts`);
  }

  private async pushItem(item: SyncQueueItem): Promise<void> {
    const data = JSON.parse(item.data);

    switch (item.operation) {
      case 'create':
        await this.apiClient.post(`/sync/${item.table_name}`, data);
        break;
      case 'update':
        await this.apiClient.put(`/sync/${item.table_name}/${item.record_id}`, data);
        break;
      case 'delete':
        await this.apiClient.delete(`/sync/${item.table_name}/${item.record_id}`);
        break;
      default:
        throw new Error(`Unknown operation: ${item.operation}`);
    }
  }

  private handleConflict(item: SyncQueueItem, serverData: any): void {
    log.warn(`Conflict detected for ${item.table_name}:${item.record_id}`);

    const localData = JSON.parse(item.data);

    // Create conflict record
    const conflict: ConflictRecord = {
      id: uuidv4(),
      table_name: item.table_name,
      record_id: item.record_id,
      local_data: JSON.stringify(localData),
      server_data: JSON.stringify(serverData),
      conflict_type: 'concurrent_modification',
      created_at: new Date().toISOString(),
      resolved: false,
    };

    this.db.addConflict(conflict);

    // Auto-resolve if configured
    if (this.config.conflictResolution === 'last-write-wins') {
      // Keep server version (already on server)
      this.db.resolveConflict(conflict.id, 'server');
      this.db.removeFromQueue(item.id);
    }

    // Notify renderer about conflict
    this.notifyRenderer('sync:conflict', conflict);
  }

  private async processConflicts(): Promise<void> {
    const unresolved = this.db.getConflicts(false);

    if (unresolved.length > 0) {
      log.info(`${unresolved.length} unresolved conflicts`);
      this.notifyRenderer('sync:conflicts', unresolved);
    }
  }

  async resolveConflict(conflictId: string, resolution: 'local' | 'server' | 'merge'): Promise<void> {
    const conflicts = this.db.getConflicts(false);
    const conflict = conflicts.find((c) => c.id === conflictId);

    if (!conflict) {
      throw new Error('Conflict not found');
    }

    try {
      if (resolution === 'local') {
        // Push local version to server
        const localData = JSON.parse(conflict.local_data);
        await this.apiClient.put(`/sync/${conflict.table_name}/${conflict.record_id}`, localData);
      } else if (resolution === 'merge') {
        // Implement merge logic based on table type
        const merged = await this.mergeData(conflict);
        await this.apiClient.put(`/sync/${conflict.table_name}/${conflict.record_id}`, merged);
      }
      // If 'server', do nothing (server version is already there)

      // Mark as resolved
      this.db.resolveConflict(conflictId, resolution);

      // Remove from queue if exists
      const queue = this.db.getQueue();
      const queueItem = queue.find((q) => q.record_id === conflict.record_id);
      if (queueItem) {
        this.db.removeFromQueue(queueItem.id);
      }

      log.info(`Conflict ${conflictId} resolved with: ${resolution}`);
    } catch (error: any) {
      log.error('Failed to resolve conflict:', error);
      throw error;
    }
  }

  private async mergeData(conflict: ConflictRecord): Promise<any> {
    const local = JSON.parse(conflict.local_data);
    const server = JSON.parse(conflict.server_data);

    // Simple merge strategy: combine non-conflicting fields
    // This can be customized based on table type
    return {
      ...server,
      ...local,
      last_modified: new Date().toISOString(),
    };
  }

  // Queue operations for offline changes
  queueChange(tableName: string, recordId: string, operation: 'create' | 'update' | 'delete', data: any): void {
    const item: SyncQueueItem = {
      id: uuidv4(),
      table_name: tableName,
      record_id: recordId,
      operation,
      data: JSON.stringify(data),
      created_at: new Date().toISOString(),
      retry_count: 0,
    };

    this.db.addToQueue(item);
    this.updateStats();
    this.broadcastStatus();

    log.info(`Queued ${operation} on ${tableName}:${recordId}`);
  }

  getStatus(): SyncStatus {
    return { ...this.status };
  }

  getQueue(): SyncQueueItem[] {
    return this.db.getQueue();
  }

  getPendingChangesCount(): number {
    return this.db.getStats().pendingChanges;
  }

  getLastSyncTime(): string | null {
    return this.status.lastSync;
  }

  private updateStats(): void {
    const stats = this.db.getStats();
    this.status.pendingChanges = stats.pendingChanges;
    this.status.conflicts = stats.conflicts;
  }

  private saveStatus(): void {
    this.db.setMetadata('sync_status', JSON.stringify(this.status));
    this.db.setMetadata('last_sync', this.status.lastSync || '');
  }

  private broadcastStatus(): void {
    this.notifyRenderer('sync:statusChange', this.status);
  }

  private notifyRenderer(channel: string, data: any): void {
    BrowserWindow.getAllWindows().forEach((window) => {
      if (!window.isDestroyed()) {
        window.webContents.send(channel, data);
      }
    });
  }

  updateConfig(newConfig: Partial<SyncConfig>): void {
    this.config = { ...this.config, ...newConfig };
    this.db.setMetadata('sync_config', JSON.stringify(this.config));

    // Restart auto-sync with new interval
    this.startAutoSync();
  }

  cleanup(): void {
    this.stopAutoSync();
    this.saveStatus();
  }
}
