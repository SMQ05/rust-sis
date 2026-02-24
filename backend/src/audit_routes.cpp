#include "role_routes.h"
#include "json.hpp"
using json = nlohmann::json;

namespace sis {

void setup_audit_routes(httplib::Server& svr, AuthMiddleware& mw) {
    static json audit_logs = json::array({
        {{"id","audit-1"},{"action","impersonation_request"},{"user_id","u-superadmin"},{"target_user_id","u-2"},{"reason","Support ticket #1234 - login issue investigation"},{"ip","10.0.0.1"},{"timestamp","2026-02-20T14:30:00Z"},{"result","approved"},{"expires_at","2026-02-20T18:30:00Z"}},
        {{"id","audit-2"},{"action","grade_override"},{"user_id","registrar-1"},{"target_entity","grade-505"},{"reason","Clerical error correction per teacher request"},{"ip","10.0.0.5"},{"timestamp","2026-02-21T09:15:00Z"},{"result","applied"},{"old_value","B"},{"new_value","A-"}},
        {{"id","audit-3"},{"action","attendance_override"},{"user_id","clerk-1"},{"target_entity","att-rec-200"},{"reason","Hardware scanner failure in Room 302"},{"ip","10.0.0.8"},{"timestamp","2026-02-22T08:45:00Z"},{"result","applied"},{"old_value","absent"},{"new_value","present"}},
        {{"id","audit-4"},{"action","iep_access"},{"user_id","counselor-1"},{"target_entity","iep-1"},{"reason","Annual IEP review preparation"},{"ip","10.0.0.12"},{"timestamp","2026-02-22T10:00:00Z"},{"result","accessed"}},
        {{"id","audit-5"},{"action","health_record_update"},{"user_id","nurse-1"},{"target_entity","health-101"},{"reason","Updated immunization record - Flu shot administered"},{"ip","10.0.0.15"},{"timestamp","2026-02-22T11:30:00Z"},{"result","updated"}},
        {{"id","audit-6"},{"action","soft_delete_user"},{"user_id","admin-1"},{"target_entity","u-99"},{"reason","Student transferred to another school"},{"ip","10.0.0.3"},{"timestamp","2026-02-22T13:00:00Z"},{"result","pending_approval"},{"approver_required","institute-owner-1"}}
    });

    svr.Get("/api/v1/audit/logs", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        // Filter support: ?action=grade_override&user_id=registrar-1
        auto action_filter = req.get_param_value("action");
        auto user_filter = req.get_param_value("user_id");
        if (action_filter.empty() && user_filter.empty()) {
            res.set_content(audit_logs.dump(), "application/json");
            return;
        }
        json filtered = json::array();
        for (auto& log : audit_logs) {
            bool match = true;
            if (!action_filter.empty() && log["action"] != action_filter) match = false;
            if (!user_filter.empty() && log["user_id"] != user_filter) match = false;
            if (match) filtered.push_back(log);
        }
        res.set_content(filtered.dump(), "application/json");
    });

    svr.Post("/api/v1/audit/logs", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            if (!body.contains("action") || !body.contains("reason")) {
                res.status = 400;
                res.set_content(json{{"error","action and reason are required"}}.dump(), "application/json");
                return;
            }
            body["id"] = "audit-" + std::to_string(audit_logs.size() + 1);
            body["timestamp"] = "2026-02-22T23:00:00Z";
            audit_logs.push_back(body);
            res.status = 201;
            res.set_content(body.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    svr.Get("/api/v1/audit/stats", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{
            {"total_entries", audit_logs.size()},
            {"today", 4},
            {"impersonations_active", 0},
            {"grade_overrides_this_week", 1},
            {"attendance_overrides_this_week", 1},
            {"pending_approvals", 1}
        }.dump(), "application/json");
    });
}

} // namespace sis
