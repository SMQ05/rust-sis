#include "models.h"

TEST(model_role_conversion) {
    ASSERT_EQ(sis::role_to_string(sis::Role::BUSINESS_OWNER), std::string("business_owner"));
    ASSERT_EQ(sis::role_to_string(sis::Role::TEACHER), std::string("teacher"));
    ASSERT_EQ(sis::role_to_string(sis::Role::STUDENT), std::string("student"));

    ASSERT_EQ(sis::string_to_role("admin"), sis::Role::ADMIN);
    ASSERT_EQ(sis::string_to_role("parent"), sis::Role::PARENT);
    ASSERT_EQ(sis::string_to_role("unknown"), sis::Role::STUDENT); // default
    ASSERT_EQ(sis::string_to_role(""), sis::Role::STUDENT); // empty string defaults
    return true;
}

TEST(model_user_to_json) {
    sis::User user;
    user.id = 1;
    user.email = "test@test.com";
    user.first_name = "Test";
    user.last_name = "User";
    user.role = sis::Role::ADMIN;
    user.school_id = 5;
    user.is_active = true;

    json j = user.to_json();
    ASSERT_EQ(j["id"], 1);
    ASSERT_EQ(j["email"], "test@test.com");
    ASSERT_EQ(j["role"], "admin");
    ASSERT_EQ(j["school_id"], 5);
    return true;
}

TEST(model_student_to_json) {
    sis::Student student;
    student.id = 10;
    student.user_id = 5;
    student.student_number = "STU100";
    student.grade_level = "11";
    student.enrollment_status = "active";

    json j = student.to_json();
    ASSERT_EQ(j["id"], 10);
    ASSERT_EQ(j["student_number"], "STU100");
    ASSERT_EQ(j["enrollment_status"], "active");
    return true;
}

TEST(model_course_to_json) {
    sis::Course course;
    course.id = 3;
    course.name = "Physics";
    course.code = "PHY201";
    course.teacher_id = 7;
    course.max_students = 25;

    json j = course.to_json();
    ASSERT_EQ(j["id"], 3);
    ASSERT_EQ(j["name"], "Physics");
    ASSERT_EQ(j["code"], "PHY201");
    ASSERT_EQ(j["max_students"], 25);
    return true;
}

TEST(model_grade_to_json) {
    sis::GradebookEntry entry;
    entry.id = 1;
    entry.score = 92.5;
    entry.max_score = 100.0;
    entry.weight = 1.5;
    entry.assignment_name = "Final Exam";
    entry.category = "test";

    json j = entry.to_json();
    ASSERT_EQ(j["score"], 92.5);
    ASSERT_EQ(j["max_score"], 100.0);
    ASSERT_EQ(j["assignment_name"], "Final Exam");
    return true;
}

TEST(model_attendance_to_json) {
    sis::AttendanceRecord record;
    record.id = 1;
    record.student_id = 5;
    record.status = "present";
    record.method = "nfc";
    record.date = "2026-02-21";

    json j = record.to_json();
    ASSERT_EQ(j["status"], "present");
    ASSERT_EQ(j["method"], "nfc");
    ASSERT_EQ(j["date"], "2026-02-21");
    return true;
}
