import { useState, useEffect } from 'react';

export function useOnlineStatus() {
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Also check with Electron API periodically
    const checkOnline = async () => {
      try {
        const online = await window.electronAPI?.app.isOnline();
        if (online !== undefined) {
          setIsOnline(online);
        }
      } catch (error) {
        // Fallback to browser API
        setIsOnline(navigator.onLine);
      }
    };

    const interval = setInterval(checkOnline, 30000);
    checkOnline();

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      clearInterval(interval);
    };
  }, []);

  return { isOnline };
}
