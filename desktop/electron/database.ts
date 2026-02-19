import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';
import log from 'electron-log';

export interface User {
  id: string;
  username: string;
  email: string;
  role: string;
  full_name: string;
  token: string;
  last_login: string;
}

export interface Student {
  id: string;
  student_id: string;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  grade_level: number;
  class_id: string;
  parent_email: string;
  nfc_tag_id?: string;
  biometric_template?: Buffer;
  photo_url?: string;
  sync_status: 'synced' | 'pending' | 'error';
  last_modified: string;
  server_id?: string;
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
  recorded_by: string;
  sync_status: 'synced' | 'pending' | 'error';
  last_modified: string;
  server_id?: string;
}

export interface GradeRecord {
  id: string;
  student_id: string;
  subject_id: string;
  assessment_type: string;
  score: number;
  max_score: number;
  grade_letter?: string;
  comments?: string;
  date_recorded: string;
  recorded_by: string;
  sync_status: 'synced' | 'pending' | 'error';
  last_modified: string;
  server_id?: string;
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

export interface ConflictRecord {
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

export class DatabaseManager {
  private db: Database.Database | null = null;
  private dbPath: string;

  constructor(userDataPath: string) {
    this.dbPath = path.join(userDataPath, 'sis-data.db');
    
    // Ensure directory exists
    const dir = path.dirname(this.dbPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  async initialize(): Promise<void> {
    try {
      this.db = new Database(this.dbPath);
      this.db.pragma('journal_mode = WAL');
      this.db.pragma('foreign_keys = ON');
      
      log.info('Database initialized at:', this.dbPath);
      
      // Create tables
      this.createTables();
      
      // Run migrations
      this.runMigrations();
    } catch (error) {
      log.error('Failed to initialize database:', error);
      throw error;
    }
  }

  private createTables(): void {
    if (!this.db) return;

    // Users table - stores logged in user info
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT NOT NULL UNIQUE,
        email TEXT NOT NULL,
        role TEXT NOT NULL,
        full_name TEXT NOT NULL,
        token TEXT NOT NULL,
        last_login TEXT NOT NULL,
        settings TEXT
      )
    `);

    // Students table - cached student data
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS students (
        id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL UNIQUE,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        date_of_birth TEXT,
        grade_level INTEGER,
        class_id TEXT,
        parent_email TEXT,
        nfc_tag_id TEXT,
        biometric_template BLOB,
        photo_url TEXT,
        sync_status TEXT DEFAULT 'synced',
        last_modified TEXT NOT NULL,
        server_id TEXT,
        data TEXT
      )
    `);

    // Create indexes for students
    this.db.exec(`CREATE INDEX IF NOT EXISTS idx_students_class ON students(class_id)`);
    this.db.exec(`CREATE INDEX IF NOT EXISTS idx_students_nfc ON students(nfc_tag_id)`);
    this.db.exec(`CREATE INDEX IF NOT EXISTS idx_students_sync ON students(sync_status)`);

    // Attendance table - offline attendance records
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS attendance (
        id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL,
        class_id TEXT NOT NULL,
        date TEXT NOT NULL,
        status TEXT NOT NULL CHECK (status IN ('present', 'absent', 'late', 'excused')),
        check_in_time TEXT,
        check_out_time TEXT,
        method TEXT DEFAULT 'manual' CHECK (method IN ('manual', 'nfc', 'biometric', 'barcode')),
        notes TEXT,
        recorded_by TEXT NOT NULL,
        sync_status TEXT DEFAULT 'pending',
        last_modified TEXT NOT NULL,
        server_id TEXT,
        FOREIGN KEY (student_id) REFERENCES students(id)
      )
    `);

    // Create indexes for attendance
    this.db.exec(`CREATE INDEX IF NOT EXISTS idx_attendance_student ON attendance(student_id)`);
    this.db.exec(`CREATE INDEX IF NOT EXISTS idx_attendance_class ON attendance(class_id)`);
    this.db.exec(`CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(date)`);
    this.db.exec(`CREATE INDEX IF NOT EXISTS idx_attendance_sync ON attendance(sync_status)`);

    // Grades table - offline grade entries
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS grades (
        id TEXT PRIMARY KEY,
        student_id TEXT NOT NULL,
        subject_id TEXT NOT NULL,
        assessment_type TEXT NOT NULL,
        score REAL NOT NULL,
        max_score REAL NOT NULL,
        grade_letter TEXT,
        comments TEXT,
        date_recorded TEXT NOT NULL,
        recorded_by TEXT NOT NULL,
        sync_status TEXT DEFAULT 'pending',
        last_modified TEXT NOT NULL,
        server_id TEXT,
        FOREIGN KEY (student_id) REFERENCES students(id)
      )
    `);

