import React, { useState, useEffect } from 'react';
import { 
  CreditCard, 
  Fingerprint, 
  ScanLine, 
  Usb, 
  CheckCircle2, 
  XCircle,
  Play,
  Square,
  RefreshCw,
  AlertCircle
} from 'lucide-react';
import { useHardware } from '../hooks/useHardware';

export default function HardwarePanel() {
  const {
    nfcData,
    biometricData,
    barcodeData,
    error,
    isNFCReading,
    isBiometricEnrolling,
    isBiometricVerifying,
    isBarcodeScanning,
    startNFCReading,
    stopNFCReading,
    startBiometricEnroll,
    startBiometricVerify,
    startBarcodeScanning,
    clearNFCData,
    clearBiometricData,
    clearBarcodeData,
    clearError,
  } = useHardware();

  const [devices, setDevices] = useState({
    nfc: [] as { id: string; name: string }[],
    biometric: [] as { id: string; name: string }[],
    barcode: [] as { id: string; name: string }[],
  });
  const [enrollUserId, setEnrollUserId] = useState('');
  const [scanHistory, setScanHistory] = useState<Array<{ type: string; data: string; time: Date }>>([]);

  // Add to scan history
  useEffect(() => {
    if (nfcData) {
      setScanHistory(prev => [
        { type: 'NFC', data: nfcData.cardId, time: new Date() },
        ...prev.slice(0, 19),
      ]);
    }
  }, [nfcData]);

  useEffect(() => {
    if (biometricData?.status === 'completed') {
      setScanHistory(prev => [
        { 
          type: 'Biometric', 
          data: biometricData.match ? `Match: ${biometricData.userId}` : 'No match', 
          time: new Date() 
        },
        ...prev.slice(0, 19),
      ]);
    }
  }, [biometricData]);

  useEffect(() => {
    if (barcodeData) {
      setScanHistory(prev => [
        { type: 'Barcode', data: barcodeData.barcode, time: new Date() },
        ...prev.slice(0, 19),
      ]);
    }
  }, [barcodeData]);

  const renderDeviceStatus = (type: 'nfc' | 'biometric' | 'barcode', icon: React.ReactNode) => {
    const configs = {
      nfc: {
        title: 'NFC Reader',
        isActive: isNFCReading,
        data: nfcData,
        clearData: clearNFCData,
        start: startNFCReading,
        stop: stopNFCReading,
      },
      biometric: {
        title: 'Biometric Scanner',
        isActive: isBiometricEnrolling || isBiometricVerifying,
        data: biometricData,
        clearData: clearBiometricData,
        start: null,
        stop: null,
      },
      barcode: {
        title: 'Barcode Scanner',
        isActive: isBarcodeScanning,
        data: barcodeData,
        clearData: clearBarcodeData,
        start: startBarcodeScanning,
        stop: null,
      },
    };

    const config = configs[type];

    return (
      <div className={`hardware-device ${config.isActive ? 'active' : ''}`}>
        <div className="device-header">
          <div className="device-icon">{icon}</div>
          <div className="device-info">
            <h3>{config.title}</h3>
            <span className={`device-status ${config.isActive ? 'active' : 'inactive'}`}>
              {config.isActive ? (
                <><CheckCircle2 size={14} /> Active</>
              ) : (
                <><XCircle size={14} /> Inactive</>
              )}
            </span>
          </div>
        </div>

        <div className="device-actions">
          {type === 'nfc' && (
            <button
              className={`device-btn ${config.isActive ? 'stop' : 'start'}`}
              onClick={config.isActive ? config.stop : config.start}
            >
              {config.isActive ? <><Square size={16} /> Stop</> : <><Play size={16} /> Start Reading</>}
            </button>
          )}

          {type === 'biometric' && (
            <div className="biometric-actions">
              <div className="enroll-form">
                <input
                  type="text"
                  placeholder="User ID to enroll"
                  value={enrollUserId}
                  onChange={(e) => setEnrollUserId(e.target.value)}
                />
                <button
                  className="device-btn start"
                  onClick={() => startBiometricEnroll(enrollUserId)}
                  disabled={isBiometricEnrolling || !enrollUserId}
                >
                  {isBiometricEnrolling ? 'Enrolling...' : 'Enroll'}
                </button>
              </div>
              <button
                className="device-btn start"
                onClick={startBiometricVerify}
                disabled={isBiometricVerifying}
              >
                {isBiometricVerifying ? 'Verifying...' : 'Verify'}
              </button>
            </div>
          )}

          {type === 'barcode' && (
            <button
              className={`device-btn ${config.isActive ? 'stop' : 'start'}`}
              onClick={config.start}
              disabled={config.isActive}
            >
              {config.isActive ? <><ScanLine size={16} /> Scanning...</> : <><Play size={16} /> Start Scanning</>}
            </button>
          )}
        </div>

        {config.data && (
          <div className="device-data">
            <div className="data-header">
              <span>Last Reading</span>
              <button className="btn-text" onClick={config.clearData}>Clear</button>
            </div>
            <pre className="data-content">
              {JSON.stringify(config.data, null, 2)}
            </pre>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="hardware-panel">
      <div className="panel-header">
        <h2>Hardware Integration</h2>
        <p>Manage NFC readers, biometric scanners, and barcode scanners for attendance and identification.</p>
      </div>

      {error && (
        <div className="hardware-error">
          <AlertCircle size={20} />
          <span>{error}</span>
          <button className="btn-text" onClick={clearError}>Dismiss</button>
        </div>
      )}

      <div className="hardware-grid">
        {renderDeviceStatus('nfc', <CreditCard size={32} />)}
        {renderDeviceStatus('biometric', <Fingerprint size={32} />)}
        {renderDeviceStatus('barcode', <ScanLine size={32} />)}
      </div>

      <div className="scan-history">
        <div className="history-header">
          <h3>Recent Scans</h3>
          <button 
            className="btn-text" 
            onClick={() => setScanHistory([])}
            disabled={scanHistory.length === 0}
          >
            Clear History
          </button>
        </div>

        {scanHistory.length === 0 ? (
          <div className="empty-history">
            <Usb size={48} className="empty-icon" />
            <p>No scans yet</p>
            <span>Use the device controls above to start scanning</span>
          </div>
        ) : (
          <table className="history-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Data</th>
                <th>Time</th>
              </tr>
            </thead>
            <tbody>
              {scanHistory.map((scan, index) => (
                <tr key={index}>
                  <td>
                    <span className={`scan-type ${scan.type.toLowerCase()}`}>
                      {scan.type === 'NFC' && <CreditCard size={14} />}
                      {scan.type === 'Biometric' && <Fingerprint size={14} />}
                      {scan.type === 'Barcode' && <ScanLine size={14} />}
                      {scan.type}
                    </span>
                  </td>
                  <td className="scan-data">{scan.data}</td>
                  <td className="scan-time">
                    {scan.time.toLocaleTimeString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="hardware-help">
        <h4>Supported Devices</h4>
        <div className="supported-devices">
          <div className="device-category">
            <h5>NFC Readers</h5>
            <ul>
              <li>ACR122U NFC Reader</li>
              <li>SCM SCL3711</li>
              <li>HID Omnikey 5321</li>
            </ul>
          </div>
          <div className="device-category">
            <h5>Biometric Scanners</h5>
            <ul>
              <li>Digital Persona U.are.U</li>
              <li>Futronic FS88H</li>
              <li>SecuGen Hamster Pro</li>
            </ul>
          </div>
          <div className="device-category">
            <h5>Barcode Scanners</h5>
            <ul>
              <li>Symbol/Motorola scanners (HID mode)</li>
              <li>Honeywell scanners (HID mode)</li>
              <li>Any USB HID keyboard emulator</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
