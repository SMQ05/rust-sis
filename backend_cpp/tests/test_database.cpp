#include "database.h"
#include <cstdio>

// Helper to get a fresh database
static std::unique_ptr<sis::Database> get_test_db() {
    std::remove("/tmp/sis_test.db");
    auto db = std::make_unique<sis::Database>("/tmp/sis_test.db");
    db->initialize();
    return db;
}

TEST(database_initialize) {
    auto db = get_test_db();
    ASSERT_TRUE(true); // If we got here, initialization succeeded
    return true;
}

TEST(database_create_user) {
    auto db = get_test_db();
    sis::User user;
    user.email = "test@school.edu";
    user.password_hash = "hashed_pw";
    user.first_name = "John";
    user.last_name = "Doe";
    user.role = sis::Role::TEACHER;
    user.school_id = 1;

    ASSERT_TRUE(db->create_user(user));
    ASSERT_GT(user.id, 0);
    return true;
}

TEST(database_get_user_by_email) {
    auto db = get_test_db();
    sis::User user;
    user.email = "jane@school.edu";
    user.password_hash = "hashed_pw";
    user.first_name = "Jane";
    user.last_name = "Smith";
    user.role = sis::Role::ADMIN;
    db->create_user(user);

    sis::User found = db->get_user_by_email("jane@school.edu");
    ASSERT_EQ(found.email, std::string("jane@school.edu"));
    ASSERT_EQ(found.first_name, std::string("Jane"));
    ASSERT_EQ(found.role, sis::Role::ADMIN);
    return true;
}

TEST(database_get_user_not_found) {
    auto db = get_test_db();
    sis::User found = db->get_user_by_email("nonexistent@school.edu");
    ASSERT_EQ(found.id, 0);
    return true;
}

TEST(database_create_school) {
    auto db = get_test_db();
    sis::School school;
    school.name = "Test Academy";
    school.slug = "test-academy";
    school.address = "123 Main St";
    school.subscription_tier = "professional";

    ASSERT_TRUE(db->create_school(school));
    ASSERT_GT(school.id, 0);

    sis::School found = db->get_school_by_id(school.id);
    ASSERT_EQ(found.name, std::string("Test Academy"));
    return true;
}

TEST(database_create_student) {
    auto db = get_test_db();

    // Create a user first
    sis::User user;
    user.email = "student@school.edu";
    user.password_hash = "hash";
    user.role = sis::Role::STUDENT;
    db->create_user(user);

    sis::Student student;
    student.user_id = user.id;
    student.school_id = 1;
    student.student_number = "STU001";
    student.grade_level = "10";
    student.enrollment_status = "active";

    ASSERT_TRUE(db->create_student(student));
    ASSERT_GT(student.id, 0);

    sis::Student found = db->get_student_by_id(student.id);
    ASSERT_EQ(found.student_number, std::string("STU001"));
    return true;
}

TEST(database_create_course) {
    auto db = get_test_db();
    sis::Course course;
    course.school_id = 1;
    course.teacher_id = 1;
    course.name = "Mathematics 101";
    course.code = "MATH101";
    course.description = "Intro to math";
    course.grade_level = "10";
    course.term = "Fall 2026";

    ASSERT_TRUE(db->create_course(course));
    ASSERT_GT(course.id, 0);

    sis::Course found = db->get_course_by_id(course.id);
    ASSERT_EQ(found.name, std::string("Mathematics 101"));
    return true;
}

TEST(database_course_enrollment) {
    auto db = get_test_db();

    // Create student user
    sis::User user;
    user.email = "s1@test.com";
    user.password_hash = "h";
    user.role = sis::Role::STUDENT;
    db->create_user(user);

    sis::Student student;
    student.user_id = user.id;
    student.school_id = 1;
    student.student_number = "S1";
    db->create_student(student);

    sis::Course course;
    course.school_id = 1;
    course.name = "English";
    course.code = "ENG101";
    db->create_course(course);

    ASSERT_TRUE(db->enroll_student(course.id, student.id));

    auto students = db->get_course_students(course.id);
    ASSERT_EQ(students.size(), (size_t)1);

    ASSERT_TRUE(db->unenroll_student(course.id, student.id));
    students = db->get_course_students(course.id);
    ASSERT_EQ(students.size(), (size_t)0);
    return true;
}

TEST(database_gradebook) {
    auto db = get_test_db();

    sis::GradebookEntry entry;
    entry.course_id = 1;
    entry.student_id = 1;
    entry.teacher_id = 1;
    entry.assignment_name = "Midterm Exam";
    entry.category = "test";
    entry.score = 85.0;
    entry.max_score = 100.0;
    entry.weight = 2.0;

    ASSERT_TRUE(db->create_grade(entry));
    ASSERT_GT(entry.id, 0);

    sis::GradebookEntry found = db->get_grade_by_id(entry.id);
    ASSERT_EQ(found.assignment_name, std::string("Midterm Exam"));
    ASSERT_EQ(found.score, 85.0);
    return true;
}

TEST(database_attendance) {
    auto db = get_test_db();

    sis::AttendanceRecord record;
    record.student_id = 1;
    record.course_id = 1;
    record.recorded_by = 1;
    record.date = "2026-02-21";
    record.status = "present";
    record.method = "manual";

    ASSERT_TRUE(db->create_attendance(record));
    ASSERT_GT(record.id, 0);

    auto records = db->list_attendance(1, 0, "");
    ASSERT_GT(records.size(), (size_t)0);
    ASSERT_EQ(records[0].status, std::string("present"));
    return true;
}

TEST(database_soft_delete_user) {
    auto db = get_test_db();
    sis::User user;
    user.email = "delete@test.com";
    user.password_hash = "hash";
    user.role = sis::Role::STUDENT;
    db->create_user(user);

    ASSERT_TRUE(db->soft_delete_user(user.id));

    // User should still exist but be inactive
    sis::User found = db->get_user_by_id(user.id);
    ASSERT_FALSE(found.deleted_at.empty());
    return true;
}

TEST(database_calculate_average) {
    auto db = get_test_db();

    // Create two grades for the same student/course
    sis::GradebookEntry e1;
    e1.course_id = 1;
    e1.student_id = 1;
    e1.teacher_id = 1;
    e1.assignment_name = "Quiz 1";
    e1.category = "quiz";
    e1.score = 80.0;
    e1.max_score = 100.0;
    e1.weight = 1.0;
    db->create_grade(e1);

    sis::GradebookEntry e2;
    e2.course_id = 1;
    e2.student_id = 1;
    e2.teacher_id = 1;
    e2.assignment_name = "Quiz 2";
    e2.category = "quiz";
    e2.score = 90.0;
    e2.max_score = 100.0;
    e2.weight = 1.0;
    db->create_grade(e2);

    double avg = db->calculate_student_average(1, 1);
    // (80/100 * 1 + 90/100 * 1) / (1 + 1) = 0.85 * 100 = 85.0
    ASSERT_TRUE(avg >= 84.0 && avg <= 86.0);
    return true;
}
