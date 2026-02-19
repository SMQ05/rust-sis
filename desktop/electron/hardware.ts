import { BrowserWindow } from 'electron';
import log from 'electron-log';
import HID from 'node-hid';
import { USB } from 'usb';

// NFC Reader types
interface NFCReader {
  id: string;
  name: string;
  vendorId: number;
  productId: number;
  device: HID.HID | null;
}

// Biometric scanner types
interface BiometricScanner {
  id: string;
  name: string;
  vendorId: number;
  productId: number;
  device: USB | null;
}

// Known device VID/PIDs
const KNOWN_NFC_READERS = [
  { vendorId: 0x072f, productId: 0x2200, name: 'ACR122U NFC Reader' },
  { vendorId: 0x04e6, productId: 0x5116, name: 'SCM SCL3711' },
  { vendorId: 0x076b, productId: 0x5321, name: 'HID Omnikey 5321' },
];

const KNOWN_BIOMETRIC_SCANNERS = [
  { vendorId: 0x05ba, productId: 0x000a, name: 'Digital Persona U.are.U' },
  { vendorId: 0x0b63, productId: 0x0010, name: 'Futronic FS88H' },
  { vendorId: 0x1498, productId: 0x0010, name: 'SecuGen Hamster Pro' },
];

const KNOWN_BARCODE_SCANNERS = [
  { vendorId: 0x05e0, productId: 0x1200, name: 'Symbol Barcode Scanner' },
  { vendorId: 0x0c2e, productId: 0x0200, name: 'Honeywell Scanner' },
];

export class HardwareManager {
  private nfcReaders: Map<string, NFCReader> = new Map();
  private biometricScanners: Map<string, BiometricScanner> = new Map();
  private barcodeScanners: Map<string, HID.HID> = new Map();
  private isReadingNFC: boolean = false;
  private isEnrollingBiometric: boolean = false;
  private isVerifyingBiometric: boolean = false;
  private isScanningBarcode: boolean = false;
  private usbMonitor: USB | null = null;

  async initialize(): Promise<void> {
    log.info('Initializing hardware manager');
    
    this.detectDevices();
    this.setupUSBMonitoring();
    
    log.info('Hardware manager initialized');
  }

  private detectDevices(): void {
    try {
      // Detect NFC readers
      const hidDevices = HID.devices();
      
      for (const device of hidDevices) {
        // Check for NFC readers
        const nfcMatch = KNOWN_NFC_READERS.find(
          (r) => r.vendorId === device.vendorId && r.productId === device.productId
        );
        
        if (nfcMatch) {
          const reader: NFCReader = {
            id: `${device.vendorId}-${device.productId}-${device.serialNumber || '0'}`,
            name: nfcMatch.name,
            vendorId: device.vendorId,
            productId: device.productId,
            device: null,
          };
          this.nfcReaders.set(reader.id, reader);
          log.info(`Detected NFC reader: ${reader.name} (${reader.id})`);
        }

        // Check for barcode scanners (HID keyboard mode)
        const barcodeMatch = KNOWN_BARCODE_SCANNERS.find(
          (b) => b.vendorId === device.vendorId && b.productId === device.productId
        );
        
        if (barcodeMatch) {
          log.info(`Detected barcode scanner: ${barcodeMatch.name}`);
        }
      }

      // Detect USB devices (for biometric scanners)
      const usbDevices = USB.getDeviceList();
      
      for (const device of usbDevices) {
        const bioMatch = KNOWN_BIOMETRIC_SCANNERS.find(
          (b) => b.vendorId === device.deviceDescriptor.idVendor && 
                 b.productId === device.deviceDescriptor.idProduct
        );
        
        if (bioMatch) {
          const scanner: BiometricScanner = {
            id: `${device.deviceDescriptor.idVendor}-${device.deviceDescriptor.idProduct}`,
            name: bioMatch.name,
            vendorId: device.deviceDescriptor.idVendor,
            productId: device.deviceDescriptor.idProduct,
            device: device,
          };
          this.biometricScanners.set(scanner.id, scanner);
          log.info(`Detected biometric scanner: ${scanner.name} (${scanner.id})`);
        }
      }
    } catch (error) {
      log.error('Error detecting devices:', error);
    }
  }

