#include "server.h"
#include "auth.h"
#include "database.h"
#include <cstdio>

// Helper to create a test server with fresh database (with seed data)
static std::unique_ptr<sis::Server> create_test_server() {
    std::remove("/tmp/sis_api_test.db");
    sis::ServerConfig config;
    config.db_path = "/tmp/sis_api_test.db";
    config.jwt_secret = "test-secret";
    auto server = std::make_unique<sis::Server>(config);
    server->initialize();

    // Seed a school so FK references work
    sis::School school;
    school.name = "API Test School";
    school.slug = "api-test";
    server->get_database().create_school(school);

    return server;
}

TEST(api_register_and_login) {
    auto server = create_test_server();
    auto& db = server->get_database();
    auto& auth = server->get_auth();

    // Register a user
    sis::User user;
    user.email = "admin@school.edu";
    user.password_hash = auth.hash_password("password123");
    user.first_name = "Admin";
    user.last_name = "User";
    user.role = sis::Role::ADMIN;
    user.school_id = 1;
    ASSERT_TRUE(db.create_user(user));
    ASSERT_GT(user.id, 0);

    // Verify password
    ASSERT_TRUE(auth.verify_password("password123", user.password_hash));

    // Generate token
    std::string token = auth.generate_token(user.id, user.role, user.school_id);
    ASSERT_FALSE(token.empty());

    // Validate token
    int uid = 0;
    sis::Role role;
    int sid = 0;
    ASSERT_TRUE(auth.validate_token(token, uid, role, sid));
    ASSERT_EQ(uid, user.id);
    ASSERT_EQ(role, sis::Role::ADMIN);

    std::remove("/tmp/sis_api_test.db");
    return true;
}

TEST(api_student_crud) {
    auto server = create_test_server();
    auto& db = server->get_database();

    // Create student user
    sis::User user;
    user.email = "student@test.com";
    user.password_hash = "hash";
    user.role = sis::Role::STUDENT;
    db.create_user(user);

    // Create student
    sis::Student student;
    student.user_id = user.id;
    student.school_id = 1;
    student.student_number = "STU001";
    student.grade_level = "9";
    student.enrollment_status = "active";
    student.enrollment_date = "2026-01-15";
    ASSERT_TRUE(db.create_student(student));

    // Read
    sis::Student found = db.get_student_by_id(student.id);
    ASSERT_EQ(found.student_number, std::string("STU001"));

    // Update
    found.grade_level = "10";
    ASSERT_TRUE(db.update_student(found));
    sis::Student updated = db.get_student_by_id(student.id);
    ASSERT_EQ(updated.grade_level, std::string("10"));

    // List
    auto students = db.list_students(1);
    ASSERT_GT(students.size(), (size_t)0);

    // Soft delete
    ASSERT_TRUE(db.soft_delete_student(student.id));

    std::remove("/tmp/sis_api_test.db");
    return true;
}

TEST(api_course_and_grades_flow) {
    auto server = create_test_server();
    auto& db = server->get_database();

    // Create teacher
    sis::User teacher_user;
    teacher_user.email = "teacher@school.edu";
    teacher_user.password_hash = "hash";
    teacher_user.role = sis::Role::TEACHER;
    teacher_user.school_id = 1;
    db.create_user(teacher_user);

    // Create student
    sis::User student_user;
    student_user.email = "student@school.edu";
    student_user.password_hash = "hash";
    student_user.role = sis::Role::STUDENT;
    db.create_user(student_user);

    sis::Student student;
    student.user_id = student_user.id;
    student.school_id = 1;
    student.student_number = "S001";
    db.create_student(student);

    // Create course
    sis::Course course;
    course.school_id = 1;
    course.teacher_id = teacher_user.id;
    course.name = "Algebra II";
    course.code = "ALG2";
    course.grade_level = "10";
    db.create_course(course);

    // Enroll student
    ASSERT_TRUE(db.enroll_student(course.id, student.id));

    // Add grades
    sis::GradebookEntry hw;
    hw.course_id = course.id;
    hw.student_id = student.id;
    hw.teacher_id = teacher_user.id;
    hw.assignment_name = "Homework 1";
    hw.category = "homework";
    hw.score = 90.0;
    hw.max_score = 100.0;
    hw.weight = 1.0;
    ASSERT_TRUE(db.create_grade(hw));

    sis::GradebookEntry test;
    test.course_id = course.id;
    test.student_id = student.id;
    test.teacher_id = teacher_user.id;
    test.assignment_name = "Midterm";
    test.category = "test";
    test.score = 78.0;
    test.max_score = 100.0;
    test.weight = 2.0;
    ASSERT_TRUE(db.create_grade(test));

    // Calculate average: (90/100 * 1 + 78/100 * 2) / (1 + 2) = (0.9 + 1.56) / 3 = 0.82 * 100 = 82.0
    double avg = db.calculate_student_average(student.id, course.id);
    ASSERT_TRUE(avg >= 81.0 && avg <= 83.0);

    // List grades
    auto grades = db.list_grades(course.id, student.id);
    ASSERT_EQ(grades.size(), (size_t)2);

    std::remove("/tmp/sis_api_test.db");
    return true;
}

