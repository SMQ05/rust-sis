#include "role_routes.h"
#include "json.hpp"
using json = nlohmann::json;

namespace sis {

void setup_student_routes(httplib::Server& svr, AuthMiddleware& mw) {
    svr.Get("/api/v1/student/assignments", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","sa-1"},{"title","Quadratic Equations"},{"description","Solve problems 1-20"},{"subject","Mathematics"},{"subjectId","subj-1"},{"dueDate","2026-03-01"},{"status","pending"},{"type","homework"},{"maxPoints",100},{"teacherName","Mr. Smith"}},
            {{"id","sa-2"},{"title","Essay: Climate Change"},{"description","Write 1000 words"},{"subject","English"},{"subjectId","subj-2"},{"dueDate","2026-02-28"},{"status","submitted"},{"type","project"},{"maxPoints",100},{"earnedPoints",85},{"teacherName","Ms. Johnson"},{"submittedAt","2026-02-25T10:00:00Z"}},
            {{"id","sa-3"},{"title","Chapter 5 Quiz"},{"description","Polynomials quiz"},{"subject","Mathematics"},{"subjectId","subj-1"},{"dueDate","2026-02-20"},{"status","graded"},{"type","quiz"},{"maxPoints",50},{"earnedPoints",42},{"teacherName","Mr. Smith"},{"gradedAt","2026-02-21T00:00:00Z"},{"feedback","Good work!"}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/student/grades", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"subjectId","subj-1"},{"subject","Mathematics"},{"teacher","Mr. Smith"},{"currentGrade",87},{"letterGrade","B+"},{"trend","up"},{"classAverage",78},{"grades",json::array({{{"id","g-1"},{"subjectId","subj-1"},{"subject","Mathematics"},{"assignmentId","sa-3"},{"assignmentTitle","Chapter 5 Quiz"},{"score",42},{"maxScore",50},{"percentage",84},{"letterGrade","B"},{"gradedAt","2026-02-21"},{"teacherName","Mr. Smith"},{"type","quiz"}}})}},
            {{"subjectId","subj-2"},{"subject","English"},{"teacher","Ms. Johnson"},{"currentGrade",91},{"letterGrade","A-"},{"trend","stable"},{"classAverage",82},{"grades",json::array({{{"id","g-2"},{"subjectId","subj-2"},{"subject","English"},{"assignmentId","sa-2"},{"assignmentTitle","Essay: Climate Change"},{"score",85},{"maxScore",100},{"percentage",85},{"letterGrade","B+"},{"gradedAt","2026-02-26"},{"teacherName","Ms. Johnson"},{"type","project"}}})}},
            {{"subjectId","subj-3"},{"subject","Science"},{"teacher","Mr. Davis"},{"currentGrade",79},{"letterGrade","B-"},{"trend","down"},{"classAverage",75},{"grades",json::array()}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/student/schedule", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","sch-1"},{"dayOfWeek",1},{"startTime","08:00"},{"endTime","08:45"},{"subject","Mathematics"},{"subjectId","subj-1"},{"teacher","Mr. Smith"},{"teacherId","u-2"},{"room","Room 201"},{"className","Grade 10-A"}},
            {{"id","sch-2"},{"dayOfWeek",1},{"startTime","09:00"},{"endTime","09:45"},{"subject","English"},{"subjectId","subj-2"},{"teacher","Ms. Johnson"},{"teacherId","u-5"},{"room","Room 105"},{"className","Grade 10-A"}},
            {{"id","sch-3"},{"dayOfWeek",1},{"startTime","10:00"},{"endTime","10:45"},{"subject","Science"},{"subjectId","subj-3"},{"teacher","Mr. Davis"},{"teacherId","u-6"},{"room","Lab 1"},{"className","Grade 10-A"}},
            {{"id","sch-4"},{"dayOfWeek",2},{"startTime","08:00"},{"endTime","08:45"},{"subject","Science"},{"subjectId","subj-3"},{"teacher","Mr. Davis"},{"teacherId","u-6"},{"room","Lab 1"},{"className","Grade 10-A"}},
            {{"id","sch-5"},{"dayOfWeek",2},{"startTime","09:00"},{"endTime","09:45"},{"subject","English"},{"subjectId","subj-2"},{"teacher","Ms. Johnson"},{"teacherId","u-5"},{"room","Room 105"},{"className","Grade 10-A"}},
            {{"id","sch-6"},{"dayOfWeek",3},{"startTime","08:00"},{"endTime","08:45"},{"subject","Mathematics"},{"subjectId","subj-1"},{"teacher","Mr. Smith"},{"teacherId","u-2"},{"room","Room 201"},{"className","Grade 10-A"}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/student/attendance", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","att-1"},{"date","2026-02-22"},{"status","present"},{"subject","Mathematics"},{"period",1},{"recordedBy","Mr. Smith"}},
            {{"id","att-2"},{"date","2026-02-22"},{"status","present"},{"subject","English"},{"period",2},{"recordedBy","Ms. Johnson"}},
            {{"id","att-3"},{"date","2026-02-21"},{"status","present"},{"subject","Mathematics"},{"period",1},{"recordedBy","Mr. Smith"}},
            {{"id","att-4"},{"date","2026-02-20"},{"status","late"},{"subject","Science"},{"period",3},{"recordedBy","Mr. Davis"},{"notes","5 min late"}},
            {{"id","att-5"},{"date","2026-02-19"},{"status","absent"},{"subject","English"},{"period",2},{"recordedBy","Ms. Johnson"},{"notes","Sick day"}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/student/attendance/stats", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"presentCount",85},{"absentCount",5},{"lateCount",3},{"excusedCount",2},{"totalDays",95},{"presentPercentage",89.5}}.dump(), "application/json");
    });

