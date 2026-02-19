// Type definitions for the SIS Desktop application

export interface Student {
  id: string;
  student_id: string;
  first_name: string;
  last_name: string;
  date_of_birth?: string;
  grade_level?: number;
  class_id?: string;
  parent_email?: string;
  nfc_tag_id?: string;
  photo_url?: string;
}

export interface Class {
  id: string;
  name: string;
  grade_level?: number;
  teacher_id?: string;
  room_number?: string;
  schedule?: string;
}

export interface Subject {
  id: string;
  name: string;
  code?: string;
  description?: string;
}

export interface AttendanceRecord {
  id: string;
  student_id: string;
  class_id: string;
  date: string;
  status: 'present' | 'absent' | 'late' | 'excused';
  check_in_time?: string;
  check_out_time?: string;
  method: 'manual' | 'nfc' | 'biometric' | 'barcode';
  notes?: string;
}

export interface Grade {
  id: string;
  student_id: string;
  subject_id: string;
  assessment_type: string;
  score: number;
  max_score: number;
  grade_letter?: string;
  comments?: string;
  date_recorded: string;
}

export interface User {
  id: string;
  username: string;
  email: string;
  full_name: string;
  role: string;
  token: string;
}

export interface SyncQueueItem {
  id: string;
  table_name: string;
  record_id: string;
  operation: 'create' | 'update' | 'delete';
  data: string;
  created_at: string;
  retry_count: number;
  error_message?: string;
}

export interface Conflict {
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

export interface HardwareDevice {
  id: string;
  name: string;
  type: 'nfc' | 'biometric' | 'barcode';
  status: 'connected' | 'disconnected' | 'error';
}
