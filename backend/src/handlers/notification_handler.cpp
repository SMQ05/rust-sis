#include "handlers/notification_handler.h"
#include "json.hpp"

using json = nlohmann::json;

namespace sis {

NotificationHandler::NotificationHandler(Database& db, AuthMiddleware& middleware)
    : db_(db), middleware_(middleware) {}

void NotificationHandler::list(const httplib::Request& req, httplib::Response& res) {
    try {
        int user_id = AuthMiddleware::get_user_id(req);
        auto notifications = db_.list_notifications(user_id);
        json arr = json::array();
        for (const auto& n : notifications) arr.push_back(n.to_json());
        res.set_content(json{{"notifications", arr}}.dump(), "application/json");
    } catch (const std::exception&) {
        res.status = 500;
        res.set_content(json{{"error","Failed to list notifications"}}.dump(),"application/json");
    }
}

void NotificationHandler::create(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.require_role(req, res, {Role::ADMIN, Role::INSTITUTE_OWNER, Role::BUSINESS_OWNER})) return;

    try {
        auto body = json::parse(req.body);
        Notification n;
        n.user_id = body.value("user_id", 0);
        n.title = body.value("title", "");
        n.message = body.value("message", "");
        n.channel = body.value("channel", "in_app");

        if (n.user_id == 0 || n.title.empty()) {
            res.status = 400;
            res.set_content(json{{"error","user_id and title are required"}}.dump(),"application/json");
            return;
        }

        if (!db_.create_notification(n)) {
            res.status = 500;
            res.set_content(json{{"error","Failed to create notification"}}.dump(),"application/json");
            return;
        }
        res.status = 201;
        res.set_content(json{{"notification", n.to_json()}}.dump(), "application/json");
    } catch (const json::exception&) {
        res.status = 400;
        res.set_content(json{{"error","Invalid JSON body"}}.dump(),"application/json");
    }
}

void NotificationHandler::mark_read(const httplib::Request& req, httplib::Response& res) {
    try {
        int id = std::stoi(req.matches[1].str());
        if (!db_.mark_notification_read(id)) {
            res.status = 500;
            res.set_content(json{{"error","Failed to mark notification as read"}}.dump(),"application/json");
            return;
        }
        res.set_content(json{{"message","Notification marked as read"}}.dump(), "application/json");
    } catch (const std::invalid_argument&) {
        res.status = 400;
        res.set_content(json{{"error","Invalid notification ID"}}.dump(),"application/json");
    }
}

} // namespace sis
