#include "role_routes.h"
#include "json.hpp"
#include <iostream>

using json = nlohmann::json;

namespace sis {

void setup_support_routes(httplib::Server& svr, AuthMiddleware& mw) {
    // Impersonation Protocol Endpoint
    svr.Post("/api/v1/support/impersonate", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        
        try {
            auto body = json::parse(req.body);
            
            // Require mandatory fields per compliance rules
            if (!body.contains("target_user_id") || !body.contains("reason")) {
                res.status = 400;
                res.set_content(json{{"error", "target_user_id and reason are strictly required for impersonation"}}.dump(), "application/json");
                return;
            }

            std::string reason = body["reason"].get<std::string>();
            if (reason.length() < 10) {
                res.status = 400;
                res.set_content(json{{"error", "Reason must be descriptive (at least 10 characters)"}}.dump(), "application/json");
                return;
            }

            // In a real DB, we would:
            // 1. Log to AuditLog (requestor, target, reason, timestamp)
            // 2. Queue email to Institute Owner via RabbitMQ
            // 3. Issue a short-lived (e.g., 4h) JWT with `impersonating=true` claim
            
            // Mock returning an impersonation token
            std::string mock_impersonation_token = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpbXBlcnNvbmF0aW5nIjp0cnVlLCJ0YXJnZXRJZCI6Im1vY2sifQ.mocksignature";

            res.status = 200;
            res.set_content(json{
                {"status", "success"},
                {"message", "Impersonation session created successfully"},
                {"token", mock_impersonation_token},
                {"expires_in_hours", 4},
                {"audit_log_id", "audit-imp-101"},
                {"warning", "ALL ACTIONS IN THIS SESSION ARE HEAVILY AUDITED AND LOGGED"}
            }.dump(), "application/json");

        } catch(...) {
            res.status = 400;
            res.set_content(json{{"error", "Invalid JSON payload"}}.dump(), "application/json");
        }
    });
}

} // namespace sis
