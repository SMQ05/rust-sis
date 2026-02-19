#!/usr/bin/env python3
"""
Mock SIS API Server for Frontend Testing
This provides a lightweight mock API for testing the frontend without the full backend.
"""

from flask import Flask, jsonify, request
from flask_cors import CORS
import uuid
import random
from datetime import datetime, timedelta

app = Flask(__name__)
CORS(app, origins=["http://localhost:5173", "http://localhost:5174"])

# Mock Data
MOCK_USERS = {
    "teacher@school.edu": {
        "id": "550e8400-e29b-41d4-a716-446655440001",
        "email": "teacher@school.edu",
        "first_name": "Jane",
        "last_name": "Smith",
        "role": "teacher",
        "name": "Jane Smith",
        "tenantId": "tenant-1",
        "avatar": "https://i.pravatar.cc/150?img=1",
        "token": "mock-jwt-token-teacher"
    },
    "admin@school.edu": {
        "id": "550e8400-e29b-41d4-a716-446655440002",
        "email": "admin@school.edu",
        "first_name": "John",
        "last_name": "Doe",
        "role": "admin",
        "name": "John Doe",
        "tenantId": "tenant-1",
        "avatar": "https://i.pravatar.cc/150?img=2",
        "token": "mock-jwt-token-admin"
    },
    "student@school.edu": {
        "id": "550e8400-e29b-41d4-a716-446655440003",
        "email": "student@school.edu",
        "first_name": "Alice",
        "last_name": "Johnson",
        "role": "student",
        "name": "Alice Johnson",
        "tenantId": "tenant-1",
        "avatar": "https://i.pravatar.cc/150?img=3",
        "token": "mock-jwt-token-student"
    },
    "parent@school.edu": {
        "id": "550e8400-e29b-41d4-a716-446655440004",
        "email": "parent@school.edu",
        "first_name": "Bob",
        "last_name": "Williams",
        "role": "parent",
        "name": "Bob Williams",
        "tenantId": "tenant-1",
        "avatar": "https://i.pravatar.cc/150?img=4",
        "token": "mock-jwt-token-parent"
    },
    "institute@school.edu": {
        "id": "550e8400-e29b-41d4-a716-446655440005",
        "email": "institute@school.edu",
        "first_name": "Sarah",
        "last_name": "Chen",
        "role": "institute_owner",
        "name": "Sarah Chen",
        "tenantId": "tenant-1",
        "avatar": "https://i.pravatar.cc/150?img=5",
        "token": "mock-jwt-token-institute"
    }
}

MOCK_STUDENTS = [
    {"id": str(uuid.uuid4()), "student_id": "STU001", "first_name": "Alice", "last_name": "Johnson", "grade": "10", "section": "A", "email": "alice@student.edu", "status": "active", "gpa": 3.8},
    {"id": str(uuid.uuid4()), "student_id": "STU002", "first_name": "Bob", "last_name": "Williams", "grade": "10", "section": "A", "email": "bob@student.edu", "status": "active", "gpa": 3.5},
    {"id": str(uuid.uuid4()), "student_id": "STU003", "first_name": "Charlie", "last_name": "Brown", "grade": "11", "section": "B", "email": "charlie@student.edu", "status": "active", "gpa": 3.2},
    {"id": str(uuid.uuid4()), "student_id": "STU004", "first_name": "Diana", "last_name": "Davis", "grade": "9", "section": "C", "email": "diana@student.edu", "status": "active", "gpa": 3.9},
    {"id": str(uuid.uuid4()), "student_id": "STU005", "first_name": "Eve", "last_name": "Miller", "grade": "12", "section": "A", "email": "eve@student.edu", "status": "active", "gpa": 4.0},
]

MOCK_COURSES = [
    {"id": "course-1", "code": "MATH101", "name": "Algebra I", "grade": "9", "teacher": "Jane Smith", "students": 28},
    {"id": "course-2", "code": "ENG102", "name": "English Literature", "grade": "10", "teacher": "Jane Smith", "students": 32},
    {"id": "course-3", "code": "SCI103", "name": "Biology", "grade": "9", "teacher": "Bob Johnson", "students": 25},
    {"id": "course-4", "code": "HIST104", "name": "World History", "grade": "11", "teacher": "Mary Wilson", "students": 30},
]

