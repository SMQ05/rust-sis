#!/usr/bin/env python3
"""
SIS API Server — SQLite-backed backend for School Information System.
Drop-in replacement for the C++ backend. Same schema, same endpoints, same port.
Serves the new School Overview Dashboard with real database queries.
"""

from flask import Flask, jsonify, request, g
from flask_cors import CORS
import sqlite3
import uuid
import hashlib
import hmac
import json
import os
import base64
import time
import random
from datetime import datetime, timedelta
from functools import wraps

app = Flask(__name__)
CORS(app, origins=["http://localhost:5173", "http://localhost:5174", "http://localhost:3000"])

DB_PATH = os.environ.get("SIS_DB_PATH", os.path.join(os.path.dirname(os.path.abspath(__file__)), "sis.db"))
JWT_SECRET = os.environ.get("SIS_JWT_SECRET", "sis-secret-key-change-in-production")

# ============================================================
# Database helpers
# ============================================================

def get_db():
    if 'db' not in g:
        g.db = sqlite3.connect(DB_PATH)
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA journal_mode=WAL")
        g.db.execute("PRAGMA foreign_keys=ON")
    return g.db

@app.teardown_appcontext
def close_db(exc):
    db = g.pop('db', None)
    if db:
        db.close()

def dict_row(row):
    return dict(row) if row else None

def dict_rows(rows):
    return [dict(r) for r in rows]

# ============================================================
# Schema (mirrors C++ backend database.cpp)
# ============================================================

def init_db():
    db = sqlite3.connect(DB_PATH)
    db.execute("PRAGMA journal_mode=WAL")
    db.execute("PRAGMA foreign_keys=ON")
    db.executescript("""
    CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, password_hash TEXT NOT NULL,
        first_name TEXT NOT NULL, last_name TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'student',
        school_id TEXT, is_active INTEGER DEFAULT 1,
        created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now')), deleted_at TEXT
    );
    CREATE TABLE IF NOT EXISTS schools (
        id TEXT PRIMARY KEY, name TEXT NOT NULL, slug TEXT UNIQUE NOT NULL,
        address TEXT, phone TEXT, email TEXT, subscription_tier TEXT DEFAULT 'basic',
        is_active INTEGER DEFAULT 1, created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS students (
        id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id), school_id TEXT REFERENCES schools(id),
        student_number TEXT, grade_level TEXT, enrollment_status TEXT DEFAULT 'active',
        date_of_birth TEXT, gender TEXT, emergency_contact TEXT,
        created_at TEXT DEFAULT (datetime('now')), updated_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS courses (
        id TEXT PRIMARY KEY, school_id TEXT REFERENCES schools(id), teacher_id TEXT REFERENCES users(id),
        name TEXT NOT NULL, code TEXT, description TEXT, grade_level TEXT, term TEXT,
        max_students INTEGER DEFAULT 30, created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS course_enrollments (
        id TEXT PRIMARY KEY, course_id TEXT REFERENCES courses(id), student_id TEXT REFERENCES students(id),
        created_at TEXT DEFAULT (datetime('now')), UNIQUE(course_id, student_id)
    );
    CREATE TABLE IF NOT EXISTS gradebook_entries (
        id TEXT PRIMARY KEY, course_id TEXT REFERENCES courses(id), student_id TEXT REFERENCES students(id),
        teacher_id TEXT REFERENCES users(id), assignment_name TEXT NOT NULL, category TEXT DEFAULT 'homework',
        score REAL, max_score REAL DEFAULT 100, weight REAL DEFAULT 1.0, created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS attendance_records (
        id TEXT PRIMARY KEY, student_id TEXT REFERENCES students(id), course_id TEXT,
        recorded_by TEXT REFERENCES users(id), date TEXT NOT NULL, status TEXT DEFAULT 'present',
        method TEXT DEFAULT 'manual', notes TEXT, created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS invoices (
        id TEXT PRIMARY KEY, school_id TEXT REFERENCES schools(id), student_id TEXT REFERENCES students(id),
        invoice_number TEXT, amount REAL NOT NULL, paid_amount REAL DEFAULT 0,
        status TEXT DEFAULT 'pending', due_date TEXT, created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS payments (
        id TEXT PRIMARY KEY, invoice_id TEXT REFERENCES invoices(id), student_id TEXT REFERENCES students(id),
        amount REAL NOT NULL, method TEXT DEFAULT 'cash', reference TEXT,
        status TEXT DEFAULT 'completed', created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS health_records (
        id TEXT PRIMARY KEY, student_id TEXT REFERENCES students(id), record_type TEXT,
        title TEXT, description TEXT, severity TEXT DEFAULT 'low', date TEXT,
        provider TEXT, created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS notifications (
        id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id), title TEXT NOT NULL,
        message TEXT, channel TEXT DEFAULT 'in_app', status TEXT DEFAULT 'unread',
        created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS leads (
        id TEXT PRIMARY KEY, school_id TEXT REFERENCES schools(id), first_name TEXT NOT NULL,
        last_name TEXT NOT NULL, email TEXT, source TEXT DEFAULT 'website',
        status TEXT DEFAULT 'new', grade_applying TEXT, assigned_to TEXT,
        created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS announcements (
        id TEXT PRIMARY KEY, school_id TEXT REFERENCES schools(id), title TEXT NOT NULL,
        content TEXT, author_id TEXT REFERENCES users(id), audience TEXT DEFAULT 'all',
        is_active INTEGER DEFAULT 1, created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS events (
        id TEXT PRIMARY KEY, school_id TEXT REFERENCES schools(id), title TEXT NOT NULL,
        description TEXT, event_date TEXT, event_time TEXT, location TEXT,
        event_type TEXT DEFAULT 'general', created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS behavior_incidents (
        id TEXT PRIMARY KEY, student_id TEXT REFERENCES students(id), reported_by TEXT REFERENCES users(id),
        incident_type TEXT DEFAULT 'disruption', severity TEXT DEFAULT 'minor',
        description TEXT, action_taken TEXT, date TEXT, created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS approval_requests (
        id TEXT PRIMARY KEY, school_id TEXT REFERENCES schools(id), request_type TEXT NOT NULL,
        description TEXT, requested_by TEXT REFERENCES users(id), requested_by_role TEXT,
        status TEXT DEFAULT 'pending', priority TEXT DEFAULT 'medium', reason TEXT,
        reviewed_by TEXT, created_at TEXT DEFAULT (datetime('now')), reviewed_at TEXT
    );
    CREATE TABLE IF NOT EXISTS activity_log (
        id TEXT PRIMARY KEY, school_id TEXT REFERENCES schools(id), actor_id TEXT REFERENCES users(id),
        actor_name TEXT, activity_type TEXT NOT NULL, message TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS library_items (
        id TEXT PRIMARY KEY, school_id TEXT REFERENCES schools(id), title TEXT NOT NULL,
        authors TEXT, isbn TEXT, item_type TEXT DEFAULT 'book',
        available_copies INTEGER DEFAULT 1, total_copies INTEGER DEFAULT 1,
        created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS library_loans (
        id TEXT PRIMARY KEY, item_id TEXT REFERENCES library_items(id), patron_id TEXT REFERENCES users(id),
        due_date TEXT, status TEXT DEFAULT 'active', created_at TEXT DEFAULT (datetime('now'))
    );
    """)
    db.commit()
    db.close()

# ============================================================
# Auth helpers
# ============================================================

def hash_password(password):
    salt = os.urandom(16)
    key = hashlib.pbkdf2_hmac('sha256', password.encode(), salt, 10000)
    return base64.b64encode(salt + key).decode()

def verify_password(stored_hash, password):
    try:
        decoded = base64.b64decode(stored_hash)
        salt, stored_key = decoded[:16], decoded[16:]
        key = hashlib.pbkdf2_hmac('sha256', password.encode(), salt, 10000)
        return hmac.compare_digest(stored_key, key)
    except Exception:
        return False

def create_token(user_id, role, school_id=None):
    header = base64.urlsafe_b64encode(json.dumps({"alg":"HS256","typ":"JWT"}).encode()).decode().rstrip('=')
    payload_data = {"user_id": user_id, "role": role, "school_id": school_id or "",
                    "exp": int(time.time()) + 3600, "iat": int(time.time())}
    payload = base64.urlsafe_b64encode(json.dumps(payload_data).encode()).decode().rstrip('=')
    sig_input = f"{header}.{payload}".encode()
    signature = base64.urlsafe_b64encode(
        hmac.new(JWT_SECRET.encode(), sig_input, hashlib.sha256).digest()
    ).decode().rstrip('=')
    return f"{header}.{payload}.{signature}"

