import React, { useState, useEffect, useCallback } from 'react';
import { 
  CheckCircle2, 
  XCircle, 
  Clock, 
  AlertCircle, 
  Save, 
  WifiOff,
  Wifi,
  UserCheck,
  CreditCard,
  Fingerprint,
  ScanLine
} from 'lucide-react';
import { useDatabase } from '../../hooks/useDatabase';
import { useSync } from '../../hooks/useSync';
import { useHardware } from '../../hooks/useHardware';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { format } from 'date-fns';
import { v4 as uuidv4 } from 'uuid';

type AttendanceStatus = 'present' | 'absent' | 'late' | 'excused';

interface Student {
  id: string;
  student_id: string;
  first_name: string;
  last_name: string;
  nfc_tag_id?: string;
}

interface AttendanceRecord {
  id: string;
  student_id: string;
  student_name: string;
  status: AttendanceStatus;
  check_in_time?: string;
  check_out_time?: string;
  method: 'manual' | 'nfc' | 'biometric' | 'barcode';
  notes?: string;
}

const statusConfig: Record<AttendanceStatus, { label: string; color: string; icon: React.ReactNode }> = {
  present: { label: 'Present', color: '#10b981', icon: <CheckCircle2 size={16} /> },
  absent: { label: 'Absent', color: '#ef4444', icon: <XCircle size={16} /> },
  late: { label: 'Late', color: '#f59e0b', icon: <Clock size={16} /> },
  excused: { label: 'Excused', color: '#8b5cf6', icon: <AlertCircle size={16} /> },
};

