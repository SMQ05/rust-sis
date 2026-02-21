#pragma once

#include <string>
#include <vector>
#include <ctime>
#include "json.hpp"

using json = nlohmann::json;

namespace sis {

// Role enumeration
enum class Role {
    BUSINESS_OWNER,
    CAMPUS_HEAD,
    INSTITUTE_OWNER,
    ADMIN,
    TEACHER,
    PARENT,
    STUDENT
};

inline std::string role_to_string(Role role) {
    switch (role) {
        case Role::BUSINESS_OWNER: return "business_owner";
        case Role::CAMPUS_HEAD: return "campus_head";
        case Role::INSTITUTE_OWNER: return "institute_owner";
        case Role::ADMIN: return "admin";
        case Role::TEACHER: return "teacher";
        case Role::PARENT: return "parent";
        case Role::STUDENT: return "student";
        default: return "unknown";
    }
}

inline Role string_to_role(const std::string& s) {
    if (s == "business_owner") return Role::BUSINESS_OWNER;
    if (s == "campus_head") return Role::CAMPUS_HEAD;
    if (s == "institute_owner") return Role::INSTITUTE_OWNER;
    if (s == "admin") return Role::ADMIN;
    if (s == "teacher") return Role::TEACHER;
    if (s == "parent") return Role::PARENT;
    if (s == "student") return Role::STUDENT;
    return Role::STUDENT;
}

// User model
struct User {
    int id = 0;
    std::string email;
    std::string password_hash;
    std::string first_name;
    std::string last_name;
    Role role = Role::STUDENT;
    int school_id = 0;
    bool is_active = true;
    std::string created_at;
    std::string updated_at;
    std::string deleted_at;

    json to_json() const {
        return json{
            {"id", id},
            {"email", email},
            {"first_name", first_name},
            {"last_name", last_name},
            {"role", role_to_string(role)},
            {"school_id", school_id},
            {"is_active", is_active},
            {"created_at", created_at},
            {"updated_at", updated_at}
        };
    }
};

// School model
struct School {
    int id = 0;
    std::string name;
    std::string slug;
    std::string address;
    std::string phone;
    std::string email;
    std::string subscription_tier; // free, starter, professional, enterprise
    bool is_active = true;
    std::string created_at;
    std::string updated_at;

    json to_json() const {
        return json{
            {"id", id},
            {"name", name},
            {"slug", slug},
            {"address", address},
            {"phone", phone},
            {"email", email},
            {"subscription_tier", subscription_tier},
            {"is_active", is_active},
            {"created_at", created_at},
            {"updated_at", updated_at}
        };
    }
};

// Student model
struct Student {
    int id = 0;
    int user_id = 0;
    int school_id = 0;
    std::string student_number;
    std::string grade_level;
    std::string enrollment_status; // active, inactive, graduated, transferred
    std::string enrollment_date;
    std::string date_of_birth;
    std::string gender;
    std::string address;
    std::string emergency_contact;
    std::string emergency_phone;
    std::string medical_notes;
    std::string created_at;
    std::string updated_at;
    std::string deleted_at;

    json to_json() const {
        return json{
            {"id", id},
            {"user_id", user_id},
            {"school_id", school_id},
            {"student_number", student_number},
            {"grade_level", grade_level},
            {"enrollment_status", enrollment_status},
            {"enrollment_date", enrollment_date},
            {"date_of_birth", date_of_birth},
            {"gender", gender},
            {"address", address},
            {"emergency_contact", emergency_contact},
            {"emergency_phone", emergency_phone},
            {"medical_notes", medical_notes},
            {"created_at", created_at},
            {"updated_at", updated_at}
        };
    }
};

// Course model
struct Course {
    int id = 0;
    int school_id = 0;
    int teacher_id = 0;
    std::string name;
    std::string code;
    std::string description;
    std::string grade_level;
    std::string term;
    int max_students = 30;
    bool is_active = true;
    std::string created_at;
    std::string updated_at;

    json to_json() const {
        return json{
            {"id", id},
            {"school_id", school_id},
            {"teacher_id", teacher_id},
            {"name", name},
            {"code", code},
            {"description", description},
            {"grade_level", grade_level},
            {"term", term},
            {"max_students", max_students},
            {"is_active", is_active},
            {"created_at", created_at},
            {"updated_at", updated_at}
        };
    }
};

// Course enrollment
struct CourseEnrollment {
    int id = 0;
    int course_id = 0;
    int student_id = 0;
    std::string enrolled_at;

    json to_json() const {
        return json{
            {"id", id},
            {"course_id", course_id},
            {"student_id", student_id},
            {"enrolled_at", enrolled_at}
        };
    }
};

// Grade/Gradebook entry
struct GradebookEntry {
    int id = 0;
    int course_id = 0;
    int student_id = 0;
    int teacher_id = 0;
    std::string assignment_name;
    std::string category; // homework, quiz, test, project, final
    double score = 0.0;
    double max_score = 100.0;
    double weight = 1.0;
    std::string comments;
    std::string graded_at;
    std::string created_at;
    std::string updated_at;

