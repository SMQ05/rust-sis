import { contextBridge, ipcRenderer } from 'electron';

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electronAPI', {
  // Database API
  database: {
    query: (sql: string, params?: any[]) => ipcRenderer.invoke('db:query', sql, params),
    run: (sql: string, params?: any[]) => ipcRenderer.invoke('db:run', sql, params),
    get: (sql: string, params?: any[]) => ipcRenderer.invoke('db:get', sql, params),
    all: (sql: string, params?: any[]) => ipcRenderer.invoke('db:all', sql, params),
  },

  // Sync API
  sync: {
    trigger: () => ipcRenderer.invoke('sync:trigger'),
    getStatus: () => ipcRenderer.invoke('sync:getStatus'),
    getQueue: () => ipcRenderer.invoke('sync:getQueue'),
    resolveConflict: (conflictId: string, resolution: string) =>
      ipcRenderer.invoke('sync:resolveConflict', conflictId, resolution),
    onStatusChange: (callback: (status: any) => void) => {
      const wrappedCallback = (_event: any, status: any) => callback(status);
      ipcRenderer.on('sync:statusChange', wrappedCallback);
      return () => ipcRenderer.removeListener('sync:statusChange', wrappedCallback);
    },
    onProgress: (callback: (progress: any) => void) => {
      const wrappedCallback = (_event: any, progress: any) => callback(progress);
      ipcRenderer.on('sync:progress', wrappedCallback);
      return () => ipcRenderer.removeListener('sync:progress', wrappedCallback);
    },
  },

  // Hardware API
  hardware: {
    nfc: {
      start: () => ipcRenderer.invoke('hardware:nfc:start'),
      stop: () => ipcRenderer.invoke('hardware:nfc:stop'),
      onRead: (callback: (data: any) => void) => {
        const wrappedCallback = (_event: any, data: any) => callback(data);
        ipcRenderer.on('hardware:nfc:read', wrappedCallback);
        return () => ipcRenderer.removeListener('hardware:nfc:read', wrappedCallback);
      },
      onError: (callback: (error: any) => void) => {
        const wrappedCallback = (_event: any, error: any) => callback(error);
        ipcRenderer.on('hardware:nfc:error', wrappedCallback);
        return () => ipcRenderer.removeListener('hardware:nfc:error', wrappedCallback);
      },
    },
    biometric: {
      enroll: (userId: string) => ipcRenderer.invoke('hardware:biometric:enroll', userId),
      verify: () => ipcRenderer.invoke('hardware:biometric:verify'),
      onEnroll: (callback: (data: any) => void) => {
        const wrappedCallback = (_event: any, data: any) => callback(data);
        ipcRenderer.on('hardware:biometric:enroll', wrappedCallback);
        return () => ipcRenderer.removeListener('hardware:biometric:enroll', wrappedCallback);
      },
      onVerify: (callback: (data: any) => void) => {
        const wrappedCallback = (_event: any, data: any) => callback(data);
        ipcRenderer.on('hardware:biometric:verify', wrappedCallback);
        return () => ipcRenderer.removeListener('hardware:biometric:verify', wrappedCallback);
      },
      onError: (callback: (error: any) => void) => {
        const wrappedCallback = (_event: any, error: any) => callback(error);
        ipcRenderer.on('hardware:biometric:error', wrappedCallback);
        return () => ipcRenderer.removeListener('hardware:biometric:error', wrappedCallback);
      },
    },
    barcode: {
      start: () => ipcRenderer.invoke('hardware:barcode:start'),
      onScan: (callback: (data: string) => void) => {
        const wrappedCallback = (_event: any, data: string) => callback(data);
        ipcRenderer.on('hardware:barcode:scan', wrappedCallback);
        return () => ipcRenderer.removeListener('hardware:barcode:scan', wrappedCallback);
      },
      onError: (callback: (error: any) => void) => {
        const wrappedCallback = (_event: any, error: any) => callback(error);
        ipcRenderer.on('hardware:barcode:error', wrappedCallback);
        return () => ipcRenderer.removeListener('hardware:barcode:error', wrappedCallback);
      },
    },
  },

  // File System API
  fileSystem: {
    saveFile: (data: Uint8Array, fileName: string) =>
      ipcRenderer.invoke('fs:saveFile', Buffer.from(data), fileName),
  },

  // App API
  app: {
    getVersion: () => ipcRenderer.invoke('app:getVersion'),
    getPath: (name: string) => ipcRenderer.invoke('app:getPath', name),
    isOnline: () => ipcRenderer.invoke('app:isOnline'),
  },

  // Update API
  updates: {
    onChecking: (callback: () => void) => {
      const wrappedCallback = () => callback();
      ipcRenderer.on('update:checking', wrappedCallback);
      return () => ipcRenderer.removeListener('update:checking', wrappedCallback);
    },
    onAvailable: (callback: (info: any) => void) => {
      const wrappedCallback = (_event: any, info: any) => callback(info);
      ipcRenderer.on('update:available', wrappedCallback);
      return () => ipcRenderer.removeListener('update:available', wrappedCallback);
    },
    onNotAvailable: (callback: (info: any) => void) => {
      const wrappedCallback = (_event: any, info: any) => callback(info);
      ipcRenderer.on('update:not-available', wrappedCallback);
      return () => ipcRenderer.removeListener('update:not-available', wrappedCallback);
    },
    onProgress: (callback: (progress: any) => void) => {
      const wrappedCallback = (_event: any, progress: any) => callback(progress);
      ipcRenderer.on('update:progress', wrappedCallback);
      return () => ipcRenderer.removeListener('update:progress', wrappedCallback);
    },
    onDownloaded: (callback: (info: any) => void) => {
      const wrappedCallback = (_event: any, info: any) => callback(info);
      ipcRenderer.on('update:downloaded', wrappedCallback);
      return () => ipcRenderer.removeListener('update:downloaded', wrappedCallback);
    },
    onError: (callback: (error: string) => void) => {
      const wrappedCallback = (_event: any, error: string) => callback(error);
      ipcRenderer.on('update:error', wrappedCallback);
      return () => ipcRenderer.removeListener('update:error', wrappedCallback);
    },
  },

  // Deep Link API
  deepLink: {
    onDeepLink: (callback: (data: { action: string; params: Record<string, string> }) => void) => {
      const wrappedCallback = (_event: any, data: any) => callback(data);
      ipcRenderer.on('deep-link', wrappedCallback);
      return () => ipcRenderer.removeListener('deep-link', wrappedCallback);
    },
  },

  // Menu Event API
  menu: {
    onExportExcel: (callback: () => void) => {
      const wrappedCallback = () => callback();
      ipcRenderer.on('menu:export-excel', wrappedCallback);
      return () => ipcRenderer.removeListener('menu:export-excel', wrappedCallback);
    },
    onExportPDF: (callback: () => void) => {
      const wrappedCallback = () => callback();
      ipcRenderer.on('menu:export-pdf', wrappedCallback);
      return () => ipcRenderer.removeListener('menu:export-pdf', wrappedCallback);
    },
    onSyncSettings: (callback: () => void) => {
      const wrappedCallback = () => callback();
      ipcRenderer.on('menu:sync-settings', wrappedCallback);
      return () => ipcRenderer.removeListener('menu:sync-settings', wrappedCallback);
    },
    onSyncQueue: (callback: () => void) => {
      const wrappedCallback = () => callback();
      ipcRenderer.on('menu:sync-queue', wrappedCallback);
      return () => ipcRenderer.removeListener('menu:sync-queue', wrappedCallback);
    },
    onShortcuts: (callback: () => void) => {
      const wrappedCallback = () => callback();
      ipcRenderer.on('menu:shortcuts', wrappedCallback);
      return () => ipcRenderer.removeListener('menu:shortcuts', wrappedCallback);
    },
  },

  // Navigation API
  navigation: {
    onStudentNavigate: (callback: (studentId: string) => void) => {
      const wrappedCallback = (_event: any, studentId: string) => callback(studentId);
      ipcRenderer.on('navigate:student', wrappedCallback);
      return () => ipcRenderer.removeListener('navigate:student', wrappedCallback);
    },
    onAttendanceNavigate: (callback: (classId: string) => void) => {
      const wrappedCallback = (_event: any, classId: string) => callback(classId);
      ipcRenderer.on('navigate:attendance', wrappedCallback);
      return () => ipcRenderer.removeListener('navigate:attendance', wrappedCallback);
    },
  },

  // Auth API
  auth: {
    onToken: (callback: (token: string) => void) => {
      const wrappedCallback = (_event: any, token: string) => callback(token);
      ipcRenderer.on('auth:token', wrappedCallback);
      return () => ipcRenderer.removeListener('auth:token', wrappedCallback);
    },
  },

  // Logging
  log: (level: 'info' | 'warn' | 'error', message: string) => {
    ipcRenderer.send('log', level, message);
  },
});