    // Create indexes for grades
    this.db.exec(`CREATE INDEX IF NOT EXISTS idx_grades_student ON grades(student_id)`);
    this.db.exec(`CREATE INDEX IF NOT EXISTS idx_grades_subject ON grades(subject_id)`);
    this.db.exec(`CREATE INDEX IF NOT EXISTS idx_grades_sync ON grades(sync_status)`);

    // Sync queue table - pending changes
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sync_queue (
        id TEXT PRIMARY KEY,
        table_name TEXT NOT NULL,
        record_id TEXT NOT NULL,
        operation TEXT NOT NULL CHECK (operation IN ('create', 'update', 'delete')),
        data TEXT NOT NULL,
        created_at TEXT NOT NULL,
        retry_count INTEGER DEFAULT 0,
        error_message TEXT
      )
    `);

    this.db.exec(`CREATE INDEX IF NOT EXISTS idx_sync_queue_created ON sync_queue(created_at)`);

    // Conflicts table - for conflict resolution
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS conflicts (
        id TEXT PRIMARY KEY,
        table_name TEXT NOT NULL,
        record_id TEXT NOT NULL,
        local_data TEXT NOT NULL,
        server_data TEXT NOT NULL,
        conflict_type TEXT NOT NULL,
        created_at TEXT NOT NULL,
        resolved BOOLEAN DEFAULT 0,
        resolution TEXT
      )
    `);

    this.db.exec(`CREATE INDEX IF NOT EXISTS idx_conflicts_resolved ON conflicts(resolved)`);

    // Classes table - cached class data
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS classes (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        grade_level INTEGER,
        teacher_id TEXT,
        room_number TEXT,
        schedule TEXT,
        sync_status TEXT DEFAULT 'synced',
        last_modified TEXT NOT NULL,
        server_id TEXT
      )
    `);

    // Subjects table - cached subject data
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS subjects (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        code TEXT,
        description TEXT,
        sync_status TEXT DEFAULT 'synced',
        last_modified TEXT NOT NULL,
        server_id TEXT
      )
    `);

