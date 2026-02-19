import { useState, useCallback } from 'react';

export function useDatabase() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const query = useCallback(async (sql: string, params?: any[]) => {
    setLoading(true);
    setError(null);
    try {
      const result = await window.electronAPI?.database.query(sql, params);
      return result;
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const get = useCallback(async (sql: string, params?: any[]) => {
    setLoading(true);
    setError(null);
    try {
      const result = await window.electronAPI?.database.get(sql, params);
      return result;
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const all = useCallback(async (sql: string, params?: any[]) => {
    setLoading(true);
    setError(null);
    try {
      const result = await window.electronAPI?.database.all(sql, params);
      return result || [];
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const run = useCallback(async (sql: string, params?: any[]) => {
    setLoading(true);
    setError(null);
    try {
      const result = await window.electronAPI?.database.run(sql, params);
      return result;
    } catch (err: any) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  return {
    query,
    get,
    all,
    run,
    loading,
    error,
  };
}