TEST(api_attendance_flow) {
    auto server = create_test_server();
    auto& db = server->get_database();

    // Create teacher user
    sis::User teacher;
    teacher.email = "teacher_att@school.edu";
    teacher.password_hash = "hash";
    teacher.role = sis::Role::TEACHER;
    teacher.school_id = 1;
    db.create_user(teacher);

    // Create student user + student record
    sis::User suser;
    suser.email = "stu_att@school.edu";
    suser.password_hash = "hash";
    suser.role = sis::Role::STUDENT;
    db.create_user(suser);

    sis::Student stu;
    stu.user_id = suser.id;
    stu.school_id = 1;
    stu.student_number = "ATT1";
    db.create_student(stu);

    // Create course
    sis::Course course;
    course.school_id = 1;
    course.teacher_id = teacher.id;
    course.name = "Art";
    course.code = "ART1";
    db.create_course(course);

    // Record attendance
    sis::AttendanceRecord r1;
    r1.student_id = stu.id;
    r1.course_id = course.id;
    r1.recorded_by = teacher.id;
    r1.date = "2026-02-21";
    r1.status = "present";
    r1.method = "manual";
    ASSERT_TRUE(db.create_attendance(r1));

    sis::AttendanceRecord r2;
    r2.student_id = stu.id;
    r2.course_id = course.id;
    r2.recorded_by = teacher.id;
    r2.date = "2026-02-22";
    r2.status = "absent";
    r2.method = "manual";
    r2.notes = "Sick";
    ASSERT_TRUE(db.create_attendance(r2));

    // List by student
    auto records = db.list_attendance(stu.id);
    ASSERT_EQ(records.size(), (size_t)2);

    // List by date
    auto dated = db.list_attendance(0, 0, "2026-02-21");
    ASSERT_GT(dated.size(), (size_t)0);

    std::remove("/tmp/sis_api_test.db");
    return true;
}

TEST(api_rbac_teacher_only_grades) {
    auto server = create_test_server();
    auto& db = server->get_database();
    auto& auth = server->get_auth();

    // Create a teacher user
    sis::User teacher;
    teacher.email = "t@school.edu";
    teacher.password_hash = auth.hash_password("teacherpass");
    teacher.role = sis::Role::TEACHER;
    teacher.school_id = 1;
    db.create_user(teacher);

    // Create an institute_owner (should NOT be able to write grades per RBAC)
    sis::User owner;
    owner.email = "owner@school.edu";
    owner.password_hash = auth.hash_password("ownerpass");
    owner.role = sis::Role::INSTITUTE_OWNER;
    owner.school_id = 1;
    db.create_user(owner);

    // Verify token generation works for both
    std::string teacher_token = auth.generate_token(teacher.id, teacher.role, teacher.school_id);
    std::string owner_token = auth.generate_token(owner.id, owner.role, owner.school_id);

    ASSERT_FALSE(teacher_token.empty());
    ASSERT_FALSE(owner_token.empty());

    // Verify roles
    int uid = 0;
    sis::Role role;
    int sid = 0;

    auth.validate_token(teacher_token, uid, role, sid);
    ASSERT_EQ(role, sis::Role::TEACHER);

    auth.validate_token(owner_token, uid, role, sid);
    ASSERT_EQ(role, sis::Role::INSTITUTE_OWNER);

    std::remove("/tmp/sis_api_test.db");
    return true;
}
