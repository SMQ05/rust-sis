#include "role_routes.h"
#include "json.hpp"
using json = nlohmann::json;

namespace sis {

void setup_parent_routes(httplib::Server& svr, AuthMiddleware& mw) {
    svr.Get("/api/v1/parent/children", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","child-1"},{"firstName","Ahmed"},{"lastName","Ali"},{"grade","10"},{"section","A"},{"rollNumber","2025-001"},{"dateOfBirth","2010-03-15"},{"gender","male"},{"photoUrl",""},{"schoolName","Demo International School"},{"className","Grade 10-A"}},
            {{"id","child-2"},{"firstName","Aisha"},{"lastName","Ali"},{"grade","8"},{"section","B"},{"rollNumber","2025-050"},{"dateOfBirth","2012-07-22"},{"gender","female"},{"photoUrl",""},{"schoolName","Demo International School"},{"className","Grade 8-B"}}
        }).dump(), "application/json");
    });

    svr.Get(R"(/api/v1/parent/children/([^/]+)/progress)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"childId", req.matches[1].str()},{"overallGrade",85},{"letterGrade","B+"},{"attendance",92},{"behaviorScore",88},{"rank",5},{"totalStudents",32},{"subjects",json::array({{{"name","Mathematics"},{"grade",87},{"trend","up"}},{{"name","English"},{"grade",91},{"trend","stable"}},{{"name","Science"},{"grade",79},{"trend","down"}}})}}.dump(), "application/json");
    });

    svr.Get(R"(/api/v1/parent/children/([^/]+)/grades)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","pg-1"},{"subject","Mathematics"},{"assessmentName","Chapter 5 Quiz"},{"score",42},{"maxScore",50},{"percentage",84},{"grade","B"},{"date","2026-02-21"},{"teacherName","Mr. Smith"}},
            {{"id","pg-2"},{"subject","English"},{"assessmentName","Essay: Climate Change"},{"score",85},{"maxScore",100},{"percentage",85},{"grade","B+"},{"date","2026-02-26"},{"teacherName","Ms. Johnson"}}
        }).dump(), "application/json");
    });

    svr.Get(R"(/api/v1/parent/children/([^/]+)/attendance)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","pa-1"},{"date","2026-02-22"},{"status","present"}},
            {{"id","pa-2"},{"date","2026-02-21"},{"status","present"}},
            {{"id","pa-3"},{"date","2026-02-20"},{"status","late"},{"notes","5 min late"}},
            {{"id","pa-4"},{"date","2026-02-19"},{"status","absent"},{"notes","Sick"}}
        }).dump(), "application/json");
    });

    svr.Get(R"(/api/v1/parent/children/([^/]+)/attendance/summary)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"present",82},{"absent",5},{"late",3},{"excused",2},{"totalDays",92},{"presentPercentage",89.1},{"trend","stable"}}.dump(), "application/json");
    });

    svr.Post(R"(/api/v1/parent/children/([^/]+)/attendance/excuse)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"success", true}}.dump(), "application/json");
    });

    svr.Get(R"(/api/v1/parent/children/([^/]+)/behavior)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"overallScore",88},{"trend","up"},{"positiveCount",5},{"negativeCount",1},{"recentIncidents",json::array({{{"id","pbi-1"},{"type","positive"},{"category","academic"},{"description","Helped classmates"},{"date","2026-02-21"},{"severity","low"}}})}}.dump(), "application/json");
    });

    svr.Get(R"(/api/v1/parent/children/([^/]+)/emergency-contacts)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","ec-1"},{"name","Mr. Ali"},{"relationship","father"},{"phone","+92-300-1111111"},{"email","ali@parent.school"},{"isPrimary",true}},
            {{"id","ec-2"},{"name","Mrs. Ali"},{"relationship","mother"},{"phone","+92-300-1111112"},{"email","mrsa@parent.school"},{"isPrimary",false}}
        }).dump(), "application/json");
    });

    svr.Put(R"(/api/v1/parent/children/([^/]+)/emergency-contacts)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { auto b = json::parse(req.body); res.set_content(b.dump(), "application/json"); } catch(...) { res.status = 400; }
    });

    svr.Get(R"(/api/v1/parent/children/([^/]+)/health)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"bloodType","O+"},{"allergies",json::array({"Peanuts"})},{"medications",json::array()},{"conditions",json::array()},{"vaccinations",json::array({"COVID-19","Hepatitis B"})},{"lastCheckup","2026-01-15"},{"insuranceProvider","Health Plus"},{"insuranceNumber","HP-12345"}}.dump(), "application/json");
    });

    svr.Put(R"(/api/v1/parent/children/([^/]+)/health)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { auto b = json::parse(req.body); res.set_content(b.dump(), "application/json"); } catch(...) { res.status = 400; }
    });

    svr.Get("/api/v1/parent/ledger", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"totalOutstanding",2500},{"totalPaidThisYear",15000},{"walletBalance",500},{"paymentPlanActive",false}}.dump(), "application/json");
    });

    svr.Get("/api/v1/parent/invoices", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","pinv-1"},{"childName","Ahmed Ali"},{"description","Tuition - Spring 2026"},{"amount",5000},{"dueDate","2026-03-01"},{"status","pending"},{"createdAt","2026-02-01"}},
            {{"id","pinv-2"},{"childName","Ahmed Ali"},{"description","Lab Fee"},{"amount",1800},{"dueDate","2026-02-15"},{"status","paid"},{"createdAt","2026-01-15"},{"paidAt","2026-02-10"}},
            {{"id","pinv-3"},{"childName","Aisha Ali"},{"description","Tuition - Spring 2026"},{"amount",4500},{"dueDate","2026-03-01"},{"status","pending"},{"createdAt","2026-02-01"}}
        }).dump(), "application/json");
    });

    svr.Get(R"(/api/v1/parent/invoices/([^/]+))", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"id",req.matches[1].str()},{"childName","Ahmed Ali"},{"description","Tuition - Spring 2026"},{"amount",5000},{"dueDate","2026-03-01"},{"status","pending"},{"lineItems",json::array({{{"description","Base Tuition"},{"amount",4500}},{{"description","Technology Fee"},{"amount",500}}})}}.dump(), "application/json");
    });

    svr.Get("/api/v1/parent/payment-methods", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({{{"id","pm-1"},{"type","card"},{"name","Visa ending in 4242"},{"last4","4242"},{"isDefault",true}}}).dump(), "application/json");
    });

    static json parent_payments = json::array({
        {{"id","ppay-1"},{"invoiceId","pinv-2"},{"amount",1800},{"date","2026-02-10"},{"status","completed"},{"method","Visa ending in 4242"},{"receiptNumber","RCP-2026-001"}}
    });

    svr.Get("/api/v1/parent/payments", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(parent_payments.dump(), "application/json");
    });

    svr.Post("/api/v1/parent/payments", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { 
            auto b = json::parse(req.body); 
            b["id"] = "ppay-" + std::to_string(parent_payments.size() + 1); 
            b["date"] = "2026-02-22"; 
            b["status"] = "completed"; 
            b["receiptNumber"] = "RCP-2026-002"; 
            parent_payments.push_back(b);
            res.status = 201; 
            res.set_content(b.dump(), "application/json"); 
        } catch(...) { res.status = 400; }
    });

    static json parent_conferences = json::array({
        {{"id","pconf-1"},{"teacherName","Mr. Smith"},{"childName","Ahmed Ali"},{"scheduledAt","2026-03-01T14:00:00Z"},{"duration",30},{"type","in_person"},{"status","scheduled"},{"subject","Math progress"}}
    });

    svr.Get("/api/v1/parent/conferences", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(parent_conferences.dump(), "application/json");
    });

    svr.Post("/api/v1/parent/conferences", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { 
            auto b = json::parse(req.body); 
            b["id"] = "pconf-" + std::to_string(parent_conferences.size() + 1); 
            b["status"] = "scheduled"; 
            parent_conferences.push_back(b);
            res.status = 201; 
            res.set_content(b.dump(), "application/json"); 
        } catch(...) { res.status = 400; }
    });

    static json parent_messages = json::array({
        {{"id","pmsg-1"},{"senderId","u-2"},{"senderName","Mr. Smith"},{"senderRole","teacher"},{"subject","Ahmed's progress update"},{"content","Ahmed is doing well this semester."},{"sentAt","2026-02-21T09:00:00Z"},{"read",false}},
        {{"id","pmsg-2"},{"senderId","admin-1"},{"senderName","Admin"},{"senderRole","admin"},{"subject","Fee reminder"},{"content","Spring tuition is due March 1."},{"sentAt","2026-02-18T10:00:00Z"},{"read",true}}
    });

    svr.Get("/api/v1/parent/messages", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(parent_messages.dump(), "application/json");
    });

    svr.Post("/api/v1/parent/messages", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { 
            auto b = json::parse(req.body); 
            b["id"] = "pmsg-" + std::to_string(parent_messages.size() + 1); 
            b["sentAt"] = "2026-02-22T00:00:00Z"; 
            parent_messages.push_back(b);
            res.status = 201; 
            res.set_content(b.dump(), "application/json"); 
        } catch(...) { res.status = 400; }
    });

    svr.Patch(R"(/api/v1/parent/messages/([^/]+)/read)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"success", true}}.dump(), "application/json");
    });

    svr.Get("/api/v1/parent/announcements", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","pann-1"},{"title","Spring Semester Welcome"},{"content","Welcome back!"},{"priority","high"},{"createdAt","2026-02-01"},{"author","Admin"},{"category","general"}},
            {{"id","pann-2"},{"title","Midterm Schedule"},{"content","Exams start March 15."},{"priority","normal"},{"createdAt","2026-02-15"},{"author","Admin"},{"category","academic"}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/parent/events", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","pevt-1"},{"title","Science Fair"},{"date","2026-03-05"},{"type","academic"},{"location","Main Hall"},{"description","Annual science fair"}},
            {{"id","pevt-2"},{"title","Sports Day"},{"date","2026-03-15"},{"type","sports"},{"location","Sports Ground"},{"description","Inter-class competitions"}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/parent/enrollments", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","enr-1"},{"childId","child-1"},{"childName","Ahmed Ali"},{"grade","10"},{"section","A"},{"academicYear","2025-2026"},{"status","active"},{"enrollmentDate","2025-08-01"}},
            {{"id","enr-2"},{"childId","child-2"},{"childName","Aisha Ali"},{"grade","8"},{"section","B"},{"academicYear","2025-2026"},{"status","active"},{"enrollmentDate","2025-08-01"}}
        }).dump(), "application/json");
    });

    static json parent_reenrollments = json::array();

    svr.Get("/api/v1/parent/re-enrollments", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(parent_reenrollments.dump(), "application/json");
    });

    svr.Post("/api/v1/parent/re-enrollments", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try { 
            auto b = json::parse(req.body); 
            b["id"] = "re-" + std::to_string(parent_reenrollments.size() + 1); 
            b["status"] = "pending"; 
            parent_reenrollments.push_back(b);
            res.status = 201; 
            res.set_content(b.dump(), "application/json"); 
        } catch(...) { res.status = 400; }
    });

    svr.Get("/api/v1/parent/notifications", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","pnot-1"},{"title","New grade posted"},{"message","Ahmed received 42/50 on Chapter 5 Quiz"},{"type","grade"},{"read",false},{"createdAt","2026-02-21T09:00:00Z"}},
            {{"id","pnot-2"},{"title","Attendance alert"},{"message","Ahmed was marked late today"},{"type","attendance"},{"read",false},{"createdAt","2026-02-20T08:30:00Z"}},
            {{"id","pnot-3"},{"title","Payment received"},{"message","Payment of 1800 PKR confirmed"},{"type","payment"},{"read",true},{"createdAt","2026-02-10T12:00:00Z"}}
        }).dump(), "application/json");
    });

    svr.Patch(R"(/api/v1/parent/notifications/([^/]+)/read)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"success", true}}.dump(), "application/json");
    });
}

} // namespace sis
