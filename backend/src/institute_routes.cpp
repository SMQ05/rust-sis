#include "role_routes.h"
#include "json.hpp"
using json = nlohmann::json;

namespace sis {

void setup_institute_routes(httplib::Server& svr, AuthMiddleware& mw) {
    static json institute_schools = json::array({
        {{"id","school-1"},{"name","Demo International School"},{"slug","demo-intl"},{"address","123 Education Street, Karachi"},{"phone","+92-21-1234567"},{"email","info@demo.school"},{"status","active"},{"subscriptionTier","premium"},{"studentCount",487},{"teacherCount",32},{"createdAt","2024-01-01"}},
        {{"id","school-2"},{"name","Demo Academy"},{"slug","demo-academy"},{"address","456 Knowledge Ave, Lahore"},{"phone","+92-42-7654321"},{"email","info@demo-academy.school"},{"status","active"},{"subscriptionTier","basic"},{"studentCount",210},{"teacherCount",15},{"createdAt","2024-06-15"}}
    });

    svr.Get("/api/v1/institute/schools", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(institute_schools.dump(), "application/json");
    });

    svr.Get(R"(/api/v1/institute/schools/([^/]+))", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"id",req.matches[1].str()},{"name","Demo International School"},{"slug","demo-intl"},{"address","123 Education Street"},{"phone","+92-21-1234567"},{"email","info@demo.school"},{"status","active"},{"subscriptionTier","premium"},{"studentCount",487},{"teacherCount",32}}.dump(), "application/json");
    });

    svr.Post("/api/v1/institute/schools", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { 
            auto b = json::parse(req.body); 
            b["id"] = "school-" + std::to_string(institute_schools.size() + 1); 
            b["status"] = "active"; 
            b["studentCount"] = 0; 
            b["teacherCount"] = 0; 
            institute_schools.push_back(b);
            res.status = 201; 
            res.set_content(b.dump(), "application/json"); 
        } catch(...) { res.status = 400; }
    });

    svr.Patch(R"(/api/v1/institute/schools/([^/]+))", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { auto b = json::parse(req.body); b["id"] = req.matches[1].str(); res.set_content(b.dump(), "application/json"); } catch(...) { res.status = 400; }
    });

    svr.Get("/api/v1/institute/schools/stats", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"totalSchools",2},{"totalStudents",697},{"totalTeachers",47},{"totalRevenue",850000},{"averageAttendance",93.2},{"activeSubscriptions",2}}.dump(), "application/json");
    });

    svr.Get(R"(/api/v1/institute/schools/([^/]+)/campuses)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","campus-1"},{"name","Main Campus"},{"address","123 Education Street"},{"studentCount",350},{"teacherCount",22},{"isMain",true}},
            {{"id","campus-2"},{"name","Junior Campus"},{"address","789 Learning Lane"},{"studentCount",137},{"teacherCount",10},{"isMain",false}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/institute/finance/summary", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"totalRevenue",850000},{"totalExpenses",620000},{"netIncome",230000},{"outstandingFees",125000},{"collectionRate",87.5},{"monthlyRevenue",json::array({75000,72000,80000,78000,82000,85000})}}.dump(), "application/json");
    });

    svr.Get("/api/v1/institute/analytics/enrollment-trends", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"month","2025-09"},{"newEnrollments",45},{"withdrawals",3},{"totalActive",650}},
            {{"month","2025-10"},{"newEnrollments",12},{"withdrawals",2},{"totalActive",660}},
            {{"month","2025-11"},{"newEnrollments",8},{"withdrawals",1},{"totalActive",667}},
            {{"month","2025-12"},{"newEnrollments",5},{"withdrawals",4},{"totalActive",668}},
            {{"month","2026-01"},{"newEnrollments",20},{"withdrawals",2},{"totalActive",686}},
            {{"month","2026-02"},{"newEnrollments",15},{"withdrawals",4},{"totalActive",697}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/institute/analytics/overview", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"totalSchools",2},{"totalStudents",697},{"totalTeachers",47},{"averageGPA",3.4},{"attendanceRate",93.2},{"revenueGrowth",12.5},{"studentGrowth",8.3},{"satisfactionScore",4.5}}.dump(), "application/json");
    });

    static json institute_users = json::array({
        {{"id","iu-1"},{"firstName","Admin"},{"lastName","User"},{"email","admin@demo.school"},{"role","admin"},{"status","active"},{"schoolId","school-1"},{"schoolName","Demo International School"}},
        {{"id","iu-2"},{"firstName","John"},{"lastName","Smith"},{"email","teacher@demo.school"},{"role","teacher"},{"status","active"},{"schoolId","school-1"},{"schoolName","Demo International School"}}
    });

    svr.Get("/api/v1/institute/users", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(institute_users.dump(), "application/json");
    });

    svr.Post("/api/v1/institute/users/invite", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { 
            auto b = json::parse(req.body); 
            b["id"] = "iu-" + std::to_string(institute_users.size() + 1); 
            b["status"] = "invited"; 
            institute_users.push_back(b);
            res.status = 201; 
            res.set_content(b.dump(), "application/json"); 
        } catch(...) { res.status = 400; }
    });

    svr.Patch(R"(/api/v1/institute/users/([^/]+)/status)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"success", true}}.dump(), "application/json");
    });

    svr.Get("/api/v1/institute/approvals", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","apr-1"},{"type","teacher_hire"},{"requestedBy","admin-4"},{"requestedByName","Admin User"},{"requestedByRole","admin"},{"targetEntity","position"},{"targetEntityName","Math Teacher - Grade 9"},{"reason","Need additional math teacher for expanded enrollment"},{"priority","high"},{"status","pending"},{"requestedAt","2026-02-20T10:30:00Z"},{"schoolName","Demo International School"},{"description","Hire new math teacher"}},
            {{"id","apr-2"},{"type","fee_waiver"},{"requestedBy","teacher-2"},{"requestedByName","Jane Smith"},{"requestedByRole","teacher"},{"targetEntity","student"},{"targetEntityName","Muhammad Ali - Grade 7B"},{"reason","Financial hardship - single parent household"},{"priority","medium"},{"status","pending"},{"requestedAt","2026-02-19T14:15:00Z"},{"schoolName","Demo International School"},{"description","50% fee waiver request"}},
            {{"id","apr-3"},{"type","data_export"},{"requestedBy","admin-4"},{"requestedByName","Admin User"},{"requestedByRole","admin"},{"targetEntity","report"},{"targetEntityName","Student Records Export"},{"reason","Required for accreditation audit"},{"priority","urgent"},{"status","pending"},{"requestedAt","2026-02-21T09:00:00Z"},{"schoolName","Demo International School"},{"description","Export all student records"}}
        }).dump(), "application/json");
    });

    svr.Post(R"(/api/v1/institute/approvals/([^/]+)/approve)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"id",req.matches[1].str()},{"status","approved"}}.dump(), "application/json");
    });

    svr.Post(R"(/api/v1/institute/approvals/([^/]+)/reject)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"id",req.matches[1].str()},{"status","rejected"}}.dump(), "application/json");
    });

    svr.Get("/api/v1/institute/subscription", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"plan","premium"},{"status","active"},{"startDate","2025-01-01"},{"endDate","2026-12-31"},{"maxSchools",5},{"maxStudentsPerSchool",1000},{"features",json::array({"attendance","gradebook","finance","library","health_records","multi_campus","analytics"})},{"price",25000},{"billingCycle","annual"}}.dump(), "application/json");
    });

    svr.Post("/api/v1/institute/subscription/upgrade", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { auto b = json::parse(req.body); res.set_content(json{{"plan",b.value("plan","enterprise")},{"status","active"},{"message","Subscription upgraded successfully"}}.dump(), "application/json"); } catch(...) { res.status = 400; }
    });

    svr.Get("/api/v1/institute/features", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","feat-1"},{"name","Attendance Tracking"},{"description","Track student attendance"},{"enabled",true},{"category","core"}},
            {{"id","feat-2"},{"name","Online Gradebook"},{"description","Digital grade management"},{"enabled",true},{"category","core"}},
            {{"id","feat-3"},{"name","Fee Management"},{"description","Invoice and payment tracking"},{"enabled",true},{"category","finance"}},
            {{"id","feat-4"},{"name","Library System"},{"description","Book catalog and checkouts"},{"enabled",true},{"category","optional"}},
            {{"id","feat-5"},{"name","Health Records"},{"description","Student health management"},{"enabled",false},{"category","optional"}},
            {{"id","feat-6"},{"name","Multi-Campus"},{"description","Manage multiple campuses"},{"enabled",true},{"category","premium"}}
        }).dump(), "application/json");
    });

    svr.Patch(R"(/api/v1/institute/features/([^/]+))", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { auto b = json::parse(req.body); b["id"] = req.matches[1].str(); res.set_content(b.dump(), "application/json"); } catch(...) { res.status = 400; }
    });
}

} // namespace sis