MOCK_ASSIGNMENTS = [
    {"id": "assgn-1", "title": "Algebra Quiz 1", "course": "MATH101", "due_date": "2024-02-25", "submitted": 25, "total": 28},
    {"id": "assgn-2", "title": "Essay: Shakespeare", "course": "ENG102", "due_date": "2024-02-28", "submitted": 20, "total": 32},
    {"id": "assgn-3", "title": "Lab Report", "course": "SCI103", "due_date": "2024-03-01", "submitted": 22, "total": 25},
]

MOCK_ATTENDANCE = {
    "present": 450,
    "absent": 25,
    "late": 15,
    "excused": 10
}

MOCK_NOTIFICATIONS = [
    {"id": "1", "type": "assignment", "title": "New Assignment Posted", "message": "Math Homework 3 has been posted", "read": False, "created_at": datetime.now().isoformat()},
    {"id": "2", "type": "grade", "title": "Grade Posted", "message": "Your Biology quiz has been graded", "read": True, "created_at": (datetime.now() - timedelta(hours=2)).isoformat()},
    {"id": "3", "type": "announcement", "title": "School Event", "message": "Parent-Teacher meeting next week", "read": False, "created_at": (datetime.now() - timedelta(days=1)).isoformat()},
]

# Auth Routes
@app.route('/api/v1/auth/login', methods=['POST'])
def login():
    data = request.get_json()
    email = data.get('email')
    password = data.get('password')
    
    # Accept any email that ends with @school.edu or any known user
    if email in MOCK_USERS:
        user = MOCK_USERS[email]
        return jsonify({
            "token": user["token"],
            "refresh_token": "mock-refresh-token",
            "expires_in": 3600,
            "user": {
                "id": user["id"],
                "email": user["email"],
                "role": user["role"],
                "name": user["name"],
                "tenantId": user["tenantId"]
            }
        })
    
    # Auto-create users for any @school.edu email with appropriate role
    if email.endswith('@school.edu'):
        role = 'teacher'  # default
        if 'admin' in email:
            role = 'admin'
        elif 'student' in email:
            role = 'student'
        elif 'parent' in email:
            role = 'parent'
        elif 'institute' in email:
            role = 'institute_owner'
        
        new_user = {
            "id": str(uuid.uuid4()),
            "email": email,
            "role": role,
            "name": email.split('@')[0].replace('.', ' ').title(),
            "tenantId": "tenant-1"
        }
        return jsonify({
            "token": f"mock-token-{role}",
            "refresh_token": "mock-refresh-token",
            "expires_in": 3600,
            "user": new_user
        })
    
    return jsonify({"error": "Invalid credentials"}), 401

@app.route('/api/v1/auth/refresh', methods=['POST'])
def refresh():
    return jsonify({
        "token": "mock-refreshed-token",
        "refresh_token": "mock-refresh-token",
        "expires_in": 3600
    })

# Health Check
@app.route('/health', methods=['GET'])
def health():
    return jsonify({
        "status": "ok",
        "version": "1.0.0-mock",
        "timestamp": datetime.now().isoformat()
    })