    static json student_submissions = json::array({
        {{"id","ssub-1"},{"assignmentId","sa-2"},{"submittedAt","2026-02-25T10:00:00Z"},{"status","graded"},{"grade",85},{"feedback","Well written essay"}}
    });

    svr.Get("/api/v1/student/submissions", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(student_submissions.dump(), "application/json");
    });

    svr.Post("/api/v1/student/submissions", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { 
            auto body = json::parse(req.body); 
            body["id"] = "ssub-" + std::to_string(student_submissions.size() + 1); 
            body["status"] = "submitted"; 
            body["submittedAt"] = "2026-02-22T00:00:00Z"; 
            student_submissions.push_back(body);
            res.status = 201; 
            res.set_content(body.dump(), "application/json"); 
        } catch(...) { res.status = 400; }
    });

    svr.Get("/api/v1/student/progress", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"currentGPA",3.7},{"maxGPA",4.0},{"totalCredits",120},{"completedCredits",85},{"semesterProgress",75},{"overallTrend","up"},{"lastUpdated","2026-02-22T00:00:00Z"},{"subjectGrades",json::array()}}.dump(), "application/json");
    });

    svr.Get("/api/v1/student/announcements", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","ann-1"},{"title","Welcome Back!"},{"content","Welcome to the new semester."},{"priority","high"},{"createdAt","2026-02-01T08:00:00Z"},{"author","Admin"},{"category","general"}},
            {{"id","ann-2"},{"title","Exam Schedule"},{"content","Midterm exams start March 15."},{"priority","normal"},{"createdAt","2026-02-15T10:00:00Z"},{"author","Admin"},{"category","academic"}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/student/achievements", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","ach-1"},{"title","Perfect Attendance"},{"description","No absences for 30 days"},{"points",50},{"icon","star"},{"earnedAt","2026-02-15"},{"category","attendance"}},
            {{"id","ach-2"},{"title","Honor Roll"},{"description","GPA above 3.5"},{"points",100},{"icon","trophy"},{"earnedAt","2026-01-30"},{"category","academic"}}
        }).dump(), "application/json");
    });

    static json student_messages = json::array({
        {{"id","smsg-1"},{"senderId","u-2"},{"senderName","Mr. Smith"},{"senderRole","teacher"},{"recipientId","st-1"},{"subject","Great work on the quiz!"},{"content","Keep it up!"},{"sentAt","2026-02-21T09:00:00Z"},{"isRead",false}},
        {{"id","smsg-2"},{"senderId","admin-1"},{"senderName","Admin"},{"senderRole","admin"},{"recipientId","st-1"},{"subject","Library book overdue"},{"content","Please return 'Algebra Basics'"},{"sentAt","2026-02-20T15:00:00Z"},{"isRead",true}}
    });

    svr.Get("/api/v1/student/messages", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(student_messages.dump(), "application/json");
    });

    svr.Post("/api/v1/student/messages", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { 
            auto body = json::parse(req.body); 
            body["id"] = "smsg-" + std::to_string(student_messages.size() + 1); 
            body["sentAt"] = "2026-02-22T00:00:00Z"; 
            student_messages.push_back(body);
            res.status = 201; 
            res.set_content(body.dump(), "application/json"); 
        } catch(...) { res.status = 400; }
    });

    svr.Patch(R"(/api/v1/student/messages/([^/]+)/read)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"success", true}}.dump(), "application/json");
    });

    svr.Get("/api/v1/student/resources/videos", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","vid-1"},{"title","Quadratic Formula Explained"},{"description","Step by step guide"},{"subject","Mathematics"},{"subjectId","subj-1"},{"thumbnailUrl",""},{"videoUrl",""},{"duration",1200},{"uploadedAt","2026-02-10"},{"teacher","Mr. Smith"},{"views",45}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/student/resources/materials", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","mat-1"},{"title","Chapter 5 Notes"},{"description","Polynomial notes"},{"subject","Mathematics"},{"subjectId","subj-1"},{"fileUrl",""},{"fileName","ch5_notes.pdf"},{"fileSize",245000},{"fileType","application/pdf"},{"uploadedAt","2026-02-08"},{"teacher","Mr. Smith"},{"downloads",32}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/student/resources/external", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","ext-1"},{"title","Khan Academy"},{"url","https://www.khanacademy.org"},{"description","Free learning resources"},{"category","reference"}},
            {{"id","ext-2"},{"title","Desmos Calculator"},{"url","https://www.desmos.com"},{"description","Online graphing calculator"},{"subject","Mathematics"},{"category","tool"}}
        }).dump(), "application/json");
    });

    svr.Post("/api/v1/student/assignments/extension-request", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"success", true},{"message","Extension request submitted"}}.dump(), "application/json");
    });

    svr.Post("/api/v1/student/attendance/correction-request", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"success", true},{"message","Correction request submitted"}}.dump(), "application/json");
    });
}

} // namespace sis
