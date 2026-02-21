#include "handlers/attendance_handler.h"
#include "json.hpp"

using json = nlohmann::json;

namespace sis {

AttendanceHandler::AttendanceHandler(Database& db, AuthMiddleware& middleware)
    : db_(db), middleware_(middleware) {}

void AttendanceHandler::list(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.authenticate(req, res)) return;

    int user_id = AuthMiddleware::get_user_id(req);
    Role role = AuthMiddleware::get_user_role(req);

    try {
        int student_id = 0;
        int course_id = 0;
        std::string date;

        if (req.has_param("student_id")) {
            student_id = std::stoi(req.get_param_value("student_id"));
        }
        if (req.has_param("course_id")) {
            course_id = std::stoi(req.get_param_value("course_id"));
        }
        if (req.has_param("date")) {
            date = req.get_param_value("date");
        }

        // RBAC: students only see their own attendance
        if (role == Role::STUDENT) {
            Student self = db_.get_student_by_user_id(user_id);
            if (self.id == 0) {
                res.status = 403;
                res.set_content(json{{"error", "Student record not found"}}.dump(), "application/json");
                return;
            }
            student_id = self.id;
        }

        std::vector<AttendanceRecord> records = db_.list_attendance(student_id, course_id, date);

        json arr = json::array();
        for (const auto& r : records) {
            arr.push_back(r.to_json());
        }

        res.set_content(json{{"attendance", arr}}.dump(), "application/json");
    } catch (const std::exception& e) {
        res.status = 500;
        res.set_content(json{{"error", "Failed to list attendance"}}.dump(), "application/json");
    }
}

void AttendanceHandler::create(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.authenticate(req, res)) return;
    if (!middleware_.require_role(req, res, {Role::TEACHER})) return;

    int user_id = AuthMiddleware::get_user_id(req);

    try {
        auto body = json::parse(req.body);

        AttendanceRecord record;
        record.student_id = body.value("student_id", 0);
        record.course_id = body.value("course_id", 0);
        record.recorded_by = user_id;
        record.date = body.value("date", "");
        record.status = body.value("status", "");
        record.method = body.value("method", "manual");
        record.notes = body.value("notes", "");

        if (record.student_id == 0 || record.course_id == 0 || record.date.empty() || record.status.empty()) {
            res.status = 400;
            res.set_content(json{{"error", "student_id, course_id, date, and status are required"}}.dump(), "application/json");
            return;
        }

        if (record.status != "present" && record.status != "absent" &&
            record.status != "late" && record.status != "excused") {
            res.status = 400;
            res.set_content(json{{"error", "status must be present, absent, late, or excused"}}.dump(), "application/json");
            return;
        }

        if (!db_.create_attendance(record)) {
            res.status = 500;
            res.set_content(json{{"error", "Failed to record attendance"}}.dump(), "application/json");
            return;
        }

        res.status = 201;
        res.set_content(json{{"attendance", record.to_json()}}.dump(), "application/json");
    } catch (const json::exception& e) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid JSON body"}}.dump(), "application/json");
    } catch (const std::exception& e) {
        res.status = 500;
        res.set_content(json{{"error", "Failed to record attendance"}}.dump(), "application/json");
    }
}

void AttendanceHandler::update(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.authenticate(req, res)) return;
    if (!middleware_.require_role(req, res, {Role::TEACHER})) return;

    try {
        int id = std::stoi(req.matches[1].str());

        auto body = json::parse(req.body);

        AttendanceRecord record;
        record.id = id;
        record.student_id = body.value("student_id", 0);
        record.course_id = body.value("course_id", 0);
        record.recorded_by = AuthMiddleware::get_user_id(req);
        record.date = body.value("date", "");
        record.status = body.value("status", "");
        record.method = body.value("method", "manual");
        record.notes = body.value("notes", "");

        if (record.status.empty()) {
            res.status = 400;
            res.set_content(json{{"error", "status is required"}}.dump(), "application/json");
            return;
        }

        if (record.status != "present" && record.status != "absent" &&
            record.status != "late" && record.status != "excused") {
            res.status = 400;
            res.set_content(json{{"error", "status must be present, absent, late, or excused"}}.dump(), "application/json");
            return;
        }

        if (!db_.update_attendance(record)) {
            res.status = 500;
            res.set_content(json{{"error", "Failed to update attendance"}}.dump(), "application/json");
            return;
        }

        res.set_content(json{{"attendance", record.to_json()}}.dump(), "application/json");
    } catch (const json::exception& e) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid JSON body"}}.dump(), "application/json");
    } catch (const std::invalid_argument&) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid attendance ID"}}.dump(), "application/json");
    } catch (const std::exception& e) {
        res.status = 500;
        res.set_content(json{{"error", "Failed to update attendance"}}.dump(), "application/json");
    }
}

} // namespace sis
