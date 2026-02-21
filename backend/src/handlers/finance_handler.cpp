#include "handlers/finance_handler.h"
#include "json.hpp"

using json = nlohmann::json;

namespace sis {

FinanceHandler::FinanceHandler(Database& db, AuthMiddleware& middleware)
    : db_(db), middleware_(middleware) {}

void FinanceHandler::list_invoices(const httplib::Request& req, httplib::Response& res) {
    int school_id = AuthMiddleware::get_school_id(req);
    int student_id = 0;
    if (req.has_param("student_id")) student_id = std::stoi(req.get_param_value("student_id"));

    Role role = AuthMiddleware::get_user_role(req);
    if (role == Role::STUDENT) {
        Student self = db_.get_student_by_user_id(AuthMiddleware::get_user_id(req));
        if (self.id == 0) { res.status = 403; res.set_content(json{{"error","Student not found"}}.dump(),"application/json"); return; }
        student_id = self.id;
    }

    try {
        auto invoices = db_.list_invoices(school_id, student_id);
        json arr = json::array();
        for (const auto& inv : invoices) arr.push_back(inv.to_json());
        res.set_content(json{{"invoices", arr}}.dump(), "application/json");
    } catch (const std::exception&) {
        res.status = 500;
        res.set_content(json{{"error","Failed to list invoices"}}.dump(),"application/json");
    }
}

void FinanceHandler::get_invoice(const httplib::Request& req, httplib::Response& res) {
    try {
        int id = std::stoi(req.matches[1].str());
        Invoice inv = db_.get_invoice_by_id(id);
        if (inv.id == 0) {
            res.status = 404;
            res.set_content(json{{"error","Invoice not found"}}.dump(),"application/json");
            return;
        }
        res.set_content(json{{"invoice", inv.to_json()}}.dump(), "application/json");
    } catch (const std::invalid_argument&) {
        res.status = 400;
        res.set_content(json{{"error","Invalid invoice ID"}}.dump(),"application/json");
    }
}

void FinanceHandler::create_invoice(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.require_role(req, res, {Role::ADMIN, Role::INSTITUTE_OWNER, Role::BUSINESS_OWNER})) return;

    try {
        auto body = json::parse(req.body);
        Invoice inv;
        inv.school_id = body.value("school_id", AuthMiddleware::get_school_id(req));
        inv.student_id = body.value("student_id", 0);
        inv.invoice_number = body.value("invoice_number", "");
        inv.description = body.value("description", "");
        inv.amount = body.value("amount", 0.0);
        inv.status = body.value("status", "draft");
        inv.due_date = body.value("due_date", "");

        if (inv.amount <= 0) {
            res.status = 400;
            res.set_content(json{{"error","amount must be greater than 0"}}.dump(),"application/json");
            return;
        }

        if (!db_.create_invoice(inv)) {
            res.status = 500;
            res.set_content(json{{"error","Failed to create invoice"}}.dump(),"application/json");
            return;
        }
        res.status = 201;
        res.set_content(json{{"invoice", inv.to_json()}}.dump(), "application/json");
    } catch (const json::exception&) {
        res.status = 400;
        res.set_content(json{{"error","Invalid JSON body"}}.dump(),"application/json");
    }
}

void FinanceHandler::update_invoice(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.require_role(req, res, {Role::ADMIN, Role::INSTITUTE_OWNER, Role::BUSINESS_OWNER})) return;

    try {
        int id = std::stoi(req.matches[1].str());
        auto body = json::parse(req.body);
        Invoice inv = db_.get_invoice_by_id(id);
        if (inv.id == 0) {
            res.status = 404;
            res.set_content(json{{"error","Invoice not found"}}.dump(),"application/json");
            return;
        }
        if (body.contains("description")) inv.description = body["description"];
        if (body.contains("amount")) inv.amount = body["amount"];
        if (body.contains("paid_amount")) inv.paid_amount = body["paid_amount"];
        if (body.contains("status")) inv.status = body["status"];
        if (body.contains("due_date")) inv.due_date = body["due_date"];
        if (body.contains("paid_date")) inv.paid_date = body["paid_date"];

        if (!db_.update_invoice(inv)) {
            res.status = 500;
            res.set_content(json{{"error","Failed to update invoice"}}.dump(),"application/json");
            return;
        }
        res.set_content(json{{"invoice", inv.to_json()}}.dump(), "application/json");
    } catch (const json::exception&) {
        res.status = 400;
        res.set_content(json{{"error","Invalid JSON body"}}.dump(),"application/json");
    } catch (const std::invalid_argument&) {
        res.status = 400;
        res.set_content(json{{"error","Invalid invoice ID"}}.dump(),"application/json");
    }
}

void FinanceHandler::list_payments(const httplib::Request& req, httplib::Response& res) {
    try {
        int invoice_id = 0, student_id = 0;
        if (req.has_param("invoice_id")) invoice_id = std::stoi(req.get_param_value("invoice_id"));
        if (req.has_param("student_id")) student_id = std::stoi(req.get_param_value("student_id"));

        auto payments = db_.list_payments(invoice_id, student_id);
        json arr = json::array();
        for (const auto& p : payments) arr.push_back(p.to_json());
        res.set_content(json{{"payments", arr}}.dump(), "application/json");
    } catch (const std::exception&) {
        res.status = 500;
        res.set_content(json{{"error","Failed to list payments"}}.dump(),"application/json");
    }
}

void FinanceHandler::create_payment(const httplib::Request& req, httplib::Response& res) {
    try {
        auto body = json::parse(req.body);
        Payment p;
        p.invoice_id = body.value("invoice_id", 0);
        p.student_id = body.value("student_id", 0);
        p.amount = body.value("amount", 0.0);
        p.method = body.value("method", "cash");
        p.reference = body.value("reference", "");
        p.status = body.value("status", "completed");

        if (p.invoice_id == 0 || p.amount <= 0) {
            res.status = 400;
            res.set_content(json{{"error","invoice_id and positive amount are required"}}.dump(),"application/json");
            return;
        }

        if (!db_.create_payment(p)) {
            res.status = 500;
            res.set_content(json{{"error","Failed to create payment"}}.dump(),"application/json");
            return;
        }
        res.status = 201;
        res.set_content(json{{"payment", p.to_json()}}.dump(), "application/json");
    } catch (const json::exception&) {
        res.status = 400;
        res.set_content(json{{"error","Invalid JSON body"}}.dump(),"application/json");
    }
}

} // namespace sis