export default function OfflineAttendance() {
  const { isOnline } = useOnlineStatus();
  const { all, run } = useDatabase();
  const { queueChange } = useSync();
  const { nfcData, isNFCReading, startNFCReading, stopNFCReading, clearNFCData } = useHardware();
  
  const [selectedDate, setSelectedDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [selectedClass, setSelectedClass] = useState('');
  const [classes, setClasses] = useState<{ id: string; name: string }[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [attendance, setAttendance] = useState<Record<string, AttendanceRecord>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [nfcEnabled, setNfcEnabled] = useState(false);

  // Load classes on mount
  useEffect(() => {
    loadClasses();
  }, []);

  // Load students when class changes
  useEffect(() => {
    if (selectedClass) {
      loadStudents();
      loadAttendance();
    }
  }, [selectedClass, selectedDate]);

  // Handle NFC card read
  useEffect(() => {
    if (nfcData && nfcEnabled) {
      handleNFCScan(nfcData.cardId);
      clearNFCData();
    }
  }, [nfcData, nfcEnabled]);

  const loadClasses = async () => {
    try {
      const result = await all('SELECT id, name FROM classes ORDER BY name');
      setClasses(result || []);
      if (result && result.length > 0) {
        setSelectedClass(result[0].id);
      }
    } catch (error) {
      console.error('Failed to load classes:', error);
    }
  };

  const loadStudents = async () => {
    setLoading(true);
    try {
      const result = await all(
        'SELECT id, student_id, first_name, last_name, nfc_tag_id FROM students WHERE class_id = ? ORDER BY last_name, first_name',
        [selectedClass]
      );
      setStudents(result || []);
    } catch (error) {
      console.error('Failed to load students:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadAttendance = async () => {
    try {
      const result = await all(
        'SELECT * FROM attendance WHERE class_id = ? AND date = ?',
        [selectedClass, selectedDate]
      );
      
      const attendanceMap: Record<string, AttendanceRecord> = {};
      for (const record of result || []) {
        attendanceMap[record.student_id] = {
          id: record.id,
          student_id: record.student_id,
          student_name: '',
          status: record.status,
          check_in_time: record.check_in_time,
          check_out_time: record.check_out_time,
          method: record.method,
          notes: record.notes,
        };
      }
      setAttendance(attendanceMap);
    } catch (error) {
      console.error('Failed to load attendance:', error);
    }
  };

  const handleNFCScan = (cardId: string) => {
    // Find student by NFC tag
    const student = students.find(s => s.nfc_tag_id === cardId);
    if (student) {
      markAttendance(student.id, 'present', 'nfc');
    } else {
      alert(`Unknown NFC card: ${cardId}`);
    }
  };

  const markAttendance = async (
    studentId: string, 
    status: AttendanceStatus, 
    method: 'manual' | 'nfc' | 'biometric' | 'barcode' = 'manual'
  ) => {
    const student = students.find(s => s.id === studentId);
    if (!student) return;

    const now = new Date().toISOString();
    const record: AttendanceRecord = {
      id: attendance[studentId]?.id || uuidv4(),
      student_id: studentId,
      student_name: `${student.first_name} ${student.last_name}`,
      status,
      check_in_time: status === 'present' || status === 'late' ? now : undefined,
      method,
      notes: attendance[studentId]?.notes,
    };

    setAttendance(prev => ({
      ...prev,
      [studentId]: record,
    }));
  };

  const toggleNFC = async () => {
    if (isNFCReading) {
      await stopNFCReading();
      setNfcEnabled(false);
    } else {
      const result = await startNFCReading();
      if (result?.success) {
        setNfcEnabled(true);
      }
    }
  };

  const saveAttendance = async () => {
    setSaving(true);
    try {
      const currentUser = await window.electronAPI?.database.get('SELECT id FROM users LIMIT 1');
      const recordedBy = currentUser?.id || 'unknown';

      for (const [studentId, record] of Object.entries(attendance)) {
        const recordData = {
          id: record.id,
          student_id: studentId,
          class_id: selectedClass,
          date: selectedDate,
          status: record.status,
          check_in_time: record.check_in_time,
          check_out_time: record.check_out_time,
          method: record.method,
          notes: record.notes,
          recorded_by: recordedBy,
          sync_status: 'pending',
          last_modified: new Date().toISOString(),
        };

        // Save to local database
        await run(
          `INSERT INTO attendance (id, student_id, class_id, date, status, check_in_time, 
            check_out_time, method, notes, recorded_by, sync_status, last_modified)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO UPDATE SET
             status = excluded.status,
             check_in_time = excluded.check_in_time,
             check_out_time = excluded.check_out_time,
             method = excluded.method,
             notes = excluded.notes,
             sync_status = 'pending',
             last_modified = excluded.last_modified`,
          [
            recordData.id, recordData.student_id, recordData.class_id, recordData.date,
            recordData.status, recordData.check_in_time, recordData.check_out_time,
            recordData.method, recordData.notes, recordData.recorded_by,
            recordData.sync_status, recordData.last_modified,
          ]
        );

        // Add to sync queue
        await queueChange('attendance', recordData.id, recordData.id ? 'update' : 'create', recordData);
      }

      alert('Attendance saved successfully!');
    } catch (error) {
      console.error('Failed to save attendance:', error);
      alert('Failed to save attendance. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const markAll = (status: AttendanceStatus) => {
    for (const student of students) {
      markAttendance(student.id, status, 'manual');
    }
  };

  return (
    <div className="offline-attendance">
      <div className="attendance-header">
        <div className="header-left">
          <h2>Attendance</h2>
          <div className={`connection-status ${isOnline ? 'online' : 'offline'}`}>
            {isOnline ? <Wifi size={16} /> : <WifiOff size={16} />}
            <span>{isOnline ? 'Online' : 'Offline'}</span>
          </div>
        </div>
        
        <div className="header-controls">
          <div className="control-group">
            <label>Date:</label>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
            />
          </div>
          
          <div className="control-group">
            <label>Class:</label>
            <select value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)}>
              {classes.map(cls => (
                <option key={cls.id} value={cls.id}>{cls.name}</option>
              ))}
            </select>
          </div>

          <button
            className={`nfc-toggle ${isNFCReading ? 'active' : ''}`}
            onClick={toggleNFC}
          >
            <CreditCard size={16} />
            <span>{isNFCReading ? 'Stop NFC' : 'Start NFC'}</span>
          </button>

          <button
            className="save-button"
            onClick={saveAttendance}
            disabled={saving || Object.keys(attendance).length === 0}
          >
            <Save size={16} />
            <span>{saving ? 'Saving...' : 'Save'}</span>
          </button>
        </div>
      </div>

      {isNFCReading && (
        <div className="nfc-status-banner">
          <ScanLine size={20} />
          <span>NFC Reader Active - Tap student cards to mark present</span>
        </div>
      )}

      <div className="attendance-actions">
        <span>Quick Mark:</span>
        {(Object.keys(statusConfig) as AttendanceStatus[]).map(status => (
          <button
            key={status}
            className="quick-mark-btn"
            style={{ color: statusConfig[status].color }}
            onClick={() => markAll(status)}
          >
            {statusConfig[status].icon}
            <span>All {statusConfig[status].label}</span>
          </button>
        ))}
      </div>

      <div className="attendance-list">
        {loading ? (
          <div className="loading">Loading students...</div>
        ) : students.length === 0 ? (
          <div className="empty">No students found for this class</div>
        ) : (
          <table className="attendance-table">
            <thead>
              <tr>
                <th>Student ID</th>
                <th>Name</th>
                <th>Status</th>
                <th>Check-in</th>
                <th>Method</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {students.map(student => {
                const record = attendance[student.id];
                return (
                  <tr key={student.id} className={record ? 'marked' : ''}>
                    <td>{student.student_id}</td>
                    <td>{student.first_name} {student.last_name}</td>
                    <td>
                      <div className="status-buttons">
                        {(Object.keys(statusConfig) as AttendanceStatus[]).map(status => (
                          <button
                            key={status}
                            className={`status-btn ${record?.status === status ? 'active' : ''}`}
                            style={{ 
                              '--status-color': statusConfig[status].color } as React.CSSProperties}
                            onClick={() => markAttendance(student.id, status)}
                            title={statusConfig[status].label}
                          >
                            {statusConfig[status].icon}
                          </button>
                        ))}
                      </div>
                    </td>
                    <td>
                      {record?.check_in_time 
                        ? format(new Date(record.check_in_time), 'HH:mm') 
                        : '-'}
                    </td>
                    <td>
                      {record?.method && (
                        <span className="method-badge">
                          {record.method === 'nfc' && <CreditCard size={12} />}
                          {record.method === 'biometric' && <Fingerprint size={12} />}
                          {record.method === 'manual' && <UserCheck size={12} />}
                          <span>{record.method}</span>
                        </span>
                      )}
                    </td>
                    <td>
                      <input
                        type="text"
                        placeholder="Add notes..."
                        value={record?.notes || ''}
                        onChange={(e) => {
                          setAttendance(prev => ({
                            ...prev,
                            [student.id]: {
                              ...prev[student.id],
                              notes: e.target.value,
                            },
                          }));
                        }}
                        className="notes-input"
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
