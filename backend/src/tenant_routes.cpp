#include "role_routes.h"
#include "json.hpp"
using json = nlohmann::json;

namespace sis {

void setup_tenant_routes(httplib::Server& svr, AuthMiddleware& mw) {
    // Tenant/District Admin: aggregate views across all schools

    svr.Get("/api/v1/tenant/schools", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","school-1"},{"name","Demo International School"},{"campus_count",2},{"student_count",487},{"teacher_count",32},{"status","active"},{"subscription","premium"},{"attendance_rate",93.6},{"fee_collection_rate",87.5}},
            {{"id","school-2"},{"name","Demo Academy"},{"campus_count",1},{"student_count",210},{"teacher_count",15},{"status","active"},{"subscription","basic"},{"attendance_rate",91.2},{"fee_collection_rate",82.0}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/tenant/analytics", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{
            {"total_schools", 2},
            {"total_students", 697},
            {"total_teachers", 47},
            {"total_revenue", 850000},
            {"avg_attendance", 92.8},
            {"avg_gpa", 3.4},
            {"enrollment_trend", json::array({620, 645, 660, 675, 690, 697})},
            {"revenue_trend", json::array({70000, 72000, 78000, 80000, 82000, 85000})}
        }.dump(), "application/json");
    });

    svr.Get("/api/v1/tenant/users", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","u-1"},{"name","Admin User"},{"email","admin@demo.school"},{"role","admin"},{"school","Demo International School"},{"status","active"},{"last_login","2026-02-22T08:00:00Z"}},
            {{"id","u-2"},{"name","John Smith"},{"email","teacher@demo.school"},{"role","teacher"},{"school","Demo International School"},{"status","active"},{"last_login","2026-02-22T07:45:00Z"}},
            {{"id","registrar-1"},{"name","Jane Registrar"},{"email","registrar@demo.school"},{"role","registrar"},{"school","Demo International School"},{"status","active"},{"last_login","2026-02-21T16:00:00Z"}},
            {{"id","bursar-1"},{"name","Bob Bursar"},{"email","bursar@demo.school"},{"role","bursar"},{"school","Demo International School"},{"status","active"},{"last_login","2026-02-22T09:00:00Z"}},
            {{"id","nurse-1"},{"name","Clara Nurse"},{"email","nurse@demo.school"},{"role","nurse"},{"school","Demo International School"},{"status","active"},{"last_login","2026-02-22T07:30:00Z"}},
            {{"id","counselor-1"},{"name","Dave Counselor"},{"email","counselor@demo.school"},{"role","counselor"},{"school","Demo International School"},{"status","active"},{"last_login","2026-02-21T14:00:00Z"}}
        }).dump(), "application/json");
    });

    static json impersonation_requests = json::array({
        {{"id","imp-req-1"},{"requestor","u-superadmin"},{"target_user","u-2"},{"reason","Investigating login issue per support ticket #1234"},{"status","pending"},{"requested_at","2026-02-22T14:00:00Z"},{"expires_at","2026-02-22T18:00:00Z"}}
    });

    svr.Get("/api/v1/tenant/impersonation/requests", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(impersonation_requests.dump(), "application/json");
    });

    svr.Post("/api/v1/tenant/impersonation/approve", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            res.set_content(json{
                {"status","approved"},
                {"request_id", body.value("request_id","imp-req-1")},
                {"token","eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.impersonation_mock_token"},
                {"expires_in_hours", 4},
                {"audit_log_id","audit-imp-200"},
                {"email_sent_to","institute_owner@demo.school"}
            }.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    svr.Post("/api/v1/tenant/impersonation/revoke", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            res.set_content(json{
                {"status","revoked"},
                {"request_id", body.value("request_id","imp-req-1")},
                {"revoked_at","2026-02-22T15:30:00Z"},
                {"audit_log_id","audit-imp-201"}
            }.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    svr.Get("/api/v1/tenant/audit-logs", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        // Returns the same audit logs but with tenant-wide scope
        res.set_content(json::array({
            {{"id","audit-1"},{"action","impersonation_request"},{"user","SaaS Admin"},{"school","Demo International School"},{"timestamp","2026-02-20T14:30:00Z"},{"result","approved"}},
            {{"id","audit-2"},{"action","grade_override"},{"user","Registrar"},{"school","Demo International School"},{"timestamp","2026-02-21T09:15:00Z"},{"result","applied"}},
            {{"id","audit-3"},{"action","bulk_invoice"},{"user","Bursar"},{"school","Demo Academy"},{"timestamp","2026-02-22T10:00:00Z"},{"result","450 invoices generated"}}
        }).dump(), "application/json");
    });
}

} // namespace sis
