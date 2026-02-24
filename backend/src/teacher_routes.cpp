#include "role_routes.h"
#include "json.hpp"

using json = nlohmann::json;

namespace sis {

void setup_teacher_routes(httplib::Server& svr, AuthMiddleware& mw) {
    svr.Get("/api/v1/teacher/dashboard-stats", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"totalStudents",94},{"classesToday",4},{"pendingAssignments",3},{"ungradedSubmissions",12},{"pendingAttendance",2},{"behaviorAlerts",1},{"unreadMessages",5}}.dump(), "application/json");
    });

    svr.Get("/api/v1/teacher/classes", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","tc-1"},{"name","Mathematics 10-A"},{"subject","Mathematics"},{"grade","10"},{"section","A"},{"studentCount",32},{"roomNumber","Room 201"},{"schedule",json::array({{{"id","s1"},{"day","monday"},{"startTime","08:00"},{"endTime","08:45"}},{{"id","s2"},{"day","wednesday"},{"startTime","08:00"},{"endTime","08:45"}},{{"id","s3"},{"day","friday"},{"startTime","08:00"},{"endTime","08:45"}}})}},
            {{"id","tc-2"},{"name","Mathematics 10-B"},{"subject","Mathematics"},{"grade","10"},{"section","B"},{"studentCount",30},{"roomNumber","Room 202"},{"schedule",json::array({{{"id","s4"},{"day","monday"},{"startTime","09:00"},{"endTime","09:45"}},{{"id","s5"},{"day","thursday"},{"startTime","09:00"},{"endTime","09:45"}}})}},
            {{"id","tc-3"},{"name","Mathematics 9-A"},{"subject","Mathematics"},{"grade","9"},{"section","A"},{"studentCount",32},{"roomNumber","Room 105"},{"schedule",json::array({{{"id","s6"},{"day","tuesday"},{"startTime","10:00"},{"endTime","10:45"}},{{"id","s7"},{"day","friday"},{"startTime","10:00"},{"endTime","10:45"}}})}}
        }).dump(), "application/json");
    });

    svr.Get(R"(/api/v1/teacher/classes/([^/]+)/students)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","st-1"},{"firstName","Ahmed"},{"lastName","Ali"},{"email","ahmed@student.school"},{"rollNumber","2025-001"},{"dateOfBirth","2010-03-15"},{"gender","male"},{"parentName","Mr. Ali"},{"parentEmail","ali@parent.school"},{"parentPhone","+92-300-1111111"},{"hasIEP",false},{"emergencyContact","+92-300-1111111"}},
            {{"id","st-2"},{"firstName","Fatima"},{"lastName","Khan"},{"email","fatima@student.school"},{"rollNumber","2025-002"},{"dateOfBirth","2010-06-20"},{"gender","female"},{"parentName","Mr. Khan"},{"parentEmail","khan@parent.school"},{"parentPhone","+92-300-2222222"},{"hasIEP",false},{"emergencyContact","+92-300-2222222"}},
            {{"id","st-3"},{"firstName","Omar"},{"lastName","Hassan"},{"email","omar@student.school"},{"rollNumber","2025-003"},{"dateOfBirth","2010-01-10"},{"gender","male"},{"parentName","Mr. Hassan"},{"parentEmail","hassan@parent.school"},{"parentPhone","+92-300-3333333"},{"hasIEP",true},{"iepDetails","Extended test time"},{"emergencyContact","+92-300-3333333"}},
            {{"id","st-4"},{"firstName","Sara"},{"lastName","Ahmed"},{"email","sara@student.school"},{"rollNumber","2025-004"},{"dateOfBirth","2010-09-05"},{"gender","female"},{"parentName","Mrs. Ahmed"},{"parentEmail","ahmed2@parent.school"},{"parentPhone","+92-300-4444444"},{"hasIEP",false},{"emergencyContact","+92-300-4444444"}}
        }).dump(), "application/json");
    });

    svr.Get(R"(/api/v1/teacher/classes/([^/]+)/assignments)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        auto cid = req.matches[1].str();
        res.set_content(json::array({
            {{"id","asgn-1"},{"title","Quadratic Equations Worksheet"},{"description","Solve problems 1-20"},{"classId",cid},{"dueDate","2026-03-01"},{"maxScore",100},{"type","homework"},{"status","published"},{"attachments",json::array()},{"standards",json::array({"MATH.10.ALG.1"})},{"createdAt","2026-02-15T00:00:00Z"},{"submissionCount",28},{"gradedCount",20}},
            {{"id","asgn-2"},{"title","Chapter 5 Quiz"},{"description","Quiz on polynomials"},{"classId",cid},{"dueDate","2026-02-25"},{"maxScore",50},{"type","quiz"},{"status","closed"},{"attachments",json::array()},{"standards",json::array({"MATH.10.ALG.2"})},{"createdAt","2026-02-10T00:00:00Z"},{"submissionCount",32},{"gradedCount",32}},
            {{"id","asgn-3"},{"title","Midterm Project"},{"description","Build a math model"},{"classId",cid},{"dueDate","2026-03-15"},{"maxScore",200},{"type","project"},{"status","published"},{"attachments",json::array()},{"standards",json::array({"MATH.10.APP.1"})},{"createdAt","2026-02-01T00:00:00Z"},{"submissionCount",5},{"gradedCount",0}}
        }).dump(), "application/json");
    });

    svr.Get(R"(/api/v1/teacher/classes/([^/]+)/gradebook)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"studentId","st-1"},{"studentName","Ahmed Ali"},{"rollNumber","2025-001"},{"grades",{{"asgn-1",85},{"asgn-2",42}}},{"totalScore",127},{"average",84.7},{"rank",2}},
            {{"studentId","st-2"},{"studentName","Fatima Khan"},{"rollNumber","2025-002"},{"grades",{{"asgn-1",92},{"asgn-2",48}}},{"totalScore",140},{"average",93.3},{"rank",1}},
            {{"studentId","st-3"},{"studentName","Omar Hassan"},{"rollNumber","2025-003"},{"grades",{{"asgn-1",78},{"asgn-2",35}}},{"totalScore",113},{"average",75.3},{"rank",3}}
        }).dump(), "application/json");
    });

    svr.Get(R"(/api/v1/teacher/classes/([^/]+)/attendance)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{
            {"id","att-session-1"},{"classId", req.matches[1].str()},{"date","2026-02-22"},{"status","in_progress"},
            {"records",json::array({
                {{"studentId","st-1"},{"status","present"}},
                {{"studentId","st-2"},{"status","present"}},
                {{"studentId","st-3"},{"status","absent"},{"notes","Called in sick"}},
                {{"studentId","st-4"},{"status","late"},{"notes","5 minutes late"}}
            })},{"markedBy","teacher-1"}
        }.dump(), "application/json");
    });

    svr.Post(R"(/api/v1/teacher/classes/([^/]+)/attendance)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { auto body = json::parse(req.body); body["id"] = "att-new"; body["classId"] = req.matches[1].str(); body["status"] = "completed"; res.status = 201; res.set_content(body.dump(), "application/json"); } catch(...) { res.status = 400; }
    });

    static json teacher_behavior_incidents = json::array({
        {{"id","bi-1"},{"studentId","st-3"},{"studentName","Omar Hassan"},{"type","negative"},{"category","behavior"},{"description","Talking during lecture"},{"severity","low"},{"date","2026-02-20"},{"reportedBy","teacher-1"},{"parentNotified",false}},
        {{"id","bi-2"},{"studentId","st-2"},{"studentName","Fatima Khan"},{"type","positive"},{"category","academic"},{"description","Helped peers with homework"},{"severity","low"},{"date","2026-02-21"},{"reportedBy","teacher-1"},{"parentNotified",true}}
    });

    svr.Get("/api/v1/teacher/behavior-incidents", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(teacher_behavior_incidents.dump(), "application/json");
    });

    svr.Post("/api/v1/teacher/behavior-incidents", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { 
            auto body = json::parse(req.body); 
            body["id"] = "bi-" + std::to_string(teacher_behavior_incidents.size() + 1); 
            body["date"] = "2026-02-22"; 
            teacher_behavior_incidents.push_back(body);
            res.status = 201; 
            res.set_content(body.dump(), "application/json"); 
        } catch(...) { res.status = 400; }
    });

    svr.Get("/api/v1/teacher/submissions", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","sub-1"},{"assignmentId","asgn-1"},{"assignmentTitle","Quadratic Equations Worksheet"},{"studentId","st-1"},{"studentName","Ahmed Ali"},{"submittedAt","2026-02-20T14:30:00Z"},{"status","submitted"},{"attachments",json::array()}},
            {{"id","sub-2"},{"assignmentId","asgn-1"},{"assignmentTitle","Quadratic Equations Worksheet"},{"studentId","st-2"},{"studentName","Fatima Khan"},{"submittedAt","2026-02-19T10:15:00Z"},{"status","graded"},{"score",92},{"attachments",json::array()}},
            {{"id","sub-3"},{"assignmentId","asgn-2"},{"assignmentTitle","Chapter 5 Quiz"},{"studentId","st-3"},{"studentName","Omar Hassan"},{"submittedAt","2026-02-25T16:00:00Z"},{"status","late"},{"attachments",json::array()}}
        }).dump(), "application/json");
    });

    static json teacher_messages = json::array({
        {{"id","msg-1"},{"senderId","parent-1"},{"senderName","Mr. Ali"},{"senderRole","parent"},{"recipientId","teacher-1"},{"subject","Ahmed's progress"},{"content","How is Ahmed doing in math?"},{"sentAt","2026-02-21T09:00:00Z"},{"read",false}},
        {{"id","msg-2"},{"senderId","admin-1"},{"senderName","Admin"},{"senderRole","admin"},{"recipientId","teacher-1"},{"subject","Staff Meeting"},{"content","Meeting at 3pm tomorrow."},{"sentAt","2026-02-20T15:00:00Z"},{"read",true}}
    });

    svr.Get("/api/v1/teacher/messages", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(teacher_messages.dump(), "application/json");
    });

    svr.Post("/api/v1/teacher/messages", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { 
            auto body = json::parse(req.body); 
            body["id"] = "msg-" + std::to_string(teacher_messages.size() + 1); 
            body["sentAt"] = "2026-02-22T00:00:00Z"; 
            teacher_messages.push_back(body);
            res.status = 201; 
            res.set_content(body.dump(), "application/json"); 
        } catch(...) { res.status = 400; }
    });

    static json teacher_conferences = json::array({
        {{"id","conf-1"},{"parentId","parent-1"},{"parentName","Mr. Ali"},{"studentId","st-1"},{"studentName","Ahmed Ali"},{"scheduledAt","2026-03-01T14:00:00Z"},{"duration",30},{"type","in_person"},{"status","scheduled"}},
        {{"id","conf-2"},{"parentId","parent-2"},{"parentName","Mr. Hassan"},{"studentId","st-3"},{"studentName","Omar Hassan"},{"scheduledAt","2026-03-02T10:00:00Z"},{"duration",30},{"type","virtual"},{"status","scheduled"},{"notes","Discuss IEP progress"}}
    });

    svr.Get("/api/v1/teacher/conferences", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(teacher_conferences.dump(), "application/json");
    });

    svr.Post("/api/v1/teacher/conferences", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { 
            auto body = json::parse(req.body); 
            body["id"] = "conf-" + std::to_string(teacher_conferences.size() + 1); 
            body["status"] = "scheduled"; 
            teacher_conferences.push_back(body);
            res.status = 201; 
            res.set_content(body.dump(), "application/json"); 
        } catch(...) { res.status = 400; }
    });

    svr.Post("/api/v1/teacher/assignments", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { auto body = json::parse(req.body); body["id"] = "asgn-new"; body["createdAt"] = "2026-02-22T00:00:00Z"; body["submissionCount"] = 0; body["gradedCount"] = 0; res.status = 201; res.set_content(body.dump(), "application/json"); } catch(...) { res.status = 400; }
    });

    svr.Patch(R"(/api/v1/teacher/assignments/([^/]+))", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { auto body = json::parse(req.body); body["id"] = req.matches[1].str(); res.set_content(body.dump(), "application/json"); } catch(...) { res.status = 400; }
    });

    svr.Delete(R"(/api/v1/teacher/assignments/([^/]+))", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"success", true}}.dump(), "application/json");
    });

    svr.Patch(R"(/api/v1/teacher/classes/([^/]+)/grades)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"success", true}}.dump(), "application/json");
    });

    svr.Patch(R"(/api/v1/teacher/submissions/([^/]+)/grade)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { auto body = json::parse(req.body); body["id"] = req.matches[1].str(); body["status"] = "graded"; res.set_content(body.dump(), "application/json"); } catch(...) { res.status = 400; }
    });

    svr.Post(R"(/api/v1/teacher/classes/([^/]+)/announcements)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"success", true}}.dump(), "application/json");
    });
}

} // namespace sis
