#include "handlers/lead_handler.h"
#include "json.hpp"

using json = nlohmann::json;

namespace sis {

LeadHandler::LeadHandler(Database& db, AuthMiddleware& middleware)
    : db_(db), middleware_(middleware) {}

void LeadHandler::list(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.require_role(req, res, {Role::ADMIN, Role::INSTITUTE_OWNER, Role::BUSINESS_OWNER})) return;

    try {
        int school_id = AuthMiddleware::get_school_id(req);
        auto leads = db_.list_leads(school_id);
        json arr = json::array();
        for (const auto& l : leads) arr.push_back(l.to_json());
        res.set_content(json{{"leads", arr}}.dump(), "application/json");
    } catch (const std::exception&) {
        res.status = 500;
        res.set_content(json{{"error","Failed to list leads"}}.dump(),"application/json");
    }
}

void LeadHandler::get(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.require_role(req, res, {Role::ADMIN, Role::INSTITUTE_OWNER, Role::BUSINESS_OWNER})) return;

    try {
        int id = std::stoi(req.matches[1].str());
        Lead l = db_.get_lead_by_id(id);
        if (l.id == 0) {
            res.status = 404;
            res.set_content(json{{"error","Lead not found"}}.dump(),"application/json");
            return;
        }
        res.set_content(json{{"lead", l.to_json()}}.dump(), "application/json");
    } catch (const std::invalid_argument&) {
        res.status = 400;
        res.set_content(json{{"error","Invalid lead ID"}}.dump(),"application/json");
    }
}

void LeadHandler::create(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.require_role(req, res, {Role::ADMIN, Role::INSTITUTE_OWNER, Role::BUSINESS_OWNER})) return;

    try {
        auto body = json::parse(req.body);
        Lead l;
        l.school_id = body.value("school_id", AuthMiddleware::get_school_id(req));
        l.first_name = body.value("first_name", "");
        l.last_name = body.value("last_name", "");
        l.email = body.value("email", "");
        l.phone = body.value("phone", "");
        l.source = body.value("source", "website");
        l.status = body.value("status", "new");
        l.grade_applying = body.value("grade_applying", "");
        l.notes = body.value("notes", "");
        l.assigned_to = body.value("assigned_to", 0);

        if (l.first_name.empty() || l.last_name.empty()) {
            res.status = 400;
            res.set_content(json{{"error","first_name and last_name are required"}}.dump(),"application/json");
            return;
        }

        if (!db_.create_lead(l)) {
            res.status = 500;
            res.set_content(json{{"error","Failed to create lead"}}.dump(),"application/json");
            return;
        }
        res.status = 201;
        res.set_content(json{{"lead", l.to_json()}}.dump(), "application/json");
    } catch (const json::exception&) {
        res.status = 400;
        res.set_content(json{{"error","Invalid JSON body"}}.dump(),"application/json");
    }
}

void LeadHandler::update(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.require_role(req, res, {Role::ADMIN, Role::INSTITUTE_OWNER, Role::BUSINESS_OWNER})) return;

    try {
        int id = std::stoi(req.matches[1].str());
        auto body = json::parse(req.body);
        Lead l = db_.get_lead_by_id(id);
        if (l.id == 0) {
            res.status = 404;
            res.set_content(json{{"error","Lead not found"}}.dump(),"application/json");
            return;
        }
        if (body.contains("first_name")) l.first_name = body["first_name"];
        if (body.contains("last_name")) l.last_name = body["last_name"];
        if (body.contains("email")) l.email = body["email"];
        if (body.contains("phone")) l.phone = body["phone"];
        if (body.contains("source")) l.source = body["source"];
        if (body.contains("status")) l.status = body["status"];
        if (body.contains("grade_applying")) l.grade_applying = body["grade_applying"];
        if (body.contains("notes")) l.notes = body["notes"];
        if (body.contains("assigned_to")) l.assigned_to = body["assigned_to"];

        if (!db_.update_lead(l)) {
            res.status = 500;
            res.set_content(json{{"error","Failed to update lead"}}.dump(),"application/json");
            return;
        }
        res.set_content(json{{"lead", l.to_json()}}.dump(), "application/json");
    } catch (const json::exception&) {
        res.status = 400;
        res.set_content(json{{"error","Invalid JSON body"}}.dump(),"application/json");
    } catch (const std::invalid_argument&) {
        res.status = 400;
        res.set_content(json{{"error","Invalid lead ID"}}.dump(),"application/json");
    }
}

} // namespace sis
