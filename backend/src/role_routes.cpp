#include "role_routes.h"
#include "json.hpp"
#include <iostream>

using json = nlohmann::json;

namespace sis {

static void setup_admin_routes(httplib::Server& svr, AuthMiddleware& mw);

void setup_role_routes(httplib::Server& server, AuthMiddleware& middleware, Database& db) {
    setup_admin_routes(server, middleware);
    setup_teacher_routes(server, middleware);
    setup_student_routes(server, middleware);
    setup_parent_routes(server, middleware);
    setup_institute_routes(server, middleware);
    setup_specialized_routes(server, middleware, db);
    setup_support_routes(server, middleware);
    setup_audit_routes(server, middleware);
    setup_tenant_routes(server, middleware);
    setup_health_routes(server, middleware);
    setup_notification_routes(server, middleware);
    setup_edfi_routes(server, middleware);
    setup_admissions_routes(server, middleware);
    setup_library_routes(server, middleware, db);
    setup_dashboard_routes(server, middleware, db);
    
    std::cout << "  All routes registered (admin, teacher, student, parent, institute, specialized, support, audit, tenant, health, notification, edfi, admissions, library, dashboard)" << std::endl;
}

// ============================================
// ADMIN ROUTES
// ============================================
static void setup_admin_routes(httplib::Server& svr, AuthMiddleware& mw) {
    svr.Get("/api/v1/admin/operations/daily-stats", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{
            {"date", "2026-02-22"}, {"totalStudents", 487}, {"totalTeachers", 32},
            {"presentStudents", 456}, {"absentStudents", 31}, {"attendanceRate", 93.6},
            {"classesInProgress", 8}, {"upcomingClasses", 12}, {"completedClasses", 4},
            {"pendingApprovals", 3}, {"newEnrollments", 2}, {"activeIncidents", 1},
            {"revenue", 45000}, {"pendingFees", 12500}
        }.dump(), "application/json");
    });

    svr.Get("/api/v1/admin/operations/summary", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{
            {"pendingApprovals", 3}, {"pendingFeePayments", 5}, {"newIncidentsToday", 1},
            {"staffOnLeave", 1}, {"upcomingEvents", 3}, {"lowAttendanceAlert", false},
            {"systemAlerts", json::array({{"id","sa-1"},{"type","info"},{"message","System running normally"},{"createdAt","2026-02-22T00:00:00Z"},{"acknowledged",true}})}
        }.dump(), "application/json");
    });

    svr.Get("/api/v1/admin/attendance/summary", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{
            {"present", 450}, {"absent", 25}, {"late", 15}, {"excused", 10}, {"total", 500},
            {"byClass", json::array({
                {{"classId", "class-1"}, {"className", "Grade 10-A"}, {"rate", 95}},
                {{"classId", "class-2"}, {"className", "Grade 10-B"}, {"rate", 92}},
                {{"classId", "class-3"}, {"className", "Grade 9-A"}, {"rate", 94}},
                {{"classId", "class-4"}, {"className", "Grade 9-B"}, {"rate", 91}}
            })}
        }.dump(), "application/json");
    });

    svr.Get("/api/v1/admin/behavior-incidents", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","inc-1"},{"studentId","st-1"},{"studentName","Ali Khan"},{"studentGrade","10-A"},{"type","negative"},{"category","behavior"},{"description","Disrupted class"},{"severity","medium"},{"date","2026-02-20"},{"reportedBy","u-2"},{"reportedByName","Mr. Smith"},{"parentNotified",false}},
            {{"id","inc-2"},{"studentId","st-2"},{"studentName","Sara Ahmed"},{"studentGrade","10-A"},{"type","positive"},{"category","academic"},{"description","Outstanding project"},{"severity","low"},{"date","2026-02-21"},{"reportedBy","u-5"},{"reportedByName","Ms. Johnson"},{"parentNotified",true}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/admin/fees/pending", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","inv-1"},{"studentId","st-1"},{"studentName","Ahmed Ali"},{"parentName","Mr. Ali"},{"parentEmail","ali@parent.school"},{"amount",2500},{"dueDate","2026-03-01"},{"status","pending"},{"feeType","tuition"},{"month","March 2026"}},
            {{"id","inv-2"},{"studentId","st-2"},{"studentName","Fatima Khan"},{"parentName","Mr. Khan"},{"parentEmail","khan@parent.school"},{"amount",1800},{"dueDate","2026-02-28"},{"status","pending"},{"feeType","lab"},{"month","February 2026"}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/admin/fees/overdue", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","inv-3"},{"studentName","Omar Hassan"},{"amount",3200},{"dueDate","2026-01-15"},{"status","overdue"},{"type","tuition"},{"daysOverdue",38}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/admin/events/upcoming", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","evt-1"},{"title","Science Fair"},{"description","Annual science exhibition"},{"startDate","2026-03-05"},{"endDate","2026-03-05"},{"type","academic"},{"location","Main Hall"},{"organizer","Science Dept"},{"isPublic",true}},
            {{"id","evt-2"},{"title","Parent-Teacher Meeting"},{"description","Semester progress discussion"},{"startDate","2026-03-10"},{"endDate","2026-03-10"},{"type","meeting"},{"location","Auditorium"},{"organizer","Admin"},{"isPublic",false}},
            {{"id","evt-3"},{"title","Sports Day"},{"description","Inter-class competitions"},{"startDate","2026-03-15"},{"endDate","2026-03-15"},{"type","sports"},{"location","Sports Ground"},{"organizer","Sports Dept"},{"isPublic",true}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/admin/staff/on-leave", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","leave-1"},{"staffId","u-5"},{"staffName","Ms. Johnson"},{"staffRole","teacher"},{"leaveType","sick"},{"startDate","2026-02-22"},{"endDate","2026-02-23"},{"reason","Medical appointment"},{"status","approved"}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/admin/staff/leave-requests", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","lr-1"},{"staffName","Mr. Davis"},{"role","teacher"},{"leaveType","personal"},{"startDate","2026-03-01"},{"endDate","2026-03-03"},{"status","pending"},{"reason","Family event"}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/admin/resources/utilization", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","res-1"},{"name","Computer Lab"},{"type","lab"},{"capacity",30},{"currentUsage",24},{"utilizationRate",80}},
            {{"id","res-2"},{"name","Library"},{"type","facility"},{"capacity",100},{"currentUsage",45},{"utilizationRate",45}},
            {{"id","res-3"},{"name","Auditorium"},{"type","facility"},{"capacity",500},{"currentUsage",0},{"utilizationRate",0}}
        }).dump(), "application/json");
    });

    static json admin_users = json::array({
        {{"id","u-1"},{"firstName","Admin"},{"lastName","User"},{"email","admin@demo.school"},{"role","admin"},{"status","active"},{"createdAt","2026-01-01T00:00:00Z"}},
        {{"id","u-2"},{"firstName","John"},{"lastName","Smith"},{"email","teacher@demo.school"},{"role","teacher"},{"status","active"},{"createdAt","2026-01-05T00:00:00Z"}},
        {{"id","u-3"},{"firstName","Jane"},{"lastName","Doe"},{"email","student@demo.school"},{"role","student"},{"status","active"},{"createdAt","2026-01-10T00:00:00Z"}},
        {{"id","u-4"},{"firstName","Bob"},{"lastName","Parent"},{"email","parent@demo.school"},{"role","parent"},{"status","active"},{"createdAt","2026-01-12T00:00:00Z"}}
    });

    svr.Get("/api/v1/admin/users", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(admin_users.dump(), "application/json");
    });

    svr.Post("/api/v1/admin/users", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { 
            auto body = json::parse(req.body); 
            body["id"] = "u-" + std::to_string(admin_users.size() + 1); 
            body["status"] = "active"; 
            body["createdAt"] = "2026-02-22T00:00:00Z"; 
            admin_users.push_back(body);
            res.status = 201; 
            res.set_content(body.dump(), "application/json"); 
        } catch(...) { 
            res.status = 400; 
            res.set_content(json{{"error","Invalid JSON"}}.dump(), "application/json"); 
        }
    });

    static json admin_classes = json::array({
        {{"id","class-1"},{"name","Grade 10-A"},{"grade","10"},{"section","A"},{"classTeacherId","u-2"},{"classTeacherName","Mr. Smith"},{"roomNumber","Room 201"},{"capacity",35},{"enrolledStudents",32},{"academicYear","2025-2026"},
            {"subjects",json::array({{{"id","subj-1"},{"name","Mathematics"},{"teacherId","u-2"},{"teacherName","Mr. Smith"},{"periodsPerWeek",5}},{{"id","subj-2"},{"name","English"},{"teacherId","u-5"},{"teacherName","Ms. Johnson"},{"periodsPerWeek",4}},{{"id","subj-3"},{"name","Science"},{"teacherId","u-6"},{"teacherName","Mr. Davis"},{"periodsPerWeek",4}}})},
            {"schedule",json::array({{{"id","sch-1"},{"day","monday"},{"period",1},{"startTime","08:00"},{"endTime","08:45"},{"subjectId","subj-1"},{"subjectName","Mathematics"},{"teacherId","u-2"},{"teacherName","Mr. Smith"}},{{"id","sch-2"},{"day","wednesday"},{"period",1},{"startTime","08:00"},{"endTime","08:45"},{"subjectId","subj-1"},{"subjectName","Mathematics"},{"teacherId","u-2"},{"teacherName","Mr. Smith"}}})}},
        {{"id","class-2"},{"name","Grade 10-B"},{"grade","10"},{"section","B"},{"classTeacherId","u-5"},{"classTeacherName","Ms. Johnson"},{"roomNumber","Room 105"},{"capacity",35},{"enrolledStudents",28},{"academicYear","2025-2026"},
            {"subjects",json::array({{{"id","subj-2"},{"name","English"},{"teacherId","u-5"},{"teacherName","Ms. Johnson"},{"periodsPerWeek",5}},{{"id","subj-4"},{"name","History"},{"teacherId","u-7"},{"teacherName","Mrs. Brown"},{"periodsPerWeek",3}}})},
            {"schedule",json::array({{{"id","sch-3"},{"day","tuesday"},{"period",2},{"startTime","09:00"},{"endTime","09:45"},{"subjectId","subj-2"},{"subjectName","English"},{"teacherId","u-5"},{"teacherName","Ms. Johnson"}}})}},
        {{"id","class-3"},{"name","Grade 9-A"},{"grade","9"},{"section","A"},{"classTeacherId","u-6"},{"classTeacherName","Mr. Davis"},{"roomNumber","Lab 1"},{"capacity",35},{"enrolledStudents",30},{"academicYear","2025-2026"},
            {"subjects",json::array({{{"id","subj-3"},{"name","Science"},{"teacherId","u-6"},{"teacherName","Mr. Davis"},{"periodsPerWeek",5}},{{"id","subj-1"},{"name","Mathematics"},{"teacherId","u-2"},{"teacherName","Mr. Smith"},{"periodsPerWeek",4}}})},
            {"schedule",json::array({{{"id","sch-4"},{"day","monday"},{"period",3},{"startTime","10:00"},{"endTime","10:45"},{"subjectId","subj-3"},{"subjectName","Science"},{"teacherId","u-6"},{"teacherName","Mr. Davis"}}})}}
    });

    svr.Get("/api/v1/admin/classes", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(admin_classes.dump(), "application/json");
    });

    svr.Post("/api/v1/admin/classes", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { 
            auto body = json::parse(req.body); 
            body["id"] = "class-" + std::to_string(admin_classes.size() + 1); 
            body["enrolledStudents"] = 0; 
            body["academicYear"] = "2025-2026"; 
            if (!body.contains("subjects")) body["subjects"] = json::array();
            if (!body.contains("schedule")) body["schedule"] = json::array();
            admin_classes.push_back(body);
            res.status = 201; 
            res.set_content(body.dump(), "application/json"); 
        } catch(...) { 
            res.status = 400; 
            res.set_content(json{{"error","Invalid JSON"}}.dump(), "application/json"); 
        }
    });

    static json admin_announcements = json::array({
        {{"id","ann-1"},{"title","Welcome Back!"},{"content","Welcome to the new semester. We hope you had a great break and are ready for an exciting academic year ahead."},{"category","general"},{"priority","high"},{"targetAudience",json::array({"all"})},{"publishedBy","admin-1"},{"publishedByName","Admin User"},{"publishedAt","2026-02-01T08:00:00Z"},{"readCount",342},{"totalRecipients",487}},
        {{"id","ann-2"},{"title","Exam Schedule Released"},{"content","Midterm exams start March 15. Please check the detailed schedule on the notice board."},{"category","academic"},{"priority","normal"},{"targetAudience",json::array({"students","parents"})},{"publishedBy","admin-1"},{"publishedByName","Admin User"},{"publishedAt","2026-02-15T10:00:00Z"},{"readCount",289},{"totalRecipients",487}},
        {{"id","ann-3"},{"title","Fee Payment Reminder"},{"content","Spring semester fee is due by March 1, 2026. Please submit payment on time to avoid late charges."},{"category","fee"},{"priority","urgent"},{"targetAudience",json::array({"parents"})},{"publishedBy","admin-1"},{"publishedByName","Admin User"},{"publishedAt","2026-02-20T09:00:00Z"},{"readCount",156},{"totalRecipients",210}}
    });

    svr.Get("/api/v1/admin/announcements", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(admin_announcements.dump(), "application/json");
    });

    svr.Post("/api/v1/admin/announcements", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { 
            auto body = json::parse(req.body); 
            body["id"] = "ann-" + std::to_string(admin_announcements.size() + 1); 
            body["publishedAt"] = "2026-02-22T00:00:00Z"; 
            body["readCount"] = 0; 
            body["totalRecipients"] = 0;
            body["publishedBy"] = "admin-1";
            body["publishedByName"] = "Admin User";
            admin_announcements.push_back(body);
            res.status = 201; 
            res.set_content(body.dump(), "application/json"); 
        } catch(...) { 
            res.status = 400; 
            res.set_content(json{{"error","Invalid JSON"}}.dump(), "application/json"); 
        }
    });

    svr.Get("/api/v1/admin/reports", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","rpt-1"},{"name","Weekly Attendance Summary"},{"type","attendance"},{"format","pdf"},{"dateRange",{{"start","2026-02-15"},{"end","2026-02-22"}}},{"filters",json::object()},{"schedule",{{"frequency","weekly"},{"nextRun","2026-03-01"}}},{"lastGeneratedAt","2026-02-20T00:00:00Z"},{"lastGeneratedUrl","/reports/attendance-weekly.pdf"}},
            {{"id","rpt-2"},{"name","Monthly Academic Performance"},{"type","academic"},{"format","excel"},{"dateRange",{{"start","2026-02-01"},{"end","2026-02-28"}}},{"filters",json::object()},{"schedule",{{"frequency","monthly"},{"nextRun","2026-03-01"}}},{"lastGeneratedAt","2026-02-01T00:00:00Z"},{"lastGeneratedUrl","/reports/academic-monthly.xlsx"}},
            {{"id","rpt-3"},{"name","Fee Collection Report"},{"type","financial"},{"format","csv"},{"dateRange",{{"start","2026-01-01"},{"end","2026-02-28"}}},{"filters",json::object()},{"lastGeneratedAt","2026-02-15T00:00:00Z"},{"lastGeneratedUrl","/reports/fees.csv"}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/admin/settings", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{
            {"schoolId","school-1"},{"schoolName","Demo International School"},{"academicYear","2025-2026"},
            {"startDate","2025-08-01"},{"endDate","2026-06-30"},{"gradingSystem","percentage"},
            {"attendanceThreshold",75},{"lateThresholdMinutes",15},
            {"workingDays",json::array({"monday","tuesday","wednesday","thursday","friday"})},
            {"periodsPerDay",8},{"periodDuration",45},{"breakDuration",15},
            {"timezone","Asia/Karachi"},{"currency","PKR"},
            {"contactEmail","admin@demo.school"},{"contactPhone","+92-300-1234567"}
        }.dump(), "application/json");
    });

    svr.Patch("/api/v1/admin/settings", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { auto body = json::parse(req.body); res.set_content(body.dump(), "application/json"); } catch(...) { res.status = 400; }
    });

    // Catch-all for admin PATCH/DELETE
    svr.Patch(R"(/api/v1/admin/users/(\w+))", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { auto body = json::parse(req.body); body["id"] = req.matches[1]; res.set_content(body.dump(), "application/json"); } catch(...) { res.status = 400; }
    });
    svr.Delete(R"(/api/v1/admin/users/(\w+))", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"success", true}}.dump(), "application/json");
    });
    svr.Patch(R"(/api/v1/admin/announcements/(\w+))", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { auto body = json::parse(req.body); body["id"] = req.matches[1].str(); res.set_content(body.dump(), "application/json"); } catch(...) { res.status = 400; }
    });
    svr.Delete(R"(/api/v1/admin/announcements/(\w+))", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"success", true}}.dump(), "application/json");
    });

    // POST /admin/reports — create a report config
    svr.Post("/api/v1/admin/reports", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            body["id"] = "rpt-" + std::to_string(std::time(nullptr));
            body["lastGeneratedAt"] = nullptr;
            body["lastGeneratedUrl"] = nullptr;
            res.set_content(body.dump(), "application/json");
        } catch (...) { res.status = 400; res.set_content(json{{"error","Invalid request body"}}.dump(), "application/json"); }
    });

    // POST /admin/reports/:id/generate — generate a report
    svr.Post(R"(/api/v1/admin/reports/([\w-]+)/generate)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        std::string reportId = req.matches[1].str();
        res.set_content(json{
            {"reportId", reportId},
            {"downloadUrl", "/reports/generated-" + reportId + ".pdf"},
            {"generatedAt", "2026-02-24T12:00:00Z"},
            {"status", "completed"}
        }.dump(), "application/json");
    });
}

} // namespace sis
