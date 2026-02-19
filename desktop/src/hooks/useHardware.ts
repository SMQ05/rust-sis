import { useState, useEffect, useCallback } from 'react';

export interface NFCData {
  readerId: string;
  cardId: string;
  timestamp: string;
}

export interface BiometricData {
  scannerId: string;
  status: 'started' | 'completed';
  template?: string;
  quality?: number;
  match?: boolean;
  userId?: string;
  score?: number;
  message: string;
}

export interface BarcodeData {
  barcode: string;
  timestamp: string;
}

export function useHardware() {
  const [nfcData, setNfcData] = useState<NFCData | null>(null);
  const [biometricData, setBiometricData] = useState<BiometricData | null>(null);
  const [barcodeData, setBarcodeData] = useState<BarcodeData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isNFCReading, setIsNFCReading] = useState(false);
  const [isBiometricEnrolling, setIsBiometricEnrolling] = useState(false);
  const [isBiometricVerifying, setIsBiometricVerifying] = useState(false);
  const [isBarcodeScanning, setIsBarcodeScanning] = useState(false);

  useEffect(() => {
    // Subscribe to NFC events
    const unsubscribeNFC = window.electronAPI?.hardware.nfc.onRead((data) => {
      setNfcData(data);
      setError(null);
    });

    const unsubscribeNFCError = window.electronAPI?.hardware.nfc.onError((err) => {
      setError(err.message);
    });

    // Subscribe to Biometric events
    const unsubscribeBiometric = window.electronAPI?.hardware.biometric.onEnroll((data) => {
      setBiometricData(data);
      if (data.status === 'completed') {
        setIsBiometricEnrolling(false);
      }
    });

    const unsubscribeBiometricVerify = window.electronAPI?.hardware.biometric.onVerify((data) => {
      setBiometricData(data);
      if (data.status === 'completed') {
        setIsBiometricVerifying(false);
      }
    });

    const unsubscribeBiometricError = window.electronAPI?.hardware.biometric.onError((err) => {
      setError(err.message);
      setIsBiometricEnrolling(false);
      setIsBiometricVerifying(false);
    });

    // Subscribe to Barcode events
    const unsubscribeBarcode = window.electronAPI?.hardware.barcode.onScan((data) => {
      setBarcodeData(data);
      setError(null);
    });

    const unsubscribeBarcodeError = window.electronAPI?.hardware.barcode.onError((err) => {
      setError(err.message);
    });

    return () => {
      unsubscribeNFC?.();
      unsubscribeNFCError?.();
      unsubscribeBiometric?.();
      unsubscribeBiometricVerify?.();
      unsubscribeBiometricError?.();
      unsubscribeBarcode?.();
      unsubscribeBarcodeError?.();
    };
  }, []);

  const startNFCReading = useCallback(async () => {
    try {
      const result = await window.electronAPI?.hardware.nfc.start();
      if (result?.success) {
        setIsNFCReading(true);
        setError(null);
      } else {
        setError(result?.message || 'Failed to start NFC reading');
      }
      return result;
    } catch (err: any) {
      setError(err.message);
      throw err;
    }
  }, []);

  const stopNFCReading = useCallback(async () => {
    try {
      const result = await window.electronAPI?.hardware.nfc.stop();
      if (result?.success) {
        setIsNFCReading(false);
      }
      return result;
    } catch (err: any) {
      setError(err.message);
      throw err;
    }
  }, []);

  const startBiometricEnroll = useCallback(async (userId?: string) => {
    try {
      const result = await window.electronAPI?.hardware.biometric.enroll(userId || '');
      if (result?.success) {
        setIsBiometricEnrolling(true);
        setError(null);
      } else {
        setError(result?.message || 'Failed to start biometric enrollment');
      }
      return result;
    } catch (err: any) {
      setError(err.message);
      throw err;
    }
  }, []);

  const startBiometricVerify = useCallback(async () => {
    try {
      const result = await window.electronAPI?.hardware.biometric.verify();
      if (result?.success) {
        setIsBiometricVerifying(true);
        setError(null);
      } else {
        setError(result?.message || 'Failed to start biometric verification');
      }
      return result;
    } catch (err: any) {
      setError(err.message);
      throw err;
    }
  }, []);

  const startBarcodeScanning = useCallback(async () => {
    try {
      const result = await window.electronAPI?.hardware.barcode.start();
      if (result?.success) {
        setIsBarcodeScanning(true);
        setError(null);
      } else {
        setError(result?.message || 'Failed to start barcode scanning');
      }
      return result;
    } catch (err: any) {
      setError(err.message);
      throw err;
    }
  }, []);

  const clearNFCData = useCallback(() => {
    setNfcData(null);
  }, []);

  const clearBiometricData = useCallback(() => {
    setBiometricData(null);
  }, []);

  const clearBarcodeData = useCallback(() => {
    setBarcodeData(null);
  }, []);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  return {
    // Data
    nfcData,
    biometricData,
    barcodeData,
    error,
    
    // States
    isNFCReading,
    isBiometricEnrolling,
    isBiometricVerifying,
    isBarcodeScanning,
    
    // Actions
    startNFCReading,
    stopNFCReading,
    startBiometricEnroll,
    startBiometricVerify,
    startBarcodeScanning,
    clearNFCData,
    clearBiometricData,
    clearBarcodeData,
    clearError,
  };
}
