#include "handlers/health_handler.h"
#include "json.hpp"

using json = nlohmann::json;

namespace sis {

HealthHandler::HealthHandler(Database& db, AuthMiddleware& middleware)
    : db_(db), middleware_(middleware) {}

void HealthHandler::list(const httplib::Request& req, httplib::Response& res) {
    try {
        int student_id = 0;
        if (req.has_param("student_id")) student_id = std::stoi(req.get_param_value("student_id"));

        Role role = AuthMiddleware::get_user_role(req);
        if (role == Role::STUDENT) {
            Student self = db_.get_student_by_user_id(AuthMiddleware::get_user_id(req));
            if (self.id == 0) { res.status = 403; res.set_content(json{{"error","Student not found"}}.dump(),"application/json"); return; }
            student_id = self.id;
        }

        auto records = db_.list_health_records(student_id);
        json arr = json::array();
        for (const auto& r : records) arr.push_back(r.to_json());
        res.set_content(json{{"health_records", arr}}.dump(), "application/json");
    } catch (const std::exception&) {
        res.status = 500;
        res.set_content(json{{"error","Failed to list health records"}}.dump(),"application/json");
    }
}

void HealthHandler::get(const httplib::Request& req, httplib::Response& res) {
    try {
        int id = std::stoi(req.matches[1].str());
        HealthRecord r = db_.get_health_record_by_id(id);
        if (r.id == 0) {
            res.status = 404;
            res.set_content(json{{"error","Health record not found"}}.dump(),"application/json");
            return;
        }
        res.set_content(json{{"health_record", r.to_json()}}.dump(), "application/json");
    } catch (const std::invalid_argument&) {
        res.status = 400;
        res.set_content(json{{"error","Invalid ID"}}.dump(),"application/json");
    }
}

void HealthHandler::create(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.require_role(req, res, {Role::ADMIN, Role::TEACHER, Role::INSTITUTE_OWNER, Role::BUSINESS_OWNER})) return;

    try {
        auto body = json::parse(req.body);
        HealthRecord r;
        r.student_id = body.value("student_id", 0);
        r.record_type = body.value("record_type", "");
        r.title = body.value("title", "");
        r.description = body.value("description", "");
        r.severity = body.value("severity", "low");
        r.date = body.value("date", "");
        r.provider = body.value("provider", "");
        r.notes = body.value("notes", "");

        if (r.student_id == 0 || r.title.empty()) {
            res.status = 400;
            res.set_content(json{{"error","student_id and title are required"}}.dump(),"application/json");
            return;
        }

        if (!db_.create_health_record(r)) {
            res.status = 500;
            res.set_content(json{{"error","Failed to create health record"}}.dump(),"application/json");
            return;
        }
        res.status = 201;
        res.set_content(json{{"health_record", r.to_json()}}.dump(), "application/json");
    } catch (const json::exception&) {
        res.status = 400;
        res.set_content(json{{"error","Invalid JSON body"}}.dump(),"application/json");
    }
}

void HealthHandler::update(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.require_role(req, res, {Role::ADMIN, Role::TEACHER, Role::INSTITUTE_OWNER, Role::BUSINESS_OWNER})) return;

    try {
        int id = std::stoi(req.matches[1].str());
        auto body = json::parse(req.body);
        HealthRecord r = db_.get_health_record_by_id(id);
        if (r.id == 0) {
            res.status = 404;
            res.set_content(json{{"error","Health record not found"}}.dump(),"application/json");
            return;
        }
        if (body.contains("record_type")) r.record_type = body["record_type"];
        if (body.contains("title")) r.title = body["title"];
        if (body.contains("description")) r.description = body["description"];
        if (body.contains("severity")) r.severity = body["severity"];
        if (body.contains("date")) r.date = body["date"];
        if (body.contains("provider")) r.provider = body["provider"];
        if (body.contains("notes")) r.notes = body["notes"];

        if (!db_.update_health_record(r)) {
            res.status = 500;
            res.set_content(json{{"error","Failed to update health record"}}.dump(),"application/json");
            return;
        }
        res.set_content(json{{"health_record", r.to_json()}}.dump(), "application/json");
    } catch (const json::exception&) {
        res.status = 400;
        res.set_content(json{{"error","Invalid JSON body"}}.dump(),"application/json");
    } catch (const std::invalid_argument&) {
        res.status = 400;
        res.set_content(json{{"error","Invalid ID"}}.dump(),"application/json");
    }
}

} // namespace sis
