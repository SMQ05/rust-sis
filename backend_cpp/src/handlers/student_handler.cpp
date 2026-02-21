#include "handlers/student_handler.h"
#include "json.hpp"

using json = nlohmann::json;

namespace sis {

StudentHandler::StudentHandler(Database& db, AuthMiddleware& middleware)
    : db_(db), middleware_(middleware) {}

void StudentHandler::list(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.authenticate(req, res)) return;

    int user_id = AuthMiddleware::get_user_id(req);
    Role role = AuthMiddleware::get_user_role(req);
    int school_id = AuthMiddleware::get_school_id(req);

    try {
        std::vector<Student> students;

        if (role == Role::STUDENT) {
            Student s = db_.get_student_by_user_id(user_id);
            if (s.id != 0) students.push_back(s);
        } else if (role == Role::PARENT) {
            // Parents see students in their school (parent-child linking not yet implemented)
            students = db_.list_students(school_id);
        } else if (role == Role::TEACHER) {
            students = db_.list_students(school_id);
        } else {
            // Admin, institute_owner, business_owner, campus_head
            students = db_.list_students(school_id);
        }

        json arr = json::array();
        for (const auto& s : students) {
            arr.push_back(s.to_json());
        }

        res.set_content(json{{"students", arr}}.dump(), "application/json");
    } catch (const std::exception& e) {
        res.status = 500;
        res.set_content(json{{"error", "Failed to list students"}}.dump(), "application/json");
    }
}

void StudentHandler::get(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.authenticate(req, res)) return;

    int user_id = AuthMiddleware::get_user_id(req);
    Role role = AuthMiddleware::get_user_role(req);
    int school_id = AuthMiddleware::get_school_id(req);

    try {
        int id = std::stoi(req.matches[1].str());
        Student student = db_.get_student_by_id(id);

        if (student.id == 0) {
            res.status = 404;
            res.set_content(json{{"error", "Student not found"}}.dump(), "application/json");
            return;
        }

        // RBAC: students can only see themselves
        if (role == Role::STUDENT) {
            Student self = db_.get_student_by_user_id(user_id);
            if (self.id != student.id) {
                res.status = 403;
                res.set_content(json{{"error", "Access denied"}}.dump(), "application/json");
                return;
            }
        } else if (role == Role::TEACHER || role == Role::PARENT) {
            if (student.school_id != school_id) {
                res.status = 403;
                res.set_content(json{{"error", "Access denied"}}.dump(), "application/json");
                return;
            }
        } else {
            // Admin+ must be in same school
            if (student.school_id != school_id) {
                res.status = 403;
                res.set_content(json{{"error", "Access denied"}}.dump(), "application/json");
                return;
            }
        }

        res.set_content(json{{"student", student.to_json()}}.dump(), "application/json");
    } catch (const std::invalid_argument&) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid student ID"}}.dump(), "application/json");
    } catch (const std::exception& e) {
        res.status = 500;
        res.set_content(json{{"error", "Failed to get student"}}.dump(), "application/json");
    }
}

void StudentHandler::create(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.authenticate(req, res)) return;
    if (!middleware_.require_role(req, res, {Role::ADMIN, Role::INSTITUTE_OWNER, Role::BUSINESS_OWNER})) return;

    try {
        auto body = json::parse(req.body);

        Student student;
        student.user_id = body.value("user_id", 0);
        student.school_id = body.value("school_id", 0);
        student.student_number = body.value("student_number", "");
        student.grade_level = body.value("grade_level", "");
        student.enrollment_status = body.value("enrollment_status", "active");
        student.enrollment_date = body.value("enrollment_date", "");
        student.date_of_birth = body.value("date_of_birth", "");
        student.gender = body.value("gender", "");
        student.address = body.value("address", "");
        student.emergency_contact = body.value("emergency_contact", "");
        student.emergency_phone = body.value("emergency_phone", "");
        student.medical_notes = body.value("medical_notes", "");

        if (student.user_id == 0 || student.school_id == 0) {
            res.status = 400;
            res.set_content(json{{"error", "user_id and school_id are required"}}.dump(), "application/json");
            return;
        }

        if (!db_.create_student(student)) {
            res.status = 500;
            res.set_content(json{{"error", "Failed to create student"}}.dump(), "application/json");
            return;
        }

        res.status = 201;
        res.set_content(json{{"student", student.to_json()}}.dump(), "application/json");
    } catch (const json::exception& e) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid JSON body"}}.dump(), "application/json");
    } catch (const std::exception& e) {
        res.status = 500;
        res.set_content(json{{"error", "Failed to create student"}}.dump(), "application/json");
    }
}

void StudentHandler::update(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.authenticate(req, res)) return;
    if (!middleware_.require_role(req, res, {Role::ADMIN, Role::INSTITUTE_OWNER, Role::BUSINESS_OWNER})) return;

    try {
        int id = std::stoi(req.matches[1].str());
        Student student = db_.get_student_by_id(id);

        if (student.id == 0) {
            res.status = 404;
            res.set_content(json{{"error", "Student not found"}}.dump(), "application/json");
            return;
        }

        auto body = json::parse(req.body);

        if (body.contains("student_number")) student.student_number = body["student_number"].get<std::string>();
        if (body.contains("grade_level")) student.grade_level = body["grade_level"].get<std::string>();
        if (body.contains("enrollment_status")) student.enrollment_status = body["enrollment_status"].get<std::string>();
        if (body.contains("enrollment_date")) student.enrollment_date = body["enrollment_date"].get<std::string>();
        if (body.contains("date_of_birth")) student.date_of_birth = body["date_of_birth"].get<std::string>();
        if (body.contains("gender")) student.gender = body["gender"].get<std::string>();
        if (body.contains("address")) student.address = body["address"].get<std::string>();
        if (body.contains("emergency_contact")) student.emergency_contact = body["emergency_contact"].get<std::string>();
        if (body.contains("emergency_phone")) student.emergency_phone = body["emergency_phone"].get<std::string>();
        if (body.contains("medical_notes")) student.medical_notes = body["medical_notes"].get<std::string>();

        if (!db_.update_student(student)) {
            res.status = 500;
            res.set_content(json{{"error", "Failed to update student"}}.dump(), "application/json");
            return;
        }

        res.set_content(json{{"student", student.to_json()}}.dump(), "application/json");
    } catch (const json::exception& e) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid JSON body"}}.dump(), "application/json");
    } catch (const std::invalid_argument&) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid student ID"}}.dump(), "application/json");
    } catch (const std::exception& e) {
        res.status = 500;
        res.set_content(json{{"error", "Failed to update student"}}.dump(), "application/json");
    }
}

void StudentHandler::remove(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.authenticate(req, res)) return;
    if (!middleware_.require_role(req, res, {Role::ADMIN, Role::INSTITUTE_OWNER, Role::BUSINESS_OWNER})) return;

    try {
        int id = std::stoi(req.matches[1].str());
        Student student = db_.get_student_by_id(id);

        if (student.id == 0) {
            res.status = 404;
            res.set_content(json{{"error", "Student not found"}}.dump(), "application/json");
            return;
        }

        if (!db_.soft_delete_student(id)) {
            res.status = 500;
            res.set_content(json{{"error", "Failed to delete student"}}.dump(), "application/json");
            return;
        }

        res.set_content(json{{"message", "Student deleted"}}.dump(), "application/json");
    } catch (const std::invalid_argument&) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid student ID"}}.dump(), "application/json");
    } catch (const std::exception& e) {
        res.status = 500;
        res.set_content(json{{"error", "Failed to delete student"}}.dump(), "application/json");
    }
}

} // namespace sis