  private setupUSBMonitoring(): void {
    try {
      const usb = new USB();
      
      usb.on('attach', (device) => {
        log.info('USB device attached:', device.deviceDescriptor);
        this.detectDevices();
        this.notifyRenderer('hardware:usb:attach', {
          vendorId: device.deviceDescriptor.idVendor,
          productId: device.deviceDescriptor.idProduct,
        });
      });

      usb.on('detach', (device) => {
        log.info('USB device detached:', device.deviceDescriptor);
        this.cleanupDisconnectedDevices(device);
        this.notifyRenderer('hardware:usb:detach', {
          vendorId: device.deviceDescriptor.idVendor,
          productId: device.deviceDescriptor.idProduct,
        });
      });

      this.usbMonitor = usb;
    } catch (error) {
      log.error('Error setting up USB monitoring:', error);
    }
  }

  private cleanupDisconnectedDevices(device: USB): void {
    const vid = device.deviceDescriptor.idVendor;
    const pid = device.deviceDescriptor.idProduct;
    const deviceId = `${vid}-${pid}`;

    // Clean up NFC readers
    for (const [id, reader] of this.nfcReaders) {
      if (id.startsWith(deviceId)) {
        reader.device?.close();
        this.nfcReaders.delete(id);
        log.info(`Removed disconnected NFC reader: ${id}`);
      }
    }

    // Clean up biometric scanners
    for (const [id, scanner] of this.biometricScanners) {
      if (id === deviceId) {
        this.biometricScanners.delete(id);
        log.info(`Removed disconnected biometric scanner: ${id}`);
      }
    }
  }

  // NFC Operations
  async startNFCReading(): Promise<{ success: boolean; message: string }> {
    if (this.isReadingNFC) {
      return { success: false, message: 'NFC reading already in progress' };
    }

    if (this.nfcReaders.size === 0) {
      return { success: false, message: 'No NFC readers detected' };
    }

    try {
      this.isReadingNFC = true;

      for (const [id, reader] of this.nfcReaders) {
        try {
          // Open HID device
          const device = new HID.HID(reader.vendorId, reader.productId);
          reader.device = device;

          device.on('data', (data) => {
            this.handleNFCData(id, data);
          });

          device.on('error', (error) => {
            log.error(`NFC reader ${id} error:`, error);
            this.notifyRenderer('hardware:nfc:error', { readerId: id, error: error.message });
          });

          log.info(`Started NFC reading on device: ${reader.name}`);
        } catch (error: any) {
          log.error(`Failed to open NFC reader ${id}:`, error);
        }
      }

      return { success: true, message: `Started reading on ${this.nfcReaders.size} device(s)` };
    } catch (error: any) {
      this.isReadingNFC = false;
      return { success: false, message: error.message };
    }
  }