    json to_json() const {
        return json{
            {"id", id},
            {"course_id", course_id},
            {"student_id", student_id},
            {"teacher_id", teacher_id},
            {"assignment_name", assignment_name},
            {"category", category},
            {"score", score},
            {"max_score", max_score},
            {"weight", weight},
            {"comments", comments},
            {"graded_at", graded_at},
            {"created_at", created_at},
            {"updated_at", updated_at}
        };
    }
};

// Attendance record
struct AttendanceRecord {
    int id = 0;
    int student_id = 0;
    int course_id = 0;
    int recorded_by = 0; // teacher user_id
    std::string date;
    std::string status; // present, absent, late, excused
    std::string method; // manual, nfc, qr, biometric
    std::string notes;
    std::string created_at;
    std::string updated_at;

    json to_json() const {
        return json{
            {"id", id},
            {"student_id", student_id},
            {"course_id", course_id},
            {"recorded_by", recorded_by},
            {"date", date},
            {"status", status},
            {"method", method},
            {"notes", notes},
            {"created_at", created_at},
            {"updated_at", updated_at}
        };
    }
};

// Invoice model
struct Invoice {
    int id = 0;
    int school_id = 0;
    int student_id = 0;
    std::string invoice_number;
    std::string description;
    double amount = 0.0;
    double paid_amount = 0.0;
    std::string status; // draft, sent, paid, overdue, cancelled
    std::string due_date;
    std::string paid_date;
    std::string created_at;
    std::string updated_at;

    json to_json() const {
        return json{
            {"id", id},
            {"school_id", school_id},
            {"student_id", student_id},
            {"invoice_number", invoice_number},
            {"description", description},
            {"amount", amount},
            {"paid_amount", paid_amount},
            {"status", status},
            {"due_date", due_date},
            {"paid_date", paid_date},
            {"created_at", created_at},
            {"updated_at", updated_at}
        };
    }
};

// Payment model
struct Payment {
    int id = 0;
    int invoice_id = 0;
    int student_id = 0;
    double amount = 0.0;
    std::string method; // cash, card, bank_transfer, online
    std::string reference;
    std::string status; // pending, completed, failed, refunded
    std::string created_at;

    json to_json() const {
        return json{
            {"id", id},
            {"invoice_id", invoice_id},
            {"student_id", student_id},
            {"amount", amount},
            {"method", method},
            {"reference", reference},
            {"status", status},
            {"created_at", created_at}
        };
    }
};

// Health record model
struct HealthRecord {
    int id = 0;
    int student_id = 0;
    std::string record_type; // vaccination, allergy, condition, visit, medication
    std::string title;
    std::string description;
    std::string severity; // low, medium, high, critical
    std::string date;
    std::string provider;
    std::string notes;
    std::string created_at;
    std::string updated_at;

    json to_json() const {
        return json{
            {"id", id},
            {"student_id", student_id},
            {"record_type", record_type},
            {"title", title},
            {"description", description},
            {"severity", severity},
            {"date", date},
            {"provider", provider},
            {"notes", notes},
            {"created_at", created_at},
            {"updated_at", updated_at}
        };
    }
};

// Library book model
struct LibraryBook {
    int id = 0;
    int school_id = 0;
    std::string isbn;
    std::string title;
    std::string author;
    std::string category;
    int total_copies = 1;
    int available_copies = 1;
    std::string location;
    std::string created_at;
    std::string updated_at;

    json to_json() const {
        return json{
            {"id", id},
            {"school_id", school_id},
            {"isbn", isbn},
            {"title", title},
            {"author", author},
            {"category", category},
            {"total_copies", total_copies},
            {"available_copies", available_copies},
            {"location", location},
            {"created_at", created_at},
            {"updated_at", updated_at}
        };
    }
};

// Library checkout model
struct LibraryCheckout {
    int id = 0;
    int book_id = 0;
    int student_id = 0;
    std::string checkout_date;
    std::string due_date;
    std::string return_date;
    std::string status; // checked_out, returned, overdue
    std::string created_at;

    json to_json() const {
        return json{
            {"id", id},
            {"book_id", book_id},
            {"student_id", student_id},
            {"checkout_date", checkout_date},
            {"due_date", due_date},
            {"return_date", return_date},
            {"status", status},
            {"created_at", created_at}
        };
    }
};

// Notification model
struct Notification {
    int id = 0;
    int user_id = 0;
    std::string title;
    std::string message;
    std::string channel; // email, sms, push, in_app
    std::string status; // pending, sent, failed, read
    std::string created_at;
    std::string read_at;

    json to_json() const {
        return json{
            {"id", id},
            {"user_id", user_id},
            {"title", title},
            {"message", message},
            {"channel", channel},
            {"status", status},
            {"created_at", created_at},
            {"read_at", read_at}
        };
    }
};

// Lead model (admissions)
struct Lead {
    int id = 0;
    int school_id = 0;
    std::string first_name;
    std::string last_name;
    std::string email;
    std::string phone;
    std::string source; // website, referral, event, advertisement, walk_in
    std::string status; // new, contacted, qualified, applied, enrolled, lost
    std::string grade_applying;
    std::string notes;
    int assigned_to = 0;
    std::string created_at;
    std::string updated_at;

    json to_json() const {
        return json{
            {"id", id},
            {"school_id", school_id},
            {"first_name", first_name},
            {"last_name", last_name},
            {"email", email},
            {"phone", phone},
            {"source", source},
            {"status", status},
            {"grade_applying", grade_applying},
            {"notes", notes},
            {"assigned_to", assigned_to},
            {"created_at", created_at},
            {"updated_at", updated_at}
        };
    }
};

} // namespace sis