    // Sync metadata table
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sync_metadata (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      )
    `);

    log.info('Database tables created successfully');
  }

  private runMigrations(): void {
    if (!this.db) return;

    // Get current schema version
    const version = this.getMetadata('schema_version') || '0';
    const currentVersion = parseInt(version, 10);

    // Run migrations based on version
    if (currentVersion < 1) {
      // Migration 1: Add data column to students
      try {
        this.db.exec(`ALTER TABLE students ADD COLUMN data TEXT`);
      } catch (e) {
        // Column might already exist
      }
      this.setMetadata('schema_version', '1');
    }

    // Add more migrations here as needed
  }

  // User operations
  getCurrentUser(): User | null {
    if (!this.db) return null;
    const stmt = this.db.prepare('SELECT * FROM users LIMIT 1');
    return stmt.get() as User | null;
  }

  setCurrentUser(user: User): void {
    if (!this.db) return;
    this.db.prepare('DELETE FROM users').run();
    const stmt = this.db.prepare(`
      INSERT INTO users (id, username, email, role, full_name, token, last_login)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(user.id, user.username, user.email, user.role, user.full_name, user.token, user.last_login);
  }

  clearCurrentUser(): void {
    if (!this.db) return;
    this.db.prepare('DELETE FROM users').run();
  }

  // Student operations
  getStudents(classId?: string): Student[] {
    if (!this.db) return [];
    if (classId) {
      return this.db.prepare('SELECT * FROM students WHERE class_id = ?').all(classId) as Student[];
    }
    return this.db.prepare('SELECT * FROM students').all() as Student[];
  }

  getStudentById(id: string): Student | null {
    if (!this.db) return null;
    return this.db.prepare('SELECT * FROM students WHERE id = ?').get(id) as Student | null;
  }

  getStudentByNFCTag(tagId: string): Student | null {
    if (!this.db) return null;
    return this.db.prepare('SELECT * FROM students WHERE nfc_tag_id = ?').get(tagId) as Student | null;
  }

  upsertStudent(student: Student): void {
    if (!this.db) return;
    const stmt = this.db.prepare(`
      INSERT INTO students (id, student_id, first_name, last_name, date_of_birth, grade_level, 
        class_id, parent_email, nfc_tag_id, biometric_template, photo_url, sync_status, 
        last_modified, server_id, data)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        student_id = excluded.student_id,
        first_name = excluded.first_name,
        last_name = excluded.last_name,
        date_of_birth = excluded.date_of_birth,
        grade_level = excluded.grade_level,
        class_id = excluded.class_id,
        parent_email = excluded.parent_email,
        nfc_tag_id = excluded.nfc_tag_id,
        biometric_template = excluded.biometric_template,
        photo_url = excluded.photo_url,
        sync_status = excluded.sync_status,
        last_modified = excluded.last_modified,
        server_id = excluded.server_id,
        data = excluded.data
    `);
    stmt.run(
      student.id, student.student_id, student.first_name, student.last_name,
      student.date_of_birth, student.grade_level, student.class_id, student.parent_email,
      student.nfc_tag_id, student.biometric_template, student.photo_url,
      student.sync_status, student.last_modified, student.server_id, student.data
    );
  }

  // Attendance operations
  getAttendance(studentId?: string, date?: string): AttendanceRecord[] {
    if (!this.db) return [];
    if (studentId && date) {
      return this.db.prepare('SELECT * FROM attendance WHERE student_id = ? AND date = ?').all(studentId, date) as AttendanceRecord[];
    }
    if (studentId) {
      return this.db.prepare('SELECT * FROM attendance WHERE student_id = ?').all(studentId) as AttendanceRecord[];
    }
    if (date) {
      return this.db.prepare('SELECT * FROM attendance WHERE date = ?').all(date) as AttendanceRecord[];
    }
    return this.db.prepare('SELECT * FROM attendance').all() as AttendanceRecord[];
  }

  getClassAttendance(classId: string, date: string): AttendanceRecord[] {
    if (!this.db) return [];
    return this.db.prepare('SELECT * FROM attendance WHERE class_id = ? AND date = ?').all(classId, date) as AttendanceRecord[];
  }

  recordAttendance(record: AttendanceRecord): void {
    if (!this.db) return;
    const stmt = this.db.prepare(`
      INSERT INTO attendance (id, student_id, class_id, date, status, check_in_time, 
        check_out_time, method, notes, recorded_by, sync_status, last_modified)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        status = excluded.status,
        check_in_time = excluded.check_in_time,
        check_out_time = excluded.check_out_time,
        method = excluded.method,
        notes = excluded.notes,
        sync_status = excluded.sync_status,
        last_modified = excluded.last_modified
    `);
    stmt.run(
      record.id, record.student_id, record.class_id, record.date, record.status,
      record.check_in_time, record.check_out_time, record.method, record.notes,
      record.recorded_by, record.sync_status, record.last_modified
    );
  }

  // Grade operations
  getGrades(studentId?: string, subjectId?: string): GradeRecord[] {
    if (!this.db) return [];
    if (studentId && subjectId) {
      return this.db.prepare('SELECT * FROM grades WHERE student_id = ? AND subject_id = ?').all(studentId, subjectId) as GradeRecord[];
    }
    if (studentId) {
      return this.db.prepare('SELECT * FROM grades WHERE student_id = ?').all(studentId) as GradeRecord[];
    }
    return this.db.prepare('SELECT * FROM grades').all() as GradeRecord[];
  }

  recordGrade(grade: GradeRecord): void {
    if (!this.db) return;
    const stmt = this.db.prepare(`
      INSERT INTO grades (id, student_id, subject_id, assessment_type, score, max_score, 
        grade_letter, comments, date_recorded, recorded_by, sync_status, last_modified)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        score = excluded.score,
        grade_letter = excluded.grade_letter,
        comments = excluded.comments,
        sync_status = excluded.sync_status,
        last_modified = excluded.last_modified
    `);
    stmt.run(
      grade.id, grade.student_id, grade.subject_id, grade.assessment_type,
      grade.score, grade.max_score, grade.grade_letter, grade.comments,
      grade.date_recorded, grade.recorded_by, grade.sync_status, grade.last_modified
    );
  }

  // Sync queue operations
  addToQueue(item: SyncQueueItem): void {
    if (!this.db) return;
    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO sync_queue (id, table_name, record_id, operation, data, created_at, retry_count, error_message)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    stmt.run(item.id, item.table_name, item.record_id, item.operation, item.data, item.created_at, item.retry_count, item.error_message);
  }

  getQueue(): SyncQueueItem[] {
    if (!this.db) return [];
    return this.db.prepare('SELECT * FROM sync_queue ORDER BY created_at ASC').all() as SyncQueueItem[];
  }

  getPendingQueue(limit = 100): SyncQueueItem[] {
    if (!this.db) return [];
    return this.db.prepare('SELECT * FROM sync_queue WHERE retry_count < 5 ORDER BY created_at ASC LIMIT ?').all(limit) as SyncQueueItem[];
  }

  removeFromQueue(id: string): void {
    if (!this.db) return;
    this.db.prepare('DELETE FROM sync_queue WHERE id = ?').run(id);
  }

  incrementRetry(id: string, errorMessage?: string): void {
    if (!this.db) return;
    this.db.prepare('UPDATE sync_queue SET retry_count = retry_count + 1, error_message = ? WHERE id = ?').run(errorMessage || null, id);
  }

  clearQueue(): void {
    if (!this.db) return;
    this.db.prepare('DELETE FROM sync_queue').run();
  }

  // Conflict operations
  addConflict(conflict: ConflictRecord): void {
    if (!this.db) return;
    const stmt = this.db.prepare(`
      INSERT INTO conflicts (id, table_name, record_id, local_data, server_data, conflict_type, created_at, resolved)
      VALUES (?, ?, ?, ?, ?, ?, ?, 0)
    `);
    stmt.run(conflict.id, conflict.table_name, conflict.record_id, conflict.local_data, conflict.server_data, conflict.conflict_type, conflict.created_at);
  }

  getConflicts(resolved = false): ConflictRecord[] {
    if (!this.db) return [];
    return this.db.prepare('SELECT * FROM conflicts WHERE resolved = ? ORDER BY created_at DESC').all(resolved ? 1 : 0) as ConflictRecord[];
  }

  resolveConflict(id: string, resolution: string): void {
    if (!this.db) return;
    this.db.prepare('UPDATE conflicts SET resolved = 1, resolution = ? WHERE id = ?').run(resolution, id);
  }

  // Generic query methods
  query(sql: string, params?: any[]): any {
    if (!this.db) return null;
    return this.db.prepare(sql).run(params);
  }

  get(sql: string, params?: any[]): any {
    if (!this.db) return null;
    return this.db.prepare(sql).get(params);
  }

  all(sql: string, params?: any[]): any[] {
    if (!this.db) return [];
    return this.db.prepare(sql).all(params);
  }

  run(sql: string, params?: any[]): Database.RunResult {
    if (!this.db) throw new Error('Database not initialized');
    return this.db.prepare(sql).run(params);
  }

  // Transaction support
  transaction<T>(fn: () => T): T {
    if (!this.db) throw new Error('Database not initialized');
    const transaction = this.db.transaction(fn);
    return transaction();
  }

  // Metadata operations
  getMetadata(key: string): string | null {
    if (!this.db) return null;
    const result = this.db.prepare('SELECT value FROM sync_metadata WHERE key = ?').get(key) as { value: string } | null;
    return result?.value || null;
  }

  setMetadata(key: string, value: string): void {
    if (!this.db) return;
    const stmt = this.db.prepare(`
      INSERT INTO sync_metadata (key, value, updated_at) VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
    `);
    stmt.run(key, value, new Date().toISOString());
  }

  // Statistics
  getStats(): { pendingChanges: number; conflicts: number; lastSync: string | null } {
    if (!this.db) return { pendingChanges: 0, conflicts: 0, lastSync: null };
    
    const pending = this.db.prepare('SELECT COUNT(*) as count FROM sync_queue').get() as { count: number };
    const conflicts = this.db.prepare('SELECT COUNT(*) as count FROM conflicts WHERE resolved = 0').get() as { count: number };
    const lastSync = this.getMetadata('last_sync');
    
    return {
      pendingChanges: pending.count,
      conflicts: conflicts.count,
      lastSync,
    };
  }

  // Close database
  close(): void {
    if (this.db) {
      this.db.close();
      this.db = null;
      log.info('Database connection closed');
    }
  }

  // Backup
  backup(backupPath?: string): string {
    if (!this.db) throw new Error('Database not initialized');
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const destPath = backupPath || path.join(path.dirname(this.dbPath), `backup-${timestamp}.db`);
    this.db.backup(destPath);
    return destPath;
  }
}