// Type declarations for TypeScript
declare global {
  interface Window {
    electronAPI: {
      database: {
        query: (sql: string, params?: any[]) => Promise<any>;
        run: (sql: string, params?: any[]) => Promise<any>;
        get: (sql: string, params?: any[]) => Promise<any>;
        all: (sql: string, params?: any[]) => Promise<any[]>;
      };
      sync: {
        trigger: () => Promise<void>;
        getStatus: () => Promise<any>;
        getQueue: () => Promise<any[]>;
        resolveConflict: (conflictId: string, resolution: string) => Promise<void>;
        onStatusChange: (callback: (status: any) => void) => () => void;
        onProgress: (callback: (progress: any) => void) => () => void;
      };
      hardware: {
        nfc: {
          start: () => Promise<void>;
          stop: () => Promise<void>;
          onRead: (callback: (data: any) => void) => () => void;
          onError: (callback: (error: any) => void) => () => void;
        };
        biometric: {
          enroll: (userId: string) => Promise<void>;
          verify: () => Promise<void>;
          onEnroll: (callback: (data: any) => void) => () => void;
          onVerify: (callback: (data: any) => void) => () => void;
          onError: (callback: (error: any) => void) => () => void;
        };
        barcode: {
          start: () => Promise<void>;
          onScan: (callback: (data: string) => void) => () => void;
          onError: (callback: (error: any) => void) => () => void;
        };
      };
      fileSystem: {
        saveFile: (data: Uint8Array, fileName: string) => Promise<{ success: boolean; path?: string }>;
      };
      app: {
        getVersion: () => Promise<string>;
        getPath: (name: string) => Promise<string>;
        isOnline: () => Promise<boolean>;
      };
      updates: {
        onChecking: (callback: () => void) => () => void;
        onAvailable: (callback: (info: any) => void) => () => void;
        onNotAvailable: (callback: (info: any) => void) => () => void;
        onProgress: (callback: (progress: any) => void) => () => void;
        onDownloaded: (callback: (info: any) => void) => () => void;
        onError: (callback: (error: string) => void) => () => void;
      };
      deepLink: {
        onDeepLink: (callback: (data: { action: string; params: Record<string, string> }) => void) => () => void;
      };
      menu: {
        onExportExcel: (callback: () => void) => () => void;
        onExportPDF: (callback: () => void) => () => void;
        onSyncSettings: (callback: () => void) => () => void;
        onSyncQueue: (callback: () => void) => () => void;
        onShortcuts: (callback: () => void) => () => void;
      };
      navigation: {
        onStudentNavigate: (callback: (studentId: string) => void) => () => void;
        onAttendanceNavigate: (callback: (classId: string) => void) => () => void;
      };
      auth: {
        onToken: (callback: (token: string) => void) => () => void;
      };
      log: (level: 'info' | 'warn' | 'error', message: string) => void;
    };
  }
}

export {};