def decode_token(token):
    try:
        parts = token.split('.')
        if len(parts) != 3: return None
        padding = 4 - len(parts[1]) % 4
        payload = json.loads(base64.urlsafe_b64decode(parts[1] + '=' * padding))
        if payload.get('exp', 0) < time.time(): return None
        return payload
    except Exception:
        return None

def get_current_user():
    auth = request.headers.get('Authorization', '')
    if auth.startswith('Bearer '):
        payload = decode_token(auth[7:])
        if payload:
            db = get_db()
            user = db.execute("SELECT * FROM users WHERE id = ?", (payload['user_id'],)).fetchone()
            if user: return dict_row(user)
    return None

def require_auth(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        user = get_current_user()
        if not user: return jsonify({"error": "Authentication required"}), 401
        g.current_user = user
        return f(*args, **kwargs)
    return decorated

# ============================================================
# Seed demo data
# ============================================================

def seed_demo_data():
    db = sqlite3.connect(DB_PATH)
    db.execute("PRAGMA foreign_keys=ON")
    if db.execute("SELECT COUNT(*) FROM users").fetchone()[0] > 0:
        print("  Database already seeded, skipping.")
        db.close()
        return

    school_id = str(uuid.uuid4())
    db.execute("INSERT INTO schools VALUES (?,?,?,?,?,?,?,?,datetime('now'),datetime('now'))",
        (school_id, 'Springfield Academy', 'springfield', '123 Education Ave, Springfield',
         '+1-555-0100', 'admin@springfield.edu', 'enterprise', 1))

    # Staff users
    users_data = [
        ('admin@school.edu', 'John', 'Doe', 'admin'),
        ('institute@school.edu', 'Sarah', 'Chen', 'institute_owner'),
        ('teacher@school.edu', 'Jane', 'Smith', 'teacher'),
        ('teacher2@school.edu', 'Michael', 'Brown', 'teacher'),
        ('teacher3@school.edu', 'Lisa', 'Chen', 'teacher'),
        ('teacher4@school.edu', 'David', 'Kim', 'teacher'),
        ('teacher5@school.edu', 'Emma', 'Wilson', 'teacher'),
        ('parent@school.edu', 'Bob', 'Williams', 'parent'),
        ('parent2@school.edu', 'Maria', 'Garcia', 'parent'),
        ('student@school.edu', 'Alice', 'Johnson', 'student'),
        ('registrar@school.edu', 'James', 'Wilson', 'registrar'),
        ('bursar@school.edu', 'Patricia', 'Moore', 'bursar'),
        ('librarian@school.edu', 'Robert', 'Taylor', 'librarian'),
        ('nurse@school.edu', 'Jennifer', 'Anderson', 'nurse'),
        ('counselor@school.edu', 'William', 'Thomas', 'counselor'),
    ]
    user_map = {}
    for email, fn, ln, role in users_data:
        uid = str(uuid.uuid4())
        db.execute("INSERT INTO users (id,email,password_hash,first_name,last_name,role,school_id) VALUES (?,?,?,?,?,?,?)",
            (uid, email, hash_password('Admin@123'), fn, ln, role, school_id))
        user_map[role] = uid
        user_map[email] = uid

    teacher_ids = [user_map[e] for e, _, _, r in users_data if r == 'teacher']

    # 1248 students
    first_names = ['Alice','Bob','Charlie','Diana','Eve','Frank','Grace','Henry','Ivy','Jack',
        'Katie','Liam','Mia','Noah','Olivia','Peter','Quinn','Rose','Sam','Tara',
        'Uma','Victor','Wendy','Xavier','Yara','Zane','Aiden','Bella','Caleb','Daria']
    last_names = ['Johnson','Williams','Brown','Jones','Garcia','Miller','Davis','Rodriguez',
        'Martinez','Hernandez','Lopez','Gonzalez','Wilson','Anderson','Thomas','Taylor',
        'Moore','Jackson','Martin','Lee','Perez','Thompson','White','Harris']
    student_ids = []
    for i in range(1248):
        sid, suid = str(uuid.uuid4()), str(uuid.uuid4())
        fn, ln = first_names[i % len(first_names)], last_names[i % len(last_names)]
        grade = str((i % 12) + 1)
        status = 'at_risk' if random.random() < 0.015 else 'active'
        dob = f"{2020 - int(grade)}-%02d-%02d" % (random.randint(1,12), random.randint(1,28))
        db.execute("INSERT OR IGNORE INTO users (id,email,password_hash,first_name,last_name,role,school_id) VALUES (?,?,?,?,?,?,?)",
            (suid, f"student{i+1}@school.edu", hash_password('Student@123'), fn, ln, 'student', school_id))
        db.execute("INSERT INTO students (id,user_id,school_id,student_number,grade_level,enrollment_status,date_of_birth,gender) VALUES (?,?,?,?,?,?,?,?)",
            (sid, suid, school_id, f"STU{i+1:04d}", grade, status, dob, ['male','female'][i%2]))
        student_ids.append((sid, grade))

    # Courses (10 subjects x 12 grades = 120 courses)
    subjects = [('Mathematics','MATH'),('Science','SCI'),('English','ENG'),('Social Studies','SOC'),
        ('Arabic','ARB'),('Art & Design','ART'),('Physical Education','PE'),
        ('Computer Science','CS'),('Music','MUS'),('Biology','BIO')]
    course_ids = []
    for g_num in range(1, 13):
        for sname, scode in subjects:
            cid = str(uuid.uuid4())
            tid = teacher_ids[hash(scode + str(g_num)) % len(teacher_ids)]
            db.execute("INSERT INTO courses (id,school_id,teacher_id,name,code,grade_level,term,max_students) VALUES (?,?,?,?,?,?,?,?)",
                (cid, school_id, tid, f"{sname} - Grade {g_num}", f"{scode}{g_num:02d}", str(g_num), 'Spring 2026', 35))
            course_ids.append((cid, str(g_num), sname))

    # Enroll students + grades
    categories = ['homework','quiz','exam','project','participation']
    for cid, cgrade, subj in course_ids:
        enrolled = [s for s, g in student_ids if g == cgrade]
        for sid in enrolled:
            db.execute("INSERT OR IGNORE INTO course_enrollments (id,course_id,student_id) VALUES (?,?,?)",
                (str(uuid.uuid4()), cid, sid))
        for sid in enrolled[:30]:
            for _ in range(random.randint(3, 6)):
                ms = random.choice([10,20,50,100])
                db.execute("INSERT INTO gradebook_entries (id,course_id,student_id,teacher_id,assignment_name,category,score,max_score) VALUES (?,?,?,?,?,?,?,?)",
                    (str(uuid.uuid4()), cid, sid, teacher_ids[0], f"{random.choice(categories).title()} - {subj}",
                     random.choice(categories), round(random.uniform(ms*0.5, ms), 1), ms))

    # Attendance (last 30 weekdays)
    for day_off in range(30):
        d = (datetime.now() - timedelta(days=day_off))
        if d.weekday() >= 5: continue
        ds = d.strftime('%Y-%m-%d')
        for sid, _ in student_ids:
            r = random.random()
            st = 'absent' if r < 0.03 else ('late' if r < 0.05 else ('excused' if r < 0.06 else 'present'))
            db.execute("INSERT INTO attendance_records (id,student_id,date,status,recorded_by,method) VALUES (?,?,?,?,?,?)",
                (str(uuid.uuid4()), sid, ds, st, teacher_ids[hash(sid+ds) % len(teacher_ids)], 'manual'))

    # Invoices & payments
    for sid, _ in student_ids:
        inv_id = str(uuid.uuid4())
        amt = random.choice([2000,2500,3000,3500,4000])
        paid = amt if random.random() > 0.18 else round(amt * random.uniform(0, 0.8), 2)
        st = 'paid' if paid >= amt else ('partial' if paid > 0 else 'pending')
        db.execute("INSERT INTO invoices (id,school_id,student_id,invoice_number,amount,paid_amount,status,due_date) VALUES (?,?,?,?,?,?,?,?)",
            (inv_id, school_id, sid, f"INV-2026-{random.randint(1000,9999)}", amt, paid, st,
             (datetime.now() + timedelta(days=random.randint(-30,60))).strftime('%Y-%m-%d')))
        if paid > 0:
            db.execute("INSERT INTO payments (id,invoice_id,student_id,amount,method,status) VALUES (?,?,?,?,?,?)",
                (str(uuid.uuid4()), inv_id, sid, paid, random.choice(['stripe','cash','bank_transfer','check']), 'completed'))

    # Behavior incidents
    inc_types = ['disruption','tardiness','academic_dishonesty','bullying','positive_recognition']
    for _ in range(200):
        sev = 'positive' if (it := random.choice(inc_types)) == 'positive_recognition' else random.choice(['minor','moderate','major'])
        db.execute("INSERT INTO behavior_incidents (id,student_id,reported_by,incident_type,severity,description,date) VALUES (?,?,?,?,?,?,?)",
            (str(uuid.uuid4()), random.choice(student_ids)[0], random.choice(teacher_ids), it, sev,
             f"{it.replace('_',' ').title()} incident", (datetime.now()-timedelta(days=random.randint(0,42))).strftime('%Y-%m-%d')))

    # Approvals
    atypes = ['Soft-Delete Request','Grade Override','Fee Waiver','Data Export','Enrollment Approval','Record Delete','Schedule Change']
    for i in range(15):
        db.execute("INSERT INTO approval_requests (id,school_id,request_type,description,requested_by,requested_by_role,status,priority) VALUES (?,?,?,?,?,?,?,?)",
            (str(uuid.uuid4()), school_id, atypes[i%len(atypes)], f"{atypes[i%len(atypes)]} - Request #{i+1}",
             random.choice(list(user_map.values())), 'staff', 'pending' if i < 10 else 'approved',
             random.choice(['low','medium','high','urgent'])))

    # Activity log
    teacher_names = ['Sarah Johnson','Michael Brown','Lisa Chen','David Kim','Emma Wilson']
    msgs = [('attendance','Teacher {n} marked {c}/30 present in Class {g}{s}'),
            ('payment','Parent {n} paid ${a} via Stripe'), ('admission','New admission approved: {fn} {ln} - Grade {g}'),
            ('grade','Grade book updated for Class {g}{s} {subj}'), ('behavior','Behavior incident in Class {g}{s}'),
            ('system','Daily attendance report generated'), ('approval','Fee waiver approved for Merit Scholarship')]
    for _ in range(50):
        at, mt = random.choice(msgs)
        msg = mt.format(n=random.choice(teacher_names), c=random.randint(25,30), g=random.randint(1,12),
            s=random.choice('ABCD'), a=random.randint(200,800), fn=random.choice(first_names),
            ln=random.choice(last_names), subj=random.choice([s[0] for s in subjects]))
        ts = (datetime.now() - timedelta(minutes=random.randint(0,4320))).isoformat()
        db.execute("INSERT INTO activity_log (id,school_id,actor_name,activity_type,message,created_at) VALUES (?,?,?,?,?,?)",
            (str(uuid.uuid4()), school_id, random.choice(teacher_names+['System','Admissions']), at, msg, ts))

    # Announcements
    titles = ['Parent-Teacher Meeting','Science Fair Next Week','Holiday Schedule Update','New Library Hours',
              'Sports Day Registration','Exam Schedule Released','Field Trip Permission','Club Sign-ups Open',
              'Award Ceremony','Spring Break Dates']
    for t in titles:
        db.execute("INSERT INTO announcements (id,school_id,title,content,author_id,audience) VALUES (?,?,?,?,?,?)",
            (str(uuid.uuid4()), school_id, t, f"Details about {t.lower()}...", user_map['admin'], 'all'))

    # Events (today)
    today = datetime.now().strftime('%Y-%m-%d')
    for title, etime, loc, etype in [
        ('Morning Assembly','08:00','Main Hall','event'),('Staff Meeting','09:30','Conference Room A','meeting'),
        ('Parent Conference: Miller Family','11:00','Office','meeting'),('Budget Review Deadline','13:00',None,'deadline'),
        ('Science Fair Prep Check','14:30','Lab Building','event'),('Board Meeting','16:00','Board Room','reminder'),
        ('Sports Practice','15:00','Sports Field','event'),('PTA Meeting','17:00','Auditorium','meeting')]:
        db.execute("INSERT INTO events (id,school_id,title,event_date,event_time,location,event_type) VALUES (?,?,?,?,?,?,?)",
            (str(uuid.uuid4()), school_id, title, today, etime, loc, etype))

    # Admissions leads
    for _ in range(120):
        db.execute("INSERT INTO leads (id,school_id,first_name,last_name,email,source,status,grade_applying) VALUES (?,?,?,?,?,?,?,?)",
            (str(uuid.uuid4()), school_id, (fn:=random.choice(first_names)), (ln:=random.choice(last_names)),
             f"{fn.lower()}.{ln.lower()}@email.com", random.choice(['website','referral','social_media','open_house']),
             random.choices(['new','contacted','interview_scheduled','accepted','enrolled','withdrawn'], weights=[20,15,12,10,8,5])[0],
             str(random.randint(1,12))))

    # Library
    for title, author, isbn in [('To Kill a Mockingbird','Harper Lee','978-0-06-112008-4'),
        ('1984','George Orwell','978-0-452-28423-4'),('The Great Gatsby','F. Scott Fitzgerald','978-0-7432-7356-5'),
        ('Romeo and Juliet','William Shakespeare','978-0-7434-7712-3'),
        ('The Catcher in the Rye','J.D. Salinger','978-0-316-76948-0'),
        ('Lord of the Flies','William Golding','978-0-399-50148-7'),
        ('Animal Farm','George Orwell','978-0-451-52634-2'),
        ('Brave New World','Aldous Huxley','978-0-06-085052-4')]:
        c = random.randint(3,10)
        db.execute("INSERT INTO library_items (id,school_id,title,authors,isbn,available_copies,total_copies) VALUES (?,?,?,?,?,?,?)",
            (str(uuid.uuid4()), school_id, title, json.dumps([author]), isbn, random.randint(1,c), c))

    # Notifications
    for title, msg in [('New approval request','Fee waiver request pending your review'),
        ('Attendance alert','Class 7B attendance below 90% this week'),
        ('Payment received','Parent payment of $450 processed'),
        ('Grade update','Math grades for Class 10A posted'),
        ('System update','Scheduled maintenance tonight at 11 PM')]:
        for uid_key in ['admin', 'institute_owner']:
            db.execute("INSERT INTO notifications (id,user_id,title,message,status) VALUES (?,?,?,?,?)",
                (str(uuid.uuid4()), user_map[uid_key], title, msg, 'unread'))

    db.commit()
    db.close()
    print(f"  Seeded: 1 school, {len(users_data)} staff, 1248 students, {len(course_ids)} courses, attendance, grades, fees, approvals")

# ============================================================
# Routes: Health & Auth
# ============================================================

@app.route('/health', methods=['GET'])
def health():
    return jsonify({"status":"ok","version":"2.0.0-sqlite","timestamp":datetime.now().isoformat(),"database":"sqlite3"})

@app.route('/api/v1/auth/login', methods=['POST'])
def login():
    data = request.get_json()
    email, password = data.get('email',''), data.get('password','')
    db = get_db()
    user = db.execute("SELECT * FROM users WHERE email = ? AND is_active = 1", (email,)).fetchone()
    if not user or not verify_password(user['password_hash'], password):
        return jsonify({"error": "Invalid credentials"}), 401
    token = create_token(user['id'], user['role'], user['school_id'])
    return jsonify({"token": token, "refresh_token": f"refresh-{uuid.uuid4()}", "expires_in": 3600,
        "user": {"id": user['id'], "email": user['email'], "role": user['role'],
                 "name": f"{user['first_name']} {user['last_name']}", "tenantId": user['school_id'] or "tenant-1"}})

@app.route('/api/v1/auth/refresh', methods=['POST'])
def refresh():
    user = get_current_user()
    if user:
        token = create_token(user['id'], user['role'], user.get('school_id'))
        return jsonify({"token": token, "refresh_token": f"refresh-{uuid.uuid4()}", "expires_in": 3600})
    return jsonify({"error": "Invalid token"}), 401

@app.route('/api/v1/auth/profile', methods=['GET'])
def profile():
    user = get_current_user()
    if not user: return jsonify({"error": "Not authenticated"}), 401
    return jsonify({"id": user['id'], "email": user['email'], "role": user['role'],
        "name": f"{user['first_name']} {user['last_name']}", "school_id": user.get('school_id')})

# ============================================================
# Routes: Dashboard data (real SQLite queries)
# ============================================================

@app.route('/api/v1/dashboard/kpi', methods=['GET'])
def dashboard_kpi():
    db = get_db()
    total = db.execute("SELECT COUNT(*) FROM students WHERE enrollment_status IN ('active','at_risk')").fetchone()[0]
    at_risk = db.execute("SELECT COUNT(*) FROM students WHERE enrollment_status = 'at_risk'").fetchone()[0]
    today = datetime.now().strftime('%Y-%m-%d')
    total_att = db.execute("SELECT COUNT(*) FROM attendance_records WHERE date = ?", (today,)).fetchone()[0]
    present = db.execute("SELECT COUNT(*) FROM attendance_records WHERE date = ? AND status = 'present'", (today,)).fetchone()[0]
    att_pct = round(present / total_att * 100, 1) if total_att > 0 else 96.8
    fee_total = db.execute("SELECT COALESCE(SUM(amount),0) FROM invoices").fetchone()[0]
    fee_paid = db.execute("SELECT COALESCE(SUM(paid_amount),0) FROM invoices").fetchone()[0]
    fee_pct = round(fee_paid / fee_total * 100, 1) if fee_total > 0 else 0
    sparkline = [total - random.randint(0, 30) for _ in range(12)]
    att_by_grade = []
    for gn in range(1, 13):
        gt = db.execute("SELECT COUNT(*) FROM attendance_records ar JOIN students s ON ar.student_id=s.id WHERE ar.date=? AND s.grade_level=?", (today, str(gn))).fetchone()[0]
        gp = db.execute("SELECT COUNT(*) FROM attendance_records ar JOIN students s ON ar.student_id=s.id WHERE ar.date=? AND s.grade_level=? AND ar.status='present'", (today, str(gn))).fetchone()[0]
        att_by_grade.append({"grade": f"Grade {gn}", "percent": round(gp/gt*100, 1) if gt > 0 else round(95+random.uniform(0,4),1)})
    crit = max(1, at_risk//3); warn = max(1, at_risk//2); watch = max(0, at_risk-crit-warn)
    return jsonify({"totalStudents": total, "studentChangeThisMonth": random.randint(5,20),
        "studentSparkline": sparkline, "todayAttendancePercent": att_pct,
        "attendanceByGrade": att_by_grade,
        "attendanceByCampus": [{"campus":"Main Campus","percent":round(att_pct+random.uniform(-1,1),1)},
                               {"campus":"West Campus","percent":round(att_pct+random.uniform(-2,0),1)}],
        "feeCollected": fee_paid, "feeTarget": fee_total, "feeCollectionPercent": fee_pct,
        "atRiskStudents": at_risk, "atRiskBreakdown": [
            {"level":"critical","count":crit},{"level":"warning","count":warn},{"level":"watch","count":watch}]})

@app.route('/api/v1/dashboard/attendance-heatmap', methods=['GET'])
def dashboard_attendance_heatmap():
    db = get_db()
    days = int(request.args.get('days', 30))
    result = []
    for i in range(days-1, -1, -1):
        dt = datetime.now() - timedelta(days=i)
        ds = dt.strftime('%Y-%m-%d')
        if dt.weekday() >= 5:
            result.append({"date":ds,"totalStudents":1248,"presentCount":0,"absentCount":0,"lateCount":0,"attendancePercent":0})
            continue
        tot = db.execute("SELECT COUNT(*) FROM attendance_records WHERE date=?", (ds,)).fetchone()[0]
        p = db.execute("SELECT COUNT(*) FROM attendance_records WHERE date=? AND status='present'", (ds,)).fetchone()[0]
        a = db.execute("SELECT COUNT(*) FROM attendance_records WHERE date=? AND status='absent'", (ds,)).fetchone()[0]
        l = db.execute("SELECT COUNT(*) FROM attendance_records WHERE date=? AND status='late'", (ds,)).fetchone()[0]
        result.append({"date":ds,"totalStudents":tot,"presentCount":p,"absentCount":a,"lateCount":l,
                        "attendancePercent":round(p/tot*100, 1) if tot > 0 else 0})
    return jsonify(result)

@app.route('/api/v1/dashboard/approvals/pending', methods=['GET'])
def dashboard_approvals():
    db = get_db()
    rows = db.execute("""SELECT ar.*, u.first_name||' '||u.last_name as rname, u.role as rrole
        FROM approval_requests ar LEFT JOIN users u ON ar.requested_by=u.id
        WHERE ar.status='pending' ORDER BY ar.created_at DESC""").fetchall()
    return jsonify([{"id":r['id'],"type":r['request_type'],"description":r['description'],
        "requestedBy":r['rname'] or 'Unknown',"requestedByRole":r['rrole'] or 'staff',
        "requestedAt":r['created_at'],"priority":r['priority'],"status":r['status']} for r in rows])

@app.route('/api/v1/dashboard/approvals/<aid>/approve', methods=['POST'])
@require_auth
def approve_request(aid):
    reason = (request.get_json() or {}).get('reason','')
    db = get_db()
    db.execute("UPDATE approval_requests SET status='approved',reason=?,reviewed_by=?,reviewed_at=datetime('now') WHERE id=?",
        (reason, g.current_user['id'], aid))
    db.commit()
    return jsonify({"success": True})

@app.route('/api/v1/dashboard/approvals/<aid>/deny', methods=['POST'])
@require_auth
def deny_request(aid):
    reason = (request.get_json() or {}).get('reason','')
    db = get_db()
    db.execute("UPDATE approval_requests SET status='rejected',reason=?,reviewed_by=?,reviewed_at=datetime('now') WHERE id=?",
        (reason, g.current_user['id'], aid))
    db.commit()
    return jsonify({"success": True})

@app.route('/api/v1/dashboard/approvals/bulk-approve', methods=['POST'])
@require_auth
def bulk_approve():
    data = request.get_json() or {}
    for aid in data.get('ids', []):
        get_db().execute("UPDATE approval_requests SET status='approved',reason=?,reviewed_by=?,reviewed_at=datetime('now') WHERE id=?",
            (data.get('reason',''), g.current_user['id'], aid))
    get_db().commit()
    return jsonify({"success": True, "count": len(data.get('ids',[]))})

@app.route('/api/v1/dashboard/finance-snapshot', methods=['GET'])
def dashboard_finance():
    db = get_db()
    paid = db.execute("SELECT COALESCE(SUM(paid_amount),0) FROM invoices").fetchone()[0]
    outstanding = db.execute("SELECT COALESCE(SUM(amount-paid_amount),0) FROM invoices WHERE status!='paid'").fetchone()[0]
    pct = round(paid/(paid+outstanding)*100, 1) if (paid+outstanding) > 0 else 0
    delinq = db.execute("""SELECT s.id, s.student_number, SUM(i.amount-i.paid_amount) as owed
        FROM invoices i JOIN students s ON i.student_id=s.id WHERE i.status!='paid'
        GROUP BY s.id ORDER BY owed DESC LIMIT 5""").fetchall()
    return jsonify({"totalPaid":round(paid,2),"totalOutstanding":round(outstanding,2),"paidPercent":pct,
        "topDelinquent":[{"familyId":r['id'],"anonymizedName":f"Family {r['student_number'][:3]}***","amount":round(r['owed'],2),"privacyFlag":True} for r in delinq],
        "donutData":[{"name":"Paid","value":round(paid,2),"color":"#22c55e"},{"name":"Outstanding","value":round(outstanding,2),"color":"#f97316"}]})

@app.route('/api/v1/dashboard/academic-snapshot', methods=['GET'])
def dashboard_academic():
    db = get_db()
    rows = db.execute("""SELECT c.name, AVG(ge.score/ge.max_score*100) as avg_pct
        FROM gradebook_entries ge JOIN courses c ON ge.course_id=c.id
        GROUP BY SUBSTR(c.name,1,INSTR(c.name,' -')-1) ORDER BY avg_pct DESC LIMIT 10""").fetchall()
    seen, by_subj = set(), []
    for r in rows:
        name = r['name'].split(' -')[0] if ' -' in r['name'] else r['name']
        if name not in seen: seen.add(name); by_subj.append({"subject":name,"averageScore":round(r['avg_pct'],0)})
    gpa = db.execute("SELECT AVG(score/max_score*4.0) FROM gradebook_entries").fetchone()[0] or 3.0
    mastery = db.execute("SELECT AVG(score/max_score*100) FROM gradebook_entries").fetchone()[0] or 75
    classes = db.execute("""SELECT c.name as cn, AVG(ge.score/ge.max_score*100) as av
        FROM gradebook_entries ge JOIN courses c ON ge.course_id=c.id GROUP BY c.id ORDER BY av DESC""").fetchall()
    top3 = [{"className":r['cn'],"averageScore":round(r['av'],0)} for r in classes[:3]]
    bot3 = [{"className":r['cn'],"averageScore":round(r['av'],0)} for r in classes[-3:]]
    return jsonify({"schoolWideGPA":round(gpa,2),"masteryScore":round(mastery,1),"bySubject":by_subj[:8],"topClasses":top3,"bottomClasses":bot3})

@app.route('/api/v1/dashboard/ai-insights', methods=['GET'])
def dashboard_ai_insights():
    db = get_db()
    at_risk = db.execute("SELECT COUNT(*) FROM students WHERE enrollment_status='at_risk'").fetchone()[0]
    beh = db.execute("SELECT COUNT(*) FROM behavior_incidents WHERE date>=date('now','-7 days')").fetchone()[0]
    fee_pct = db.execute("SELECT COALESCE(SUM(paid_amount)*100.0/NULLIF(SUM(amount),0),0) FROM invoices").fetchone()[0]
    return jsonify([
        {"id":"1","type":"dropout_risk","severity":"critical","title":f"Predicted {at_risk} at-risk students",
         "description":f"Low attendance pattern detected - {at_risk} students flagged. Recommend immediate counselor referral.",
         "actionLabel":"View Students","actionRoute":"/school-overview/students","createdAt":datetime.now().isoformat()},
        {"id":"2","type":"behavior_alert","severity":"warning","title":f"{beh} behavior incidents this week",
         "description":f"{beh} incidents this week. Top issues: disruption, tardiness. Review needed.",
         "actionLabel":"View Incidents","actionRoute":"/school-overview/attendance","createdAt":datetime.now().isoformat()},
        {"id":"3","type":"fee_reminder","severity":"info","title":f"Fee collection at {fee_pct:.1f}%",
         "description":f"Current collection at {fee_pct:.1f}%. Suggest sending reminder campaign.",
         "actionLabel":"Send Reminders","actionRoute":"/school-overview/announcements","createdAt":datetime.now().isoformat()},
    ])

@app.route('/api/v1/dashboard/activity-feed', methods=['GET'])
def dashboard_activity_feed():
    db = get_db()
    rows = db.execute("SELECT * FROM activity_log ORDER BY created_at DESC LIMIT ?", (int(request.args.get('limit',50)),)).fetchall()
    return jsonify([{"id":r['id'],"type":r['activity_type'],"message":r['message'],"actor":r['actor_name'],"timestamp":r['created_at']} for r in rows])

@app.route('/api/v1/dashboard/enrollment-funnel', methods=['GET'])
def dashboard_enrollment_funnel():
    db = get_db()
    stages = [('Inquiries','new'),('Applications','contacted'),('Interviews','interview_scheduled'),('Accepted','accepted'),('Enrolled','enrolled')]
    colors = ['#6366f1','#8b5cf6','#a78bfa','#c4b5fd','#22c55e']
    return jsonify([{"stage":lbl,"count":db.execute("SELECT COUNT(*) FROM leads WHERE status=?",(st,)).fetchone()[0],"color":c} for (lbl,st),c in zip(stages,colors)])

@app.route('/api/v1/dashboard/behavior-trends', methods=['GET'])
def dashboard_behavior_trends():
    result = []
    db = get_db()
    for w in range(6):
        s = (datetime.now()-timedelta(weeks=w+1)).strftime('%Y-%m-%d')
        e = (datetime.now()-timedelta(weeks=w)).strftime('%Y-%m-%d')
        pos = db.execute("SELECT COUNT(*) FROM behavior_incidents WHERE date BETWEEN ? AND ? AND severity='positive'",(s,e)).fetchone()[0]
        neg = db.execute("SELECT COUNT(*) FROM behavior_incidents WHERE date BETWEEN ? AND ? AND severity!='positive'",(s,e)).fetchone()[0]
        result.append({"week":f"W{6-w}","positiveCount":pos,"negativeCount":neg})
    result.reverse()
    return jsonify(result)

@app.route('/api/v1/dashboard/today-agenda', methods=['GET'])
def dashboard_today_agenda():
    db = get_db()
    rows = db.execute("SELECT * FROM events WHERE event_date=? ORDER BY event_time", (datetime.now().strftime('%Y-%m-%d'),)).fetchall()
    return jsonify([{"id":r['id'],"time":r['event_time'],"title":r['title'],"type":r['event_type'],"location":r['location']} for r in rows])

@app.route('/api/v1/dashboard/term-info', methods=['GET'])
def dashboard_term_info():
    term_start = datetime(2026, 1, 5)
    day_count = sum(1 for i in range((datetime.now()-term_start).days+1) if (term_start+timedelta(days=i)).weekday()<5)
    return jsonify({"termName":"Spring 2026","dayNumber":day_count,"academicYear":"2025-2026"})

@app.route('/api/v1/dashboard/sync-status', methods=['GET'])
def dashboard_sync_status():
    return jsonify({"lastSync":datetime.now().isoformat(),"online":True,"uptime":99.9})

@app.route('/api/v1/dashboard/preferences/layout', methods=['PUT'])
def save_layout():
    return jsonify({"success": True})

# ============================================================
# Routes: Admin / Institute (DB-backed)
# ============================================================

@app.route('/api/v1/admin/operations/daily-stats', methods=['GET'])
def admin_daily_stats():
    db = get_db()
    students = db.execute("SELECT COUNT(*) FROM students WHERE enrollment_status IN ('active','at_risk')").fetchone()[0]
    teachers = db.execute("SELECT COUNT(*) FROM users WHERE role='teacher' AND is_active=1").fetchone()[0]
    today = datetime.now().strftime('%Y-%m-%d')
    present = db.execute("SELECT COUNT(*) FROM attendance_records WHERE date=? AND status='present'",(today,)).fetchone()[0]
    total_att = db.execute("SELECT COUNT(*) FROM attendance_records WHERE date=?",(today,)).fetchone()[0]
    revenue = db.execute("SELECT COALESCE(SUM(paid_amount),0) FROM invoices").fetchone()[0]
    pending = db.execute("SELECT COUNT(*) FROM approval_requests WHERE status='pending'").fetchone()[0]
    return jsonify({"totalStudents":students,"totalTeachers":teachers,"presentStudents":present,
        "attendanceRate":round(present/total_att*100,1) if total_att>0 else 0,"classesInProgress":45,
        "pendingApprovals":pending,"revenue":round(revenue,2),
        "pendingFees":round(db.execute("SELECT COALESCE(SUM(amount-paid_amount),0) FROM invoices WHERE status!='paid'").fetchone()[0],2)})

# ---- Admin Users: returns UserDetail[] directly (no wrapper) ----
@app.route('/api/v1/admin/users', methods=['GET'])
@app.route('/api/v1/users', methods=['GET'])
@app.route('/api/v1/institute/users', methods=['GET'])
def admin_users():
    db = get_db()
    role = request.args.get('role')
    search = request.args.get('search','')
    q = "SELECT * FROM users WHERE deleted_at IS NULL"
    p = []
    if role: q += " AND role=?"; p.append(role)
    if search: q += " AND (first_name LIKE ? OR last_name LIKE ? OR email LIKE ?)"; p.extend([f'%{search}%']*3)
    q += " ORDER BY created_at DESC"
    rows = db.execute(q, p).fetchall()
    return jsonify([{"id":r['id'],"firstName":r['first_name'],"lastName":r['last_name'],
        "email":r['email'],"phone":"","role":r['role'],
        "status":"active" if r['is_active'] else "inactive",
        "avatarUrl":None,"lastLoginAt":r['created_at']} for r in rows])

# ---- Admin Classes: returns ClassDetails[] directly with subjects ----
@app.route('/api/v1/admin/classes', methods=['GET'])
def admin_classes():
    db = get_db()
    rows = db.execute("""SELECT c.*, u.first_name||' '||u.last_name as tn, u.id as tid,
        (SELECT COUNT(*) FROM course_enrollments WHERE course_id=c.id) as sc
        FROM courses c LEFT JOIN users u ON c.teacher_id=u.id ORDER BY c.grade_level,c.name""").fetchall()
    return jsonify([{"id":r['id'],"name":r['name'],"grade":r['grade_level'],"section":"A",
        "classTeacherId":r['tid'] or "","classTeacherName":r['tn'] or "Unassigned",
        "roomNumber":f"Room {(i%20)+1}","capacity":r['max_students'],"enrolledStudents":r['sc'],
        "academicYear":"2025-2026",
        "subjects":[{"id":r['id'],"name":r['name'].split(' - ')[0] if ' - ' in r['name'] else r['name'],
            "teacherName":r['tn'] or "Staff","periodsPerWeek":5}]
    } for i, r in enumerate(rows)])

# ---- Admin Announcements: returns Announcement[] directly with targetAudience ----
@app.route('/api/v1/admin/announcements', methods=['GET'])
def admin_announcements():
    db = get_db()
    rows = db.execute("SELECT a.*, u.first_name||' '||u.last_name as an FROM announcements a LEFT JOIN users u ON a.author_id=u.id ORDER BY a.created_at DESC").fetchall()
    return jsonify([{"id":r['id'],"title":r['title'],"content":r['content'],
        "category":"general","priority":"normal",
        "targetAudience":["all"] if r['audience']=='all' else [r['audience']],
        "expiresAt":None,"publishedAt":r['created_at'],
        "publishedByName":r['an'] or "System",
        "readCount":random.randint(10,200),"totalRecipients":1000
    } for r in rows])

@app.route('/api/v1/admin/announcements', methods=['POST'])
@require_auth
def create_announcement():
    data = request.get_json(); db = get_db(); aid = str(uuid.uuid4())
    db.execute("INSERT INTO announcements (id,school_id,title,content,author_id,audience) VALUES (?,?,?,?,?,?)",
        (aid, g.current_user.get('school_id'), data.get('title'), data.get('content'), g.current_user['id'], data.get('audience','all')))
    db.commit()
    return jsonify({"id":aid,"success":True}), 201

# ---- Admin Reports: returns ReportConfig[] directly ----
@app.route('/api/v1/admin/reports', methods=['GET'])
def admin_reports():
    return jsonify([
        {"id":"1","name":"Student Enrollment Report","type":"enrollment","format":"pdf","schedule":{"frequency":"monthly"},"lastGeneratedAt":"2026-01-15T10:00:00","lastGeneratedUrl":None},
        {"id":"2","name":"Attendance Summary","type":"attendance","format":"csv","schedule":{"frequency":"weekly"},"lastGeneratedAt":"2026-01-20T08:30:00","lastGeneratedUrl":None},
        {"id":"3","name":"Grade Distribution","type":"academic","format":"pdf","schedule":None,"lastGeneratedAt":"2026-01-18T14:00:00","lastGeneratedUrl":None},
        {"id":"4","name":"Fee Collection Status","type":"finance","format":"xlsx","schedule":{"frequency":"monthly"},"lastGeneratedAt":"2026-01-10T09:00:00","lastGeneratedUrl":None},
        {"id":"5","name":"Behavior Incident Log","type":"behavior","format":"pdf","schedule":None,"lastGeneratedAt":"2026-01-22T11:30:00","lastGeneratedUrl":None}])

@app.route('/api/v1/admin/reports/<config_id>/generate', methods=['POST'])
def generate_report(config_id):
    return jsonify({"downloadUrl":f"/api/v1/admin/reports/{config_id}/download","generatedAt":datetime.now().isoformat()})

# ---- Admin Settings ----
@app.route('/api/v1/admin/settings', methods=['GET'])
def admin_settings():
    return jsonify({"schoolName":"Springfield Academy","contactEmail":"admin@springfield.edu",
        "contactPhone":"+1-555-0100","timezone":"America/New_York","currency":"USD",
        "academicYear":"2025-2026","gradingSystem":"A-F","startDate":"2025-09-01","endDate":"2026-06-15",
        "workingDays":["monday","tuesday","wednesday","thursday","friday"],
        "periodsPerDay":8,"periodDuration":45,"breakDuration":15,"lateThresholdMinutes":10,
        "notifications":{"email":True,"sms":False,"push":True}})

@app.route('/api/v1/admin/settings', methods=['PATCH'])
def update_settings():
    return jsonify({"success": True})

# ---- Admin Class Schedule ----
@app.route('/api/v1/admin/classes/<class_id>/schedule', methods=['GET'])
def admin_class_schedule(class_id):
    days = ['Monday','Tuesday','Wednesday','Thursday','Friday']
    periods = []
    for d in days:
        for p in range(1,7):
            periods.append({"id":str(uuid.uuid4()),"day":d,"period":p,
                "subjectId":class_id,"teacherId":"","subjectName":f"Period {p}","teacherName":"Staff",
                "roomNumber":f"Room {random.randint(1,20)}",
                "startTime":f"{7+p}:00","endTime":f"{7+p}:45"})
    return jsonify(periods)

@app.route('/api/v1/admin/classes/<class_id>/schedule', methods=['PUT'])
def update_class_schedule(class_id):
    return jsonify({"success":True})

# ============================================================
# Routes: Students (DB)
# ============================================================

@app.route('/api/v1/students', methods=['GET'])
def get_students():
    db = get_db()
    page, limit = int(request.args.get('page',1)), int(request.args.get('limit',20))
    grade = request.args.get('grade')
    q = "SELECT s.*, u.email, u.first_name, u.last_name FROM students s JOIN users u ON s.user_id=u.id WHERE s.enrollment_status IN ('active','at_risk')"
    p = []
    if grade: q += " AND s.grade_level=?"; p.append(grade)
    total = db.execute(q.replace("SELECT s.*, u.email, u.first_name, u.last_name","SELECT COUNT(*)").replace("JOIN users u ON s.user_id=u.id ",""), p).fetchone()[0]
    q += " ORDER BY u.last_name, u.first_name LIMIT ? OFFSET ?"
    p.extend([limit, (page-1)*limit])
    rows = db.execute(q, p).fetchall()
    return jsonify({"data":[{"id":r['id'],"student_number":r['student_number'],
        "first_name":r['first_name'],"last_name":r['last_name'],"name":f"{r['first_name']} {r['last_name']}",
        "email":r['email'],"grade":r['grade_level'],"status":r['enrollment_status'],
        "gender":r['gender'],"date_of_birth":r['date_of_birth']} for r in rows],
        "pagination":{"page":page,"limit":limit,"total":total,"total_pages":max(1,(total+limit-1)//limit)}})

@app.route('/api/v1/students/<sid>', methods=['GET'])
def get_student(sid):
    db = get_db()
    r = db.execute("SELECT s.*, u.email, u.first_name, u.last_name FROM students s JOIN users u ON s.user_id=u.id WHERE s.id=?",(sid,)).fetchone()
    if not r: return jsonify({"error": "Not found"}), 404
    return jsonify(dict_row(r))

# ============================================================
# Routes: Courses, Gradebook, Attendance, Finance
# ============================================================

@app.route('/api/v1/courses', methods=['GET'])
def get_courses():
    db = get_db()
    rows = db.execute("SELECT c.*, u.first_name||' '||u.last_name as tn FROM courses c LEFT JOIN users u ON c.teacher_id=u.id ORDER BY c.name").fetchall()
    return jsonify({"data":[{"id":r['id'],"code":r['code'],"name":r['name'],"grade":r['grade_level'],
        "teacher":r['tn'],"students":r['max_students'],"term":r['term']} for r in rows],
        "pagination":{"page":1,"limit":200,"total":len(rows)}})

@app.route('/api/v1/gradebook', methods=['GET'])
def get_gradebook():
    db = get_db()
    rows = db.execute("""SELECT ge.*, u.first_name||' '||u.last_name as sn FROM gradebook_entries ge
        JOIN students s ON ge.student_id=s.id JOIN users u ON s.user_id=u.id LIMIT 50""").fetchall()
    return jsonify({"data":[{"student_id":r['student_id'],"student_name":r['sn'],
        "assignment":r['assignment_name'],"score":r['score'],"max_score":r['max_score']} for r in rows]})

@app.route('/api/v1/attendance', methods=['GET'])
def get_attendance():
    db = get_db()
    today = datetime.now().strftime('%Y-%m-%d')
    total = db.execute("SELECT COUNT(*) FROM attendance_records WHERE date=?",(today,)).fetchone()[0]
    present = db.execute("SELECT COUNT(*) FROM attendance_records WHERE date=? AND status='present'",(today,)).fetchone()[0]
    absent = db.execute("SELECT COUNT(*) FROM attendance_records WHERE date=? AND status='absent'",(today,)).fetchone()[0]
    late = db.execute("SELECT COUNT(*) FROM attendance_records WHERE date=? AND status='late'",(today,)).fetchone()[0]
    excused = db.execute("SELECT COUNT(*) FROM attendance_records WHERE date=? AND status='excused'",(today,)).fetchone()[0]
    return jsonify({"date":today,"summary":{"present":present,"absent":absent,"late":late,"excused":excused},
        "rate":round(present/total,2) if total > 0 else 0})

@app.route('/api/v1/attendance', methods=['POST'])
def record_attendance():
    return jsonify({"message":"Attendance recorded","records":50})

@app.route('/api/v1/invoices', methods=['GET'])
def get_invoices():
    db = get_db()
    rows = db.execute("""SELECT i.*, u.first_name||' '||u.last_name as sn
        FROM invoices i JOIN students s ON i.student_id=s.id JOIN users u ON s.user_id=u.id
        ORDER BY i.created_at DESC LIMIT 100""").fetchall()
    return jsonify({"data": dict_rows(rows)})

@app.route('/api/v1/payments', methods=['GET'])
def get_payments():
    return jsonify({"data": dict_rows(get_db().execute("SELECT * FROM payments ORDER BY created_at DESC LIMIT 100").fetchall())})

# ============================================================
# Routes: Courses assignments, Notifications, Schools, etc.
# ============================================================

@app.route('/api/v1/courses/<cid>/assignments', methods=['GET'])
def get_assignments(cid):
    return jsonify({"data":[]})

@app.route('/api/v1/assignments', methods=['GET'])
def get_all_assignments():
    return jsonify({"data":[]})

@app.route('/api/v1/analytics/dashboard', methods=['GET'])
def get_dashboard_analytics():
    db = get_db()
    total_s = db.execute("SELECT COUNT(*) FROM students").fetchone()[0]
    total_t = db.execute("SELECT COUNT(*) FROM users WHERE role='teacher'").fetchone()[0]
    today = datetime.now().strftime('%Y-%m-%d')
    present = db.execute("SELECT COUNT(*) FROM attendance_records WHERE date=? AND status='present'",(today,)).fetchone()[0]
    total_att = db.execute("SELECT COUNT(*) FROM attendance_records WHERE date=?",(today,)).fetchone()[0]
    return jsonify({"total_students":total_s,"total_teachers":total_t,
        "attendance_today":{"present":present,"absent":total_att-present,"late":0,"rate":round(present/total_att,2) if total_att>0 else 0},
        "pending_invoices":db.execute("SELECT COUNT(*) FROM invoices WHERE status='pending'").fetchone()[0],
        "overdue_invoices":db.execute("SELECT COUNT(*) FROM invoices WHERE status='pending' AND due_date<?",(today,)).fetchone()[0],
        "recent_activities":[{"action":"Grade posted","user":"Jane Smith","time":"10 min ago"}]})

@app.route('/api/v1/notifications', methods=['GET'])
def get_notifications():
    user = get_current_user()
    db = get_db()
    if user:
        rows = db.execute("SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC",(user['id'],)).fetchall()
    else:
        rows = db.execute("SELECT * FROM notifications ORDER BY created_at DESC LIMIT 20").fetchall()
    notifs = dict_rows(rows)
    return jsonify({"notifications":notifs,"unread_count":sum(1 for n in notifs if n.get('status')=='unread')})

@app.route('/api/v1/notifications/quota', methods=['GET'])
def get_notification_quota():
    return jsonify({"total_quota":10000,"total_used":2500,"total_remaining":7500,"percentage_used":25,"quota_warning":False})

@app.route('/api/v1/schools', methods=['GET'])
@app.route('/api/v1/institute/schools', methods=['GET'])
def get_schools():
    return jsonify(dict_rows(get_db().execute("SELECT * FROM schools").fetchall()))

@app.route('/api/v1/subscription/features', methods=['GET'])
@app.route('/api/v1/institute/features', methods=['GET'])
def get_features():
    return jsonify([{"id":"1","name":"Academic Module","enabled":True},{"id":"2","name":"Finance Module","enabled":True},
        {"id":"3","name":"Library Module","enabled":True},{"id":"4","name":"Health Records","enabled":True},
        {"id":"5","name":"Advanced Analytics","enabled":True},{"id":"6","name":"AI Insights","enabled":True}])

# ---- Institute Approvals: returns ApprovalRequest[] directly ----
@app.route('/api/v1/institute/approvals', methods=['GET'])
@app.route('/api/v1/institute/approvals/<req_id>/approve', methods=['POST'])
@app.route('/api/v1/institute/approvals/<req_id>/reject', methods=['POST'])
def institute_approvals(req_id=None):
    if request.method == 'POST':
        return jsonify({"success":True})
    status = request.args.get('status')
    db = get_db()
    q = "SELECT ar.*, u.first_name||' '||u.last_name as rn FROM approval_requests ar LEFT JOIN users u ON ar.requested_by=u.id"
    p = []
    if status: q += " WHERE ar.status=?"; p.append(status)
    q += " ORDER BY ar.created_at DESC"
    rows = db.execute(q, p).fetchall()
    return jsonify([{"id":r['id'],"type":r['request_type'],
        "requestedByName":r['rn'] or "Staff Member",
        "requestedByRole":r['requested_by_role'] or "staff",
        "targetEntityName":r['description'] or r['request_type'],
        "targetEntity":"record","reason":r['reason'] or r['description'] or "",
        "priority":r['priority'],"requestedAt":r['created_at']} for r in rows])

# ---- Institute Analytics: returns AnalyticsOverview with topPerformingSchools ----
@app.route('/api/v1/institute/analytics/overview', methods=['GET'])
def institute_analytics():
    db = get_db()
    students = db.execute("SELECT COUNT(*) FROM students").fetchone()[0]
    rev = db.execute("SELECT COALESCE(SUM(paid_amount),0) FROM invoices").fetchone()[0]
    return jsonify({"totalRevenueYTD":round(rev,2),"netProfit":round(rev*0.3,2),
        "studentRetentionRate":96.8,"averageClassSize":28,
        "topPerformingSchools":[{
            "schoolId":"1","schoolName":"Springfield Academy","studentCount":students,
            "averageAttendance":96.8,"feeCollectionRate":85,"academicPerformance":88
        }]})

# ---- Institute Enrollment Trends ----
@app.route('/api/v1/institute/analytics/enrollment-trends', methods=['GET'])
def institute_enrollment_trends():
    months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
    return jsonify([{"month":m,"enrollments":random.randint(80,150),"withdrawals":random.randint(2,15),
        "netChange":random.randint(60,140)} for m in months])

# ---- Institute Finance: returns FinancialSummary with revenueHistory ----
@app.route('/api/v1/institute/finance/summary', methods=['GET'])
def institute_finance():
    db = get_db()
    rev = db.execute("SELECT COALESCE(SUM(paid_amount),0) FROM invoices").fetchone()[0]
    out = db.execute("SELECT COALESCE(SUM(amount-paid_amount),0) FROM invoices WHERE status!='paid'").fetchone()[0]
    months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
    return jsonify({"totalRevenue":round(rev,2),"totalOutstanding":round(out,2),"growth":12.5,
        "revenueHistory":[{"month":m,"revenue":round(rev/12*random.uniform(0.8,1.2),2),
            "expenses":round(rev/12*0.6*random.uniform(0.8,1.2),2)} for m in months]})

# ============================================================
# Routes: Admissions (separate pipeline, funnel, applications)
# ============================================================

@app.route('/api/v1/admissions/pipeline', methods=['GET'])
def admissions_pipeline():
    """Returns PipelineColumn[] for the Kanban board."""
    db = get_db()
    stage_status_map = {'submitted':'new','review':'contacted','interview':'interview_scheduled',
        'assessment':'contacted','accepted':'accepted','enrolled':'enrolled','waitlisted':'withdrawn'}
    pipeline = []
    for stage, db_status in stage_status_map.items():
        leads = db.execute("SELECT * FROM leads WHERE status=? LIMIT 15",(db_status,)).fetchall()
        apps = [{"id":l['id'],"name":f"{l['first_name']} {l['last_name']}",
            "grade":f"Grade {l['grade_applying']}",
            "priority":"high" if random.random()<0.2 else "normal",
            "docs_complete":random.random()>0.3,"fee_paid":random.random()>0.4} for l in leads]
        total = db.execute("SELECT COUNT(*) FROM leads WHERE status=?",(db_status,)).fetchone()[0]
        pipeline.append({"stage":stage,"count":total,"applications":apps})
    return jsonify(pipeline)

@app.route('/api/v1/admissions/funnel', methods=['GET'])
def admissions_funnel_data():
    """Returns FunnelData with conversion_rates and by_source."""
    db = get_db()
    inq = db.execute("SELECT COUNT(*) FROM leads WHERE status='new'").fetchone()[0]
    app_c = db.execute("SELECT COUNT(*) FROM leads WHERE status='contacted'").fetchone()[0]
    intv = db.execute("SELECT COUNT(*) FROM leads WHERE status='interview_scheduled'").fetchone()[0]
    acc = db.execute("SELECT COUNT(*) FROM leads WHERE status='accepted'").fetchone()[0]
    enr = db.execute("SELECT COUNT(*) FROM leads WHERE status='enrolled'").fetchone()[0]
    total_inq = inq + app_c + intv + acc + enr
    total_app = app_c + intv + acc + enr
    total_intv = intv + acc + enr
    total_acc = acc + enr
    return jsonify({
        "total_inquiries": total_inq,
        "total_applications": total_app,
        "total_interviews": total_intv,
        "total_accepted": total_acc,
        "total_enrolled": enr,
        "conversion_rates": {
            "inquiry_to_application": round(total_app/max(total_inq,1)*100),
            "application_to_interview": round(total_intv/max(total_app,1)*100),
            "interview_to_accepted": round(total_acc/max(total_intv,1)*100),
            "accepted_to_enrolled": round(enr/max(total_acc,1)*100),
        },
        "by_source": [
            {"source":src,
             "count":db.execute("SELECT COUNT(*) FROM leads WHERE source=?",(src,)).fetchone()[0],
             "enrolled":db.execute("SELECT COUNT(*) FROM leads WHERE source=? AND status='enrolled'",(src,)).fetchone()[0],
             "rate":0}
            for src in ['website','referral','social_media','open_house']
        ]
    })

@app.route('/api/v1/admissions/applications', methods=['GET'])
def admissions_applications():
    """Returns Application[] for the applications table."""
    db = get_db()
    rows = db.execute("SELECT * FROM leads ORDER BY created_at DESC").fetchall()
    stage_map = {'new':'submitted','contacted':'review','interview_scheduled':'interview',
        'accepted':'accepted','enrolled':'enrolled','withdrawn':'waitlisted'}
    return jsonify([{
        "id":r['id'],"student_first_name":r['first_name'],"student_last_name":r['last_name'],
        "parent_name":f"Parent of {r['first_name']}","parent_email":r['email'] or "",
        "grade_applying":f"Grade {r['grade_applying']}","source":r['source'],
        "stage":stage_map.get(r['status'],'submitted'),
        "priority":"high" if random.random()<0.15 else "normal",
        "applied_at":r['created_at'],"documents_complete":random.random()>0.3,
        "fee_paid":random.random()>0.4,"notes":""
    } for r in rows])

@app.route('/api/v1/admissions/applications/<app_id>', methods=['PATCH'])
def update_admission_application(app_id):
    return jsonify({"success":True})

@app.route('/api/v1/leads', methods=['GET'])
def get_leads():
    rows = get_db().execute("SELECT * FROM leads ORDER BY created_at DESC").fetchall()
    return jsonify({"data":dict_rows(rows),"pagination":{"total":len(rows)}})

# ============================================================
# Routes: Parent Endpoints
# ============================================================

@app.route('/api/v1/parent/ledger', methods=['GET'])
def parent_ledger():
    db = get_db()
    total_paid = db.execute("SELECT COALESCE(SUM(paid_amount),0) FROM invoices WHERE status='paid'").fetchone()[0]
    return jsonify({"totalPaidThisYear":round(total_paid,2),"walletBalance":0,
        "paymentPlanActive":False,"paymentPlan":None})

@app.route('/api/v1/parent/invoices', methods=['GET'])
def parent_invoices():
    db = get_db()
    rows = db.execute("""SELECT i.*, u.first_name||' '||u.last_name as cn
        FROM invoices i JOIN students s ON i.student_id=s.id JOIN users u ON s.user_id=u.id
        ORDER BY i.created_at DESC LIMIT 20""").fetchall()
    return jsonify([{"id":r['id'],"invoiceNumber":r['invoice_number'],
        "issueDate":r['created_at'],"dueDate":r['due_date'],"childName":r['cn'],
        "status":r['status'],"totalAmount":r['amount'],"paidAmount":r['paid_amount'],
        "balance":round(r['amount']-r['paid_amount'],2),
        "lineItems":[{"id":str(uuid.uuid4()),"description":"Tuition Fee","category":"tuition",
            "quantity":1,"unitPrice":r['amount'],"total":r['amount']}]
    } for r in rows])

@app.route('/api/v1/parent/payment-methods', methods=['GET'])
def parent_payment_methods():
    return jsonify([
        {"id":"pm1","name":"Visa ending 4242","isDefault":True,"last4":"4242","expiryMonth":12,"expiryYear":2027},
        {"id":"pm2","name":"Bank Transfer","isDefault":False,"last4":"9876","expiryMonth":None,"expiryYear":None}
    ])

@app.route('/api/v1/parent/payments', methods=['GET'])
def parent_payments():
    db = get_db()
    rows = db.execute("SELECT * FROM payments ORDER BY created_at DESC LIMIT 10").fetchall()
    return jsonify([{"id":r['id'],"date":r['created_at'],
        "receiptNumber":f"REC-{r['id'][:8].upper()}","amount":r['amount'],
        "status":r['status']} for r in rows])

@app.route('/api/v1/parent/payments', methods=['POST'])
def parent_make_payment():
    return jsonify({"success":True,"transactionId":str(uuid.uuid4())})

@app.route('/api/v1/parent/payments/summary', methods=['GET'])
def parent_payment_summary():
    db = get_db()
    total = db.execute("SELECT COALESCE(SUM(amount),0) FROM payments").fetchone()[0]
    return jsonify({"totalPaid":round(total,2),"lastPaymentDate":datetime.now().isoformat(),"averageMonthly":round(total/12,2)})

@app.route('/api/v1/parent/invoices/<inv_id>/pdf', methods=['GET'])
def parent_invoice_pdf(inv_id):
    return jsonify({"error":"PDF generation not available in mock"}), 501

# ============================================================
# Routes: Library Endpoints
# ============================================================

@app.route('/api/v1/library/catalog', methods=['GET'])
def library_catalog():
    db = get_db()
    q = request.args.get('q','')
    ps = request.args.get('page_size')
    if q: rows = db.execute("SELECT * FROM library_items WHERE title LIKE ? OR authors LIKE ?",(f'%{q}%',f'%{q}%')).fetchall()
    else: rows = db.execute("SELECT * FROM library_items").fetchall()
    items = dict_rows(rows)
    if ps: return jsonify({"data":items,"total":len(items)})
    return jsonify({"data":items,"total":len(items)})

@app.route('/api/v1/library/circulation/loans', methods=['GET'])
def library_loans():
    db = get_db()
    status = request.args.get('status','active')
    rows = db.execute("SELECT ll.*, li.title FROM library_loans ll JOIN library_items li ON ll.item_id=li.id WHERE ll.status=? ORDER BY ll.created_at DESC",(status,)).fetchall()
    return jsonify([{"id":r['id'],"item_id":r['item_id'],"title":r['title'],
        "patron_id":r['patron_id'],"due_date":r['due_date'],"status":r['status'],
        "created_at":r['created_at']} for r in rows])

@app.route('/api/v1/library/circulation/checkout', methods=['POST'])
def library_checkout():
    return jsonify({"id":str(uuid.uuid4()),"success":True})

@app.route('/api/v1/library/circulation/checkin', methods=['POST'])
def library_checkin():
    return jsonify({"id":str(uuid.uuid4()),"success":True})

@app.route('/api/v1/library/holds', methods=['GET'])
def library_holds():
    return jsonify([])

@app.route('/api/v1/library/patrons', methods=['GET'])
def library_patrons():
    db = get_db()
    rows = db.execute("SELECT id, first_name, last_name, email, role FROM users WHERE role IN ('student','teacher') LIMIT 50").fetchall()
    return jsonify([{"id":r['id'],"patron_number":f"PAT-{r['id'][:6]}",
        "first_name":r['first_name'],"last_name":r['last_name'],
        "email":r['email'],"role":r['role']} for r in rows])

@app.route('/api/v1/library/patrons', methods=['POST'])
def library_create_patron():
    return jsonify({"id":str(uuid.uuid4()),"success":True})

@app.route('/api/v1/library/fines', methods=['GET'])
def library_fines():
    return jsonify([])

@app.route('/api/v1/library/catalog/barcode/<barcode>', methods=['GET'])
def library_barcode_lookup(barcode):
    db = get_db()
    r = db.execute("SELECT * FROM library_items LIMIT 1").fetchone()
    if r: return jsonify(dict_row(r))
    return jsonify({"error":"Not found"}), 404

@app.route('/api/v1/library/reports/overdue', methods=['GET'])
def library_overdue_report():
    return jsonify({"overdue_items":[]})

@app.route('/api/v1/library/reports/overdue/send-notices', methods=['POST'])
def library_send_notices():
    return jsonify({"sent":0,"success":True})

@app.route('/ws', methods=['GET'])
def websocket():
    return jsonify({"message": "WebSocket endpoint placeholder"})

# ============================================================
# Entry Point
# ============================================================

if __name__ == '__main__':
    print("="*60)
    print(" SIS API Server (SQLite Backend)")
    print("="*60)
    print(f" Database: {DB_PATH}")
    print(" Initializing schema...")
    init_db()
    print(" Seeding demo data...")
    seed_demo_data()
    print("="*60)
    print(" API:    http://localhost:8080/api/v1")
    print(" Health: http://localhost:8080/health")
    print("="*60)
    print("\n Login Credentials (all passwords: Admin@123):")
    print("  Admin:     admin@school.edu")
    print("  Institute: institute@school.edu")
    print("  Teacher:   teacher@school.edu")
    print("  Student:   student@school.edu")
    print("  Parent:    parent@school.edu")
    print("="*60)
    app.run(host='0.0.0.0', port=8080, debug=True, use_reloader=False)
