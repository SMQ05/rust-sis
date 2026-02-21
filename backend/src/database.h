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

    // Invoice operations
    bool create_invoice(Invoice& invoice);
    Invoice get_invoice_by_id(int id);
    std::vector<Invoice> list_invoices(int school_id = 0, int student_id = 0);
    bool update_invoice(const Invoice& invoice);

    // Payment operations
    bool create_payment(Payment& payment);
    std::vector<Payment> list_payments(int invoice_id = 0, int student_id = 0);

    // Health record operations
    bool create_health_record(HealthRecord& record);
    HealthRecord get_health_record_by_id(int id);
    std::vector<HealthRecord> list_health_records(int student_id = 0);
    bool update_health_record(const HealthRecord& record);

    // Library operations
    bool create_book(LibraryBook& book);
    LibraryBook get_book_by_id(int id);
    std::vector<LibraryBook> list_books(int school_id = 0);
    bool update_book(const LibraryBook& book);
    bool create_checkout(LibraryCheckout& checkout);
    std::vector<LibraryCheckout> list_checkouts(int student_id = 0, int book_id = 0);
    bool return_book(int checkout_id);

    // Notification operations
    bool create_notification(Notification& notification);
    std::vector<Notification> list_notifications(int user_id = 0);
    bool mark_notification_read(int id);

    // Lead operations
    bool create_lead(Lead& lead);
    Lead get_lead_by_id(int id);
    std::vector<Lead> list_leads(int school_id = 0);
    bool update_lead(const Lead& lead);

    // Utility
    std::string current_timestamp();

private:
    sqlite3* db_ = nullptr;
    std::string db_path_;

    bool exec(const std::string& sql);
    sqlite3_stmt* prepare(const std::string& sql);
};

} // namespace sis