# Students Routes
@app.route('/api/v1/students', methods=['GET'])
def get_students():
    page = int(request.args.get('page', 1))
    limit = int(request.args.get('limit', 20))
    grade = request.args.get('grade')
    
    students = MOCK_STUDENTS
    if grade:
        students = [s for s in students if s['grade'] == grade]
    
    total = len(students)
    total_pages = max(1, (total + limit - 1) // limit)
    start = (page - 1) * limit
    end = start + limit
    paginated = students[start:end]
    
    return jsonify({
        "data": paginated,
        "pagination": {
            "page": page,
            "limit": limit,
            "total": total,
            "total_pages": total_pages,
            "has_next": page < total_pages,
            "has_prev": page > 1
        }
    })

@app.route('/api/v1/students/<id>', methods=['GET'])
def get_student(id):
    student = next((s for s in MOCK_STUDENTS if s['id'] == id), None)
    if student:
        return jsonify(student)
    return jsonify({"error": "Student not found"}), 404

# Courses Routes
@app.route('/api/v1/courses', methods=['GET'])
def get_courses():
    return jsonify({
        "data": MOCK_COURSES,
        "pagination": {"page": 1, "limit": 20, "total": len(MOCK_COURSES)}
    })

# Gradebook Routes
@app.route('/api/v1/gradebook', methods=['GET'])
def get_gradebook():
    return jsonify({
        "data": [
            {"student_id": s["id"], "student_name": f"{s['first_name']} {s['last_name']}", 
             "assignment": "Quiz 1", "score": random.randint(70, 100), "max_score": 100}
            for s in MOCK_STUDENTS[:5]
        ]
    })

# Attendance Routes
@app.route('/api/v1/attendance', methods=['GET'])
def get_attendance():
    return jsonify({
        "date": datetime.now().strftime("%Y-%m-%d"),
        "summary": MOCK_ATTENDANCE,
        "rate": 0.92
    })

@app.route('/api/v1/attendance', methods=['POST'])
def record_attendance():
    return jsonify({"message": "Attendance recorded", "records": 50})

# Assignments Routes
@app.route('/api/v1/courses/<course_id>/assignments', methods=['GET'])
def get_assignments(course_id):
    assignments = [a for a in MOCK_ASSIGNMENTS if a['course'] == course_id]
    return jsonify({"data": assignments})

@app.route('/api/v1/assignments', methods=['GET'])
def get_all_assignments():
    return jsonify({"data": MOCK_ASSIGNMENTS})

# Analytics Routes
@app.route('/api/v1/analytics/dashboard', methods=['GET'])
def get_dashboard_analytics():
    return jsonify({
        "total_students": 500,
        "total_teachers": 45,
        "attendance_today": {
            "present": 450,
            "absent": 25,
            "late": 15,
            "rate": 0.92
        },
        "pending_invoices": 12,
        "overdue_invoices": 3,
        "recent_activities": [
            {"action": "Grade posted", "user": "Jane Smith", "time": "10 min ago"},
            {"action": "Student enrolled", "user": "Admin", "time": "1 hour ago"},
        ]
    })

# Notifications Routes
@app.route('/api/v1/notifications', methods=['GET'])
def get_notifications():
    return jsonify({
        "notifications": MOCK_NOTIFICATIONS,
        "unread_count": sum(1 for n in MOCK_NOTIFICATIONS if not n["read"])
    })

@app.route('/api/v1/notifications/quota', methods=['GET'])
def get_notification_quota():
    return jsonify({
        "total_quota": 10000,
        "total_used": 2500,
        "total_remaining": 7500,
        "percentage_used": 25,
        "quota_warning": False
    })

# Users Routes
@app.route('/api/v1/users', methods=['GET'])
def get_users():
    return jsonify({
        "data": list(MOCK_USERS.values()),
        "pagination": {"page": 1, "limit": 20, "total": len(MOCK_USERS)}
    })

# School/Tenant Routes
@app.route('/api/v1/schools', methods=['GET'])
def get_schools():
    return jsonify({
        "data": [
            {"id": "school-1", "name": "Test School", "status": "active"}
        ]
    })

@app.route('/api/v1/subscription/features', methods=['GET'])
def get_features():
    return jsonify({
        "academic": True,
        "finance": True,
        "health": True,
        "library": True,
        "advanced_analytics": True,
        "integrations": True
    })

# WebSocket mock (just return OK for now)
@app.route('/ws', methods=['GET'])
def websocket():
    return jsonify({"message": "WebSocket endpoint - use actual server for real-time"})

if __name__ == '__main__':
    print("="*60)
    print(" SIS Mock API Server Starting...")
    print("="*60)
    print(" API Endpoint: http://localhost:8080")
    print(" Health Check: http://localhost:8080/health")
    print(" Login: POST http://localhost:8080/api/v1/auth/login")
    print("="*60)
    print("\nTest Credentials:")
    print("  Teacher: teacher@school.edu / any password")
    print("  Admin:   admin@school.edu / any password")
    print("="*60)
    app.run(host='0.0.0.0', port=8080, debug=True, use_reloader=False)
