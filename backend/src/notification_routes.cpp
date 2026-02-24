#include "role_routes.h"
#include "json.hpp"
using json = nlohmann::json;

namespace sis {

void setup_notification_routes(httplib::Server& svr, AuthMiddleware& mw) {
    static json notification_config = json{
        {"school_id", "school-1"},
        {"channels", json::array({
            {{"type","email"},{"enabled",true},{"provider","SendGrid"},{"api_key_set",true},{"daily_quota",5000},{"used_today",342}},
            {{"type","sms"},{"enabled",true},{"provider","Twilio"},{"api_key_set",true},{"daily_quota",1000},{"used_today",89}},
            {{"type","whatsapp"},{"enabled",true},{"provider","WhatsApp Business API"},{"api_key_set",true},{"daily_quota",2000},{"used_today",156}},
            {{"type","push"},{"enabled",false},{"provider","Firebase FCM"},{"api_key_set",false},{"daily_quota",0},{"used_today",0}}
        })},
        {"fallback_chain", json::array({"whatsapp","sms","email","push"})},
        {"quota_warning_threshold", 80},
        {"events", json::array({
            {{"event","absence"},{"channels",json::array({"whatsapp","sms"})},{"enabled",true}},
            {{"event","grade_posted"},{"channels",json::array({"email","push"})},{"enabled",true}},
            {{"event","fee_due"},{"channels",json::array({"email","sms"})},{"enabled",true}},
            {{"event","emergency"},{"channels",json::array({"whatsapp","sms","email","push"})},{"enabled",true}},
            {{"event","transport_delay"},{"channels",json::array({"whatsapp","sms"})},{"enabled",true}},
            {{"event","medical_alert"},{"channels",json::array({"push"})},{"enabled",true}}
        })}
    };

    svr.Get("/api/v1/notifications/config", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(notification_config.dump(), "application/json");
    });

    svr.Patch("/api/v1/notifications/config", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            notification_config.merge_patch(body);
            res.set_content(notification_config.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    static json sent_notifications = json::array({
        {{"id","notif-1"},{"type","absence"},{"channel","whatsapp"},{"recipient","David Johnson"},{"message","Your child Alice was marked absent today."},{"status","delivered"},{"sent_at","2026-02-22T09:15:00Z"}},
        {{"id","notif-2"},{"type","fee_due"},{"channel","email"},{"recipient","susan.miller@email.com"},{"message","Fee payment of $1,250 is due on Mar 1."},{"status","delivered"},{"sent_at","2026-02-22T08:00:00Z"}},
        {{"id","notif-3"},{"type","transport_delay"},{"channel","sms"},{"recipient","+1-555-0303"},{"message","Bus Route 2B delayed 15 min. Updated ETA: 8:15 AM."},{"status","delivered"},{"sent_at","2026-02-22T07:55:00Z"}}
    });

    svr.Post("/api/v1/notifications/send", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            body["id"] = "notif-" + std::to_string(sent_notifications.size() + 1);
            body["status"] = "delivered";
            body["sent_at"] = "2026-02-22T23:00:00Z";
            sent_notifications.push_back(body);
            res.status = 201;
            res.set_content(body.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    svr.Get("/api/v1/notifications/sent", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(sent_notifications.dump(), "application/json");
    });

    svr.Get("/api/v1/notifications/quota", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{
            {"email", {{"quota",5000},{"used",342},{"remaining",4658},{"percent_used",6.8}}},
            {"sms", {{"quota",1000},{"used",89},{"remaining",911},{"percent_used",8.9}}},
            {"whatsapp", {{"quota",2000},{"used",156},{"remaining",1844},{"percent_used",7.8}}},
            {"push", {{"quota",0},{"used",0},{"remaining",0},{"percent_used",0}}},
            {"warning", false}
        }.dump(), "application/json");
    });
}

} // namespace sis