  async stopNFCReading(): Promise<{ success: boolean; message: string }> {
    if (!this.isReadingNFC) {
      return { success: false, message: 'NFC reading not in progress' };
    }

    try {
      for (const [id, reader] of this.nfcReaders) {
        if (reader.device) {
          reader.device.close();
          reader.device = null;
          log.info(`Stopped NFC reading on device: ${reader.name}`);
        }
      }

      this.isReadingNFC = false;
      return { success: true, message: 'NFC reading stopped' };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  private handleNFCData(readerId: string, data: Buffer): void {
    try {
      // Parse NFC card data
      // ACR122U sends card UID in specific format
      let cardId: string;

      // Extract UID from data (format varies by reader)
      if (data.length >= 4) {
        // Typically UID is in the last 4-7 bytes
        const uidLength = Math.min(data[0] || 4, 7);
        const uid = data.slice(1, 1 + uidLength);
        cardId = uid.toString('hex').toUpperCase();
      } else {
        cardId = data.toString('hex').toUpperCase();
      }

      log.info(`NFC card detected: ${cardId} on reader ${readerId}`);

      this.notifyRenderer('hardware:nfc:read', {
        readerId,
        cardId,
        timestamp: new Date().toISOString(),
      });
    } catch (error: any) {
      log.error('Error handling NFC data:', error);
      this.notifyRenderer('hardware:nfc:error', { readerId, error: error.message });
    }
  }

  // Biometric Operations
  async startBiometricEnroll(userId?: string): Promise<{ success: boolean; message: string }> {
    if (this.isEnrollingBiometric) {
      return { success: false, message: 'Biometric enrollment already in progress' };
    }

    if (this.biometricScanners.size === 0) {
      return { success: false, message: 'No biometric scanners detected' };
    }

    try {
      this.isEnrollingBiometric = true;

      // This is a simplified implementation
      // Real implementation would communicate with the scanner's SDK
      for (const [id, scanner] of this.biometricScanners) {
        log.info(`Starting biometric enrollment on ${scanner.name}`);
        
        // Simulate enrollment process
        // In real implementation, this would:
        // 1. Capture multiple fingerprint samples
        // 2. Create a template
        // 3. Store the template
        
        this.notifyRenderer('hardware:biometric:enroll', {
          scannerId: id,
          scannerName: scanner.name,
          userId,
          status: 'started',
          message: 'Place your finger on the scanner',
        });
      }

      return { success: true, message: 'Biometric enrollment started' };
    } catch (error: any) {
      this.isEnrollingBiometric = false;
      return { success: false, message: error.message };
    }
  }

  async startBiometricVerify(): Promise<{ success: boolean; message: string }> {
    if (this.isVerifyingBiometric) {
      return { success: false, message: 'Biometric verification already in progress' };
    }

    if (this.biometricScanners.size === 0) {
      return { success: false, message: 'No biometric scanners detected' };
    }

    try {
      this.isVerifyingBiometric = true;

      for (const [id, scanner] of this.biometricScanners) {
        log.info(`Starting biometric verification on ${scanner.name}`);
        
        this.notifyRenderer('hardware:biometric:verify', {
          scannerId: id,
          scannerName: scanner.name,
          status: 'started',
          message: 'Place your finger on the scanner',
        });
      }

      return { success: true, message: 'Biometric verification started' };
    } catch (error: any) {
      this.isVerifyingBiometric = false;
      return { success: false, message: error.message };
    }
  }

  async completeBiometricEnroll(scannerId: string, template: Buffer, quality: number): Promise<void> {
    this.isEnrollingBiometric = false;
    
    this.notifyRenderer('hardware:biometric:enroll', {
      scannerId,
      status: 'completed',
      template: template.toString('base64'),
      quality,
    });
  }

  async completeBiometricVerify(scannerId: string, match: boolean, userId?: string, score?: number): Promise<void> {
    this.isVerifyingBiometric = false;
    
    this.notifyRenderer('hardware:biometric:verify', {
      scannerId,
      status: 'completed',
      match,
      userId,
      score,
    });
  }

  // Barcode Operations
  async startBarcodeScanning(): Promise<{ success: boolean; message: string }> {
    if (this.isScanningBarcode) {
      return { success: false, message: 'Barcode scanning already in progress' };
    }

    try {
      this.isScanningBarcode = true;

      // Most barcode scanners act as HID keyboards
      // We need to listen for keyboard input
      // This is a simplified implementation

      log.info('Barcode scanning started');
      
      this.notifyRenderer('hardware:barcode:scan', {
        status: 'started',
        message: 'Scan a barcode',
      });

      return { success: true, message: 'Barcode scanning started' };
    } catch (error: any) {
      this.isScanningBarcode = false;
      return { success: false, message: error.message };
    }
  }

  handleBarcodeScan(barcode: string): void {
    if (!this.isScanningBarcode) return;

    log.info(`Barcode scanned: ${barcode}`);

    this.notifyRenderer('hardware:barcode:scan', {
      barcode,
      timestamp: new Date().toISOString(),
    });
  }

  stopBarcodeScanning(): void {
    this.isScanningBarcode = false;
    log.info('Barcode scanning stopped');
  }

  // Device information
  getConnectedDevices(): {
    nfc: Array<{ id: string; name: string }>;
    biometric: Array<{ id: string; name: string }>;
    barcode: Array<{ id: string; name: string }>;
  } {
    return {
      nfc: Array.from(this.nfcReaders.values()).map((r) => ({ id: r.id, name: r.name })),
      biometric: Array.from(this.biometricScanners.values()).map((s) => ({ id: s.id, name: s.name })),
      barcode: [], // Barcode scanners usually don't expose as USB devices directly
    };
  }

  private notifyRenderer(channel: string, data: any): void {
    BrowserWindow.getAllWindows().forEach((window) => {
      if (!window.isDestroyed()) {
        window.webContents.send(channel, data);
      }
    });
  }

  cleanup(): void {
    this.stopNFCReading();
    this.stopBarcodeScanning();

    // Close all HID devices
    for (const [id, reader] of this.nfcReaders) {
      if (reader.device) {
        try {
          reader.device.close();
        } catch (error) {
          log.error(`Error closing NFC reader ${id}:`, error);
        }
      }
    }

    this.nfcReaders.clear();
    this.biometricScanners.clear();
    
    log.info('Hardware manager cleaned up');
  }
}
