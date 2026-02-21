#pragma once

#include <string>
#include <vector>
#include <memory>
#include <functional>
#include <sqlite3.h>
#include "models.h"

namespace sis {

class Database {
public:
    explicit Database(const std::string& db_path);
    ~Database();

    // Non-copyable
    Database(const Database&) = delete;
    Database& operator=(const Database&) = delete;

    // Initialize schema
    bool initialize();

    // User operations
    bool create_user(User& user);
    User get_user_by_id(int id);
    User get_user_by_email(const std::string& email);
    std::vector<User> list_users(int school_id = 0, int limit = 50, int offset = 0);
    bool update_user(const User& user);
    bool soft_delete_user(int id);

    // School operations
    bool create_school(School& school);
    School get_school_by_id(int id);
    std::vector<School> list_schools(int limit = 50, int offset = 0);
    bool update_school(const School& school);

    // Student operations
    bool create_student(Student& student);
    Student get_student_by_id(int id);
    Student get_student_by_user_id(int user_id);
    std::vector<Student> list_students(int school_id = 0, int limit = 50, int offset = 0);
    bool update_student(const Student& student);
    bool soft_delete_student(int id);

    // Course operations
    bool create_course(Course& course);
    Course get_course_by_id(int id);
    std::vector<Course> list_courses(int school_id = 0, int limit = 50, int offset = 0);
    bool update_course(const Course& course);
    bool enroll_student(int course_id, int student_id);
    bool unenroll_student(int course_id, int student_id);
    std::vector<Student> get_course_students(int course_id);

    // Gradebook operations
    bool create_grade(GradebookEntry& entry);
    GradebookEntry get_grade_by_id(int id);
    std::vector<GradebookEntry> list_grades(int course_id = 0, int student_id = 0);
    bool update_grade(const GradebookEntry& entry);
    bool delete_grade(int id);
    double calculate_student_average(int student_id, int course_id);

    // Attendance operations
    bool create_attendance(AttendanceRecord& record);
    std::vector<AttendanceRecord> list_attendance(int student_id = 0, int course_id = 0,
                                                   const std::string& date = "");
    bool update_attendance(const AttendanceRecord& record);

    // Utility
    std::string current_timestamp();

private:
    sqlite3* db_ = nullptr;
    std::string db_path_;

    bool exec(const std::string& sql);
    sqlite3_stmt* prepare(const std::string& sql);
};

} // namespace sis
