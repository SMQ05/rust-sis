#include "role_routes.h"
#include "database.h"
#include "json.hpp"
#include <iostream>

using json = nlohmann::json;

namespace sis {

void setup_specialized_routes(httplib::Server& svr, AuthMiddleware& mw, Database& db) {
    // ==========================================================
    // 1. REGISTRAR (Academic Dean) — 9 endpoints
    // ==========================================================
    svr.Get("/api/v1/registrar/schedule", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id", "sch-1"}, {"course", "Advanced Calculus"}, {"teacher", "John Smith"}, {"room", "302A"}, {"period", 1}, {"days", json::array({"Mon","Wed","Fri"})}, {"conflicts", 0}},
            {{"id", "sch-2"}, {"course", "AP Physics"}, {"teacher", "Sarah Connor"}, {"room", "Lab 1"}, {"period", 2}, {"days", json::array({"Mon","Wed","Fri"})}, {"conflicts", 2}},
            {{"id", "sch-3"}, {"course", "English Literature"}, {"teacher", "Emily Bronte"}, {"room", "105"}, {"period", 3}, {"days", json::array({"Tue","Thu"})}, {"conflicts", 0}},
            {{"id", "sch-4"}, {"course", "World History"}, {"teacher", "Marcus Aurelius"}, {"room", "201"}, {"period", 1}, {"days", json::array({"Tue","Thu"})}, {"conflicts", 1}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/registrar/transcripts", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"student_id","stu-101"},{"name","Alice Johnson"},{"gpa",3.9},{"credits_earned",112},{"credits_required",130},{"status","on-track"},{"expected_graduation","2027-06"},{"honors","cum_laude"}},
            {{"student_id","stu-102"},{"name","Bob Miller"},{"gpa",2.4},{"credits_earned",85},{"credits_required",130},{"status","at-risk"},{"expected_graduation","2027-06"},{"honors","none"}},
            {{"student_id","stu-103"},{"name","Charlie Davis"},{"gpa",3.5},{"credits_earned",120},{"credits_required",130},{"status","on-track"},{"expected_graduation","2026-06"},{"honors","magna_cum_laude"}}
        }).dump(), "application/json");
    });

    svr.Post("/api/v1/registrar/grade-overrides", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            if (!body.contains("reason") || body["reason"].get<std::string>().empty()) {
                res.status = 400;
                res.set_content(json{{"error","Mandatory reason required for grade override"}}.dump(), "application/json");
                return;
            }
            res.status = 201;
            res.set_content(json{{"status","success"},{"message","Grade override audited and applied"},{"audit_log_id","audit-999"}}.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    svr.Get("/api/v1/registrar/edfi-export", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"status","processing"},{"job_id","edfi-job-404"},{"estimated_completion","2 minutes"}}.dump(), "application/json");
    });

    svr.Get("/api/v1/registrar/graduation-tracking", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{
            {"total_seniors", 85},
            {"on_track", 72},
            {"at_risk", 10},
            {"not_graduating", 3},
            {"students", json::array({
                {{"id","stu-103"},{"name","Charlie Davis"},{"credits",120},{"required",130},{"missing_requirements",json::array({"PE Elective"})},{"status","on-track"}},
                {{"id","stu-104"},{"name","Diana Prince"},{"credits",98},{"required",130},{"missing_requirements",json::array({"Math 4","Science 3","Foreign Language 2"})},{"status","at-risk"}}
            })}
        }.dump(), "application/json");
    });

    svr.Post("/api/v1/registrar/term-close", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            if (!body.contains("reason")) { res.status = 400; return; }
            res.set_content(json{{"status","success"},{"message","Term grades locked. No further edits allowed without override."},{"term","Fall 2025"},{"locked_at","2026-02-22T23:00:00Z"},{"audit_log_id","audit-term-1"}}.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    static json master_schedule = json::array({
        {{"id","ms-1"},{"period",1},{"day","Monday"},{"course","Advanced Calculus"},{"teacher","John Smith"},{"room","302A"},{"grade","10"},{"section","A"},{"students",32}},
        {{"id","ms-2"},{"period",2},{"day","Monday"},{"course","AP Physics"},{"teacher","Sarah Connor"},{"room","Lab 1"},{"grade","11"},{"section","A"},{"students",28}},
        {{"id","ms-3"},{"period",1},{"day","Tuesday"},{"course","English Lit"},{"teacher","Emily Bronte"},{"room","105"},{"grade","10"},{"section","B"},{"students",30}},
        {{"id","ms-4"},{"period",3},{"day","Wednesday"},{"course","World History"},{"teacher","Marcus Aurelius"},{"room","201"},{"grade","9"},{"section","A"},{"students",35}}
    });

    svr.Get("/api/v1/registrar/master-schedule", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(master_schedule.dump(), "application/json");
    });

    svr.Post("/api/v1/registrar/master-schedule", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            body["id"] = "ms-" + std::to_string(master_schedule.size() + 1);
            master_schedule.push_back(body);
            res.status = 201;
            res.set_content(body.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    svr.Get("/api/v1/registrar/gpa-recalc", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{{"status","completed"},{"students_recalculated",487},{"changes",12},{"timestamp","2026-02-22T23:00:00Z"}}.dump(), "application/json");
    });

    // ==========================================================
    // 2. BURSAR (Finance Director) — 8 endpoints
    // ==========================================================
    svr.Get("/api/v1/bursar/ledgers", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"family_id","fam-10"},{"parent_name","David Johnson"},{"balance",1250.00},{"status","overdue"},{"last_payment","2026-01-15"},{"children",json::array({"Alice Johnson"})},{"payment_plan",false}},
            {{"family_id","fam-11"},{"parent_name","Susan Miller"},{"balance",0.00},{"status","current"},{"last_payment","2026-02-01"},{"children",json::array({"Bob Miller"})},{"payment_plan",false}},
            {{"family_id","fam-12"},{"parent_name","James Davis"},{"balance",3200.00},{"status","overdue"},{"last_payment","2025-12-15"},{"children",json::array({"Charlie Davis","Diana Davis"})},{"payment_plan",true}}
        }).dump(), "application/json");
    });

    svr.Post("/api/v1/bursar/invoices/bulk", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.status = 201;
        res.set_content(json{{"status","success"},{"invoices_generated",450},{"total_amount",850000.00},{"audit_log_id","audit-bulk-inv-1"}}.dump(), "application/json");
    });

    svr.Get("/api/v1/bursar/tax-forms", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"form_id","tax-2025-fam-10"},{"type","1098-T"},{"year",2025},{"family","Johnson"},{"tuition_paid",18500.00},{"scholarships",2000.00},{"status","ready"}},
            {{"form_id","tax-2025-fam-11"},{"type","1098-T"},{"year",2025},{"family","Miller"},{"tuition_paid",18500.00},{"scholarships",0.00},{"status","ready"}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/bursar/aging-report", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{
            {"current",125000.00},{"days_30",45000.00},{"days_60",18000.00},{"days_90",8500.00},{"over_90",3500.00},
            {"total_outstanding",200000.00},
            {"families_with_balance",42},
            {"collection_rate",87.5}
        }.dump(), "application/json");
    });

    static json scholarships = json::array({
        {{"id","sch-1"},{"student_name","Alice Johnson"},{"type","Merit"},{"amount",5000.00},{"term","2025-2026"},{"status","active"}},
        {{"id","sch-2"},{"student_name","Frank Wilson"},{"type","Need-Based"},{"amount",8000.00},{"term","2025-2026"},{"status","active"}}
    });

    svr.Get("/api/v1/bursar/scholarships", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(scholarships.dump(), "application/json");
    });

    svr.Post("/api/v1/bursar/scholarships", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            body["id"] = "sch-" + std::to_string(scholarships.size() + 1);
            body["status"] = "active";
            scholarships.push_back(body);
            res.status = 201;
            res.set_content(body.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    static json payment_plans = json::array({
        {{"id","pp-1"},{"family","Davis"},{"total_balance",3200.00},{"monthly_payment",400.00},{"installments_remaining",8},{"next_due","2026-03-01"},{"status","active"}}
    });

    svr.Get("/api/v1/bursar/payment-plans", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(payment_plans.dump(), "application/json");
    });

    svr.Post("/api/v1/bursar/payment-plans", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            body["id"] = "pp-" + std::to_string(payment_plans.size() + 1);
            body["status"] = "active";
            payment_plans.push_back(body);
            res.status = 201;
            res.set_content(body.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    // ==========================================================
    // 3. SCHOOL NURSE — 8 endpoints
    // ==========================================================
    static json clinic_log = json::array({
        {{"log_id","log-1"},{"student_name","Alice Johnson"},{"student_id","stu-101"},{"time","10:15 AM"},{"date","2026-02-22"},{"reason","Headache"},{"action","Rest 15m, Tylenol given, Back to class"},{"follow_up",false}},
        {{"log_id","log-2"},{"student_name","Bob Miller"},{"student_id","stu-102"},{"time","11:30 AM"},{"date","2026-02-22"},{"reason","Scraped knee"},{"action","Cleaned, bandaged, ice applied"},{"follow_up",false}}
    });

    svr.Get("/api/v1/nurse/clinic-log", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(clinic_log.dump(), "application/json");
    });

    svr.Post("/api/v1/nurse/clinic-log", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            body["log_id"] = "log-" + std::to_string(clinic_log.size() + 1);
            body["date"] = "2026-02-22";
            clinic_log.push_back(body);
            res.status = 201;
            res.set_content(body.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    svr.Get("/api/v1/nurse/medications", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","med-1"},{"student_name","Charlie Davis"},{"student_id","stu-103"},{"medication","Albuterol Inhaler"},{"dosage","2 puffs"},{"schedule","As needed"},{"route","Inhalation"},{"prescriber","Dr. House"},{"inventory",1},{"last_dispensed","2026-02-20T14:00:00Z"}},
            {{"id","med-2"},{"student_name","Diana Prince"},{"student_id","stu-104"},{"medication","Adderall 10mg"},{"dosage","10mg tablet"},{"schedule","12:00 PM Daily"},{"route","Oral"},{"prescriber","Dr. Grey"},{"inventory",14},{"last_dispensed","2026-02-22T12:00:00Z"}}
        }).dump(), "application/json");
    });

    svr.Post("/api/v1/nurse/medical-alerts", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.status = 201;
        res.set_content(json{{"status","success"},{"message","Medical alert pushed to 12 teachers"},{"students_affected",1}}.dump(), "application/json");
    });

    svr.Get("/api/v1/nurse/immunizations", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{
            {"total_students",487},{"fully_compliant",465},{"non_compliant",15},{"exemptions",7},
            {"vaccines", json::array({
                {{"name","Tdap"},{"compliant_pct",98.2}},
                {{"name","MMR"},{"compliant_pct",97.5}},
                {{"name","Varicella"},{"compliant_pct",96.8}},
                {{"name","Flu (Current Season)"},{"compliant_pct",62.4}},
                {{"name","Hepatitis B"},{"compliant_pct",99.1}}
            })}
        }.dump(), "application/json");
    });

    svr.Post("/api/v1/nurse/immunizations", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            res.status = 201;
            res.set_content(json{{"status","success"},{"message","Immunization record updated"},{"student_id",body.value("student_id","unknown")}}.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    svr.Get("/api/v1/nurse/conditions", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"student_id","stu-101"},{"student_name","Alice Johnson"},{"condition","Asthma"},{"severity","Moderate"},{"action_plan","Inhaler in nurse's office, avoid PE in cold weather"}},
            {{"student_id","stu-102"},{"student_name","Bob Miller"},{"condition","ADHD"},{"severity","Mild"},{"action_plan","Medication at noon, frequent breaks"}},
            {{"student_id","stu-105"},{"student_name","Eve Smith"},{"condition","Type 1 Diabetes"},{"severity","Requires monitoring"},{"action_plan","Blood sugar check before lunch, insulin pen in clinic"}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/nurse/allergy-alerts", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"student_id","stu-101"},{"student_name","Alice Johnson"},{"allergies",json::array({"Peanuts","Penicillin"})},{"severity","Severe - Epipen required"},{"epipen_location","Nurse's Office + Classroom 302A"}},
            {{"student_id","stu-106"},{"student_name","Grace Lee"},{"allergies",json::array({"Shellfish","Latex"})},{"severity","Moderate"},{"epipen_location","Nurse's Office"}}
        }).dump(), "application/json");
    });

    // ==========================================================
    // 4. COUNSELOR (Special Ed Coordinator) — 9 endpoints
    // ==========================================================
    static json counselor_ieps = json::array({
        {{"iep_id","iep-1"},{"student_name","Bob Miller"},{"student_id","stu-102"},{"status","active"},{"type","IEP"},{"review_date","2026-05-10"},{"case_manager","Dave Counselor"},{"accommodations",json::array({"50% Extra Time","Quiet Testing Room"})}},
        {{"iep_id","iep-2"},{"student_name","Eve Smith"},{"student_id","stu-105"},{"status","draft"},{"type","504"},{"review_date","2026-03-01"},{"case_manager","Dave Counselor"},{"accommodations",json::array({"Preferential Seating"})}}
    });

    svr.Get("/api/v1/counselor/ieps", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(counselor_ieps.dump(), "application/json");
    });

    svr.Post("/api/v1/counselor/ieps", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            body["iep_id"] = "iep-" + std::to_string(counselor_ieps.size() + 1);
            body["status"] = "draft";
            counselor_ieps.push_back(body);
            res.status = 201;
            res.set_content(body.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    svr.Patch(R"(/api/v1/counselor/ieps/([^/]+))", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            body["iep_id"] = req.matches[1].str();
            res.set_content(json{{"status","success"},{"updated",body}}.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    static json plans_504 = json::array({
        {{"id","504-1"},{"student_name","Eve Smith"},{"student_id","stu-105"},{"disability","ADHD"},{"accommodations",json::array({"Extended Time","Movement Breaks","Preferential Seating"})},{"status","active"},{"review_date","2026-04-15"}}
    });

    svr.Get("/api/v1/counselor/504s", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(plans_504.dump(), "application/json");
    });

    svr.Post("/api/v1/counselor/504s", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            body["id"] = "504-" + std::to_string(plans_504.size() + 1);
            body["status"] = "draft";
            plans_504.push_back(body);
            res.status = 201;
            res.set_content(body.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    static json counselor_sessions = json::array({
        {{"session_id","ses-1"},{"student_name","Alice Johnson"},{"student_id","stu-101"},{"date","2026-02-21"},{"type","College Guidance"},{"duration_min",45},{"notes_secured",true},{"follow_up_date","2026-03-07"}}
    });

    svr.Get("/api/v1/counselor/sessions", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(counselor_sessions.dump(), "application/json");
    });

    svr.Post("/api/v1/counselor/sessions", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            body["session_id"] = "ses-" + std::to_string(counselor_sessions.size() + 1);
            body["notes_secured"] = true;
            counselor_sessions.push_back(body);
            res.status = 201;
            res.set_content(body.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    svr.Get("/api/v1/counselor/college-pipeline", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"student_id","stu-101"},{"name","Alice Johnson"},{"target_colleges",json::array({"MIT","Stanford","CalTech"})},{"sat_score",1480},{"applications_submitted",3},{"essays_complete",true},{"counselor_rec","submitted"},{"status","awaiting_decisions"}},
            {{"student_id","stu-103"},{"name","Charlie Davis"},{"target_colleges",json::array({"State U","Community College"})},{"sat_score",1120},{"applications_submitted",2},{"essays_complete",true},{"counselor_rec","in_progress"},{"status","applying"}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/counselor/referrals", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","ref-1"},{"student_name","Bob Miller"},{"referred_by","John Smith (Teacher)"},{"reason","Behavioral concerns + declining grades"},{"date","2026-02-18"},{"status","pending_review"},{"priority","high"}},
            {{"id","ref-2"},{"student_name","Grace Lee"},{"referred_by","Ms. Johnson (Teacher)"},{"reason","Anxiety symptoms, frequent absences"},{"date","2026-02-20"},{"status","scheduled"},{"appointment_date","2026-02-25"},{"priority","medium"}}
        }).dump(), "application/json");
    });

    // ==========================================================
    // 5. TRANSPORT MANAGER — 6 endpoints
    // ==========================================================
    static json transport_routes = json::array({
        {{"route_id","r-1"},{"name","North Route 1A"},{"driver","Mike Wheeler"},{"vehicle","Bus 42"},{"capacity",45},{"students_assigned",38},{"stops",json::array({"Oak St","Elm Ave","Main Blvd","School"})},{"morning_depart","7:15 AM"},{"afternoon_depart","3:15 PM"},{"status","on-time"}},
        {{"route_id","r-2"},{"name","South Route 2B"},{"driver","Jim Hopper"},{"vehicle","Bus 17"},{"capacity",45},{"students_assigned",42},{"stops",json::array({"Pine Rd","Cedar Ln","Maple Dr","School"})},{"morning_depart","7:00 AM"},{"afternoon_depart","3:15 PM"},{"status","delayed"},{"delay_mins",15}}
    });

    svr.Get("/api/v1/transport/routes", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(transport_routes.dump(), "application/json");
    });

    svr.Post("/api/v1/transport/routes", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            body["route_id"] = "r-" + std::to_string(transport_routes.size() + 1);
            body["status"] = "on-time";
            transport_routes.push_back(body);
            res.status = 201;
            res.set_content(body.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    svr.Get("/api/v1/transport/gps", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"vehicle","Bus 42"},{"route","North Route 1A"},{"lat",33.6844},{"lng",-117.8265},{"speed_mph",25},{"last_updated","2026-02-22T07:45:00Z"},{"next_stop","Elm Ave"},{"eta_school","8:05 AM"}},
            {{"vehicle","Bus 17"},{"route","South Route 2B"},{"lat",33.7010},{"lng",-117.8350},{"speed_mph",0},{"last_updated","2026-02-22T07:42:00Z"},{"next_stop","Cedar Ln"},{"eta_school","8:20 AM"},{"delay_reason","Traffic on I-5"}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/transport/manifests", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"route_id","r-1"},{"route_name","North Route 1A"},{"students",json::array({
                {{"student_id","stu-101"},{"name","Alice Johnson"},{"stop","Oak St"},{"parent_phone","555-0101"}},
                {{"student_id","stu-103"},{"name","Charlie Davis"},{"stop","Elm Ave"},{"parent_phone","555-0303"}}
            })}},
            {{"route_id","r-2"},{"route_name","South Route 2B"},{"students",json::array({
                {{"student_id","stu-102"},{"name","Bob Miller"},{"stop","Pine Rd"},{"parent_phone","555-0202"}}
            })}}
        }).dump(), "application/json");
    });

    svr.Post("/api/v1/transport/alerts", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.status = 201;
        res.set_content(json{{"status","success"},{"message","Delay alert sent to 45 parents on Route 2B"},{"channels_used",json::array({"whatsapp","sms"})}}.dump(), "application/json");
    });

    svr.Post("/api/v1/transport/delay-alert", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            res.status = 201;
            res.set_content(json{{"status","success"},{"route",body.value("route_id","r-2")},{"parents_notified",42},{"message","Delay notification sent via WhatsApp and SMS"}}.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    // ==========================================================
    // 6. HR / STAFF MANAGER — 7 endpoints
    // ==========================================================
    static json hr_staff = json::array({
        {{"id","stf-1"},{"name","Sarah Connor"},{"email","sconnor@school.edu"},{"role","teacher"},{"department","Science"},{"hire_date","2018-08-15"},{"status","active"},{"certifications",2}},
        {{"id","stf-2"},{"name","John Smith"},{"email","jsmith@school.edu"},{"role","teacher"},{"department","Mathematics"},{"hire_date","2015-01-10"},{"status","active"},{"certifications",3}},
        {{"id","stf-3"},{"name","Emily Bronte"},{"email","ebronte@school.edu"},{"role","teacher"},{"department","English"},{"hire_date","2020-06-01"},{"status","active"},{"certifications",1}}
    });

    svr.Get("/api/v1/hr/staff", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(hr_staff.dump(), "application/json");
    });

    svr.Post("/api/v1/hr/staff", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            body["id"] = "stf-" + std::to_string(hr_staff.size() + 1);
            body["status"] = "onboarding";
            hr_staff.push_back(body);
            res.status = 201;
            res.set_content(body.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    svr.Get("/api/v1/hr/certifications", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"staff_id","stf-1"},{"name","Sarah Connor"},{"cert","State Teaching License"},{"expires_at","2026-08-01"},{"status","valid"}},
            {{"staff_id","stf-2"},{"name","John Smith"},{"cert","CPR/First Aid"},{"expires_at","2026-02-28"},{"status","expiring_soon"}},
            {{"staff_id","stf-2"},{"name","John Smith"},{"cert","State Teaching License"},{"expires_at","2027-06-01"},{"status","valid"}},
            {{"staff_id","stf-3"},{"name","Emily Bronte"},{"cert","State Teaching License"},{"expires_at","2026-12-01"},{"status","valid"}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/hr/staff-attendance", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{
            {"date","2026-02-22"},{"total_staff",47},{"present",45},{"absent",1},{"on_leave",1},
            {"records", json::array({
                {{"staff_id","stf-1"},{"name","Sarah Connor"},{"status","present"},{"check_in","07:45 AM"}},
                {{"staff_id","stf-2"},{"name","John Smith"},{"status","present"},{"check_in","07:30 AM"}},
                {{"staff_id","stf-3"},{"name","Emily Bronte"},{"status","on_leave"},{"leave_type","sick"}}
            })}
        }.dump(), "application/json");
    });

    svr.Get("/api/v1/hr/substitutes", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"sub_id","sub-1"},{"name","Nancy Drew"},{"subject_pref","English, History"},{"available_today",true},{"rating",4.8},{"assignments_ytd",12}},
            {{"sub_id","sub-2"},{"name","Peter Parker"},{"subject_pref","Science, Math"},{"available_today",false},{"rating",4.5},{"assignments_ytd",8}}
        }).dump(), "application/json");
    });

    svr.Post("/api/v1/hr/substitutes/assign", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            res.status = 201;
            res.set_content(json{{"status","success"},{"substitute",body.value("substitute_id","sub-1")},{"covering_for",body.value("teacher_id","stf-3")},{"date",body.value("date","2026-02-22")},{"periods",body.value("periods",json::array())}}.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    svr.Get("/api/v1/hr/license-expiry", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"staff_id","stf-2"},{"name","John Smith"},{"cert","CPR/First Aid"},{"expires_at","2026-02-28"},{"days_remaining",6},{"severity","critical"}},
            {{"staff_id","stf-3"},{"name","Emily Bronte"},{"cert","State Teaching License"},{"expires_at","2026-12-01"},{"days_remaining",282},{"severity","ok"}}
        }).dump(), "application/json");
    });

    // ==========================================================
    // 7. ATTENDANCE CLERK — 5 endpoints
    // ==========================================================
    
    svr.Get("/api/v1/attendance-clerk/dashboard", [&mw, &db](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        
        std::string date = req.has_param("date") ? req.get_param_value("date") : db.current_timestamp().substr(0, 10);
        int school_id = AuthMiddleware::get_school_id(req);

        res.set_content(db.get_attendance_dashboard_data(date, school_id).dump(), "application/json");
    });

    svr.Get("/api/v1/attendance-clerk/reconciliations", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"class_id","cls-1"},{"class_name","Grade 10-A"},{"teacher","John Smith"},{"period",1},{"status","hardware_failed_manual_req"},{"unmarked_students",25},{"timestamp","2026-02-22T08:15:00Z"}},
            {{"class_id","cls-2"},{"class_name","Grade 10-B"},{"teacher","Sarah Connor"},{"period",2},{"status","completed"},{"unmarked_students",0},{"timestamp","2026-02-22T09:00:00Z"}}
        }).dump(), "application/json");
    });

    svr.Post("/api/v1/attendance-clerk/overrides", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            if (!body.contains("reason") || body["reason"].get<std::string>().empty()) {
                res.status = 400;
                res.set_content(json{{"error","Mandatory reason required for attendance override"}}.dump(), "application/json");
                return;
            }
            res.status = 201;
            res.set_content(json{{"status","success"},{"message","Attendance override audited and applied"},{"audit_log_id","audit-1002"}}.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    svr.Get("/api/v1/attendance-clerk/daily-summary", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{
            {"date","2026-02-22"},{"total_students",487},{"present",456},{"absent",21},{"late",8},{"excused",2},
            {"hardware_failures",1},{"manual_overrides_today",3},
            {"by_grade", json::array({
                {{"grade","9"},{"present",115},{"absent",5},{"rate",95.8}},
                {{"grade","10"},{"present",118},{"absent",7},{"rate",94.4}},
                {{"grade","11"},{"present",112},{"absent",5},{"rate",95.7}},
                {{"grade","12"},{"present",111},{"absent",4},{"rate",96.5}}
            })}
        }.dump(), "application/json");
    });

    svr.Post("/api/v1/attendance-clerk/bulk-override", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            if (!body.contains("reason") || body["reason"].get<std::string>().empty()) {
                res.status = 400;
                res.set_content(json{{"error","Mandatory reason required for bulk override"}}.dump(), "application/json");
                return;
            }
            int count = body.contains("student_ids") ? (int)body["student_ids"].size() : 0;
            res.status = 201;
            res.set_content(json{{"status","success"},{"students_updated",count},{"audit_log_id","audit-bulk-1003"}}.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    // ==========================================================
    // 8. LIBRARIAN — 6 endpoints
    // ==========================================================
    static json library_catalog = json::array({
        {{"book_id","bk-101"},{"title","To Kill a Mockingbird"},{"author","Harper Lee"},{"isbn","978-0061120084"},{"copies_total",5},{"copies_available",3},{"category","Fiction"},{"status","available"}},
        {{"book_id","bk-102"},{"title","1984"},{"author","George Orwell"},{"isbn","978-0451524935"},{"copies_total",4},{"copies_available",2},{"category","Fiction"},{"status","available"}},
        {{"book_id","bk-103"},{"title","Brief History of Time"},{"author","Stephen Hawking"},{"isbn","978-0553380163"},{"copies_total",3},{"copies_available",3},{"category","Science"},{"status","available"}}
    });

    svr.Get("/api/v1/librarian/circulation", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"checkout_id","co-1"},{"book_id","bk-101"},{"title","To Kill a Mockingbird"},{"student","Bob Miller"},{"student_id","stu-102"},{"checked_out","2026-02-10"},{"due_date","2026-03-01"},{"status","borrowed"},{"renewals",0}},
            {{"checkout_id","co-2"},{"book_id","bk-102"},{"title","1984"},{"student","Alice Johnson"},{"student_id","stu-101"},{"checked_out","2026-01-20"},{"due_date","2026-02-15"},{"status","overdue"},{"renewals",1},{"days_overdue",7}}
        }).dump(), "application/json");
    });

    svr.Post("/api/v1/librarian/checkout", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            res.status = 201;
            res.set_content(json{{"status","success"},{"checkout_id","co-new"},{"due_date","2026-03-22"},{"book",body.value("book_id","unknown")},{"student",body.value("student_id","unknown")}}.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    svr.Post("/api/v1/librarian/return", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            res.set_content(json{{"status","success"},{"checkout_id",body.value("checkout_id","co-1")},{"condition",body.value("condition","good")},{"fine",0.00}}.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    svr.Get("/api/v1/librarian/overdues", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"checkout_id","co-2"},{"book","1984"},{"student","Alice Johnson"},{"days_overdue",7},{"fine_accrued",1.75},{"notices_sent",2}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/librarian/reservations", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","res-1"},{"book_id","bk-101"},{"title","To Kill a Mockingbird"},{"student","Charlie Davis"},{"requested_at","2026-02-20"},{"position",1},{"status","pending"}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/librarian/digital-resources", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"id","dig-1"},{"title","Khan Academy Math Library"},{"type","interactive"},{"url","https://khanacademy.org"},{"category","Mathematics"},{"access","all_students"}},
            {{"id","dig-2"},{"title","JSTOR Academic Database"},{"type","database"},{"url","https://jstor.org"},{"category","Research"},{"access","grade_11_12"}},
            {{"id","dig-3"},{"title","Britannica School Edition"},{"type","encyclopedia"},{"url","https://school.eb.com"},{"category","Reference"},{"access","all_students"}}
        }).dump(), "application/json");
    });

    // ==========================================================
    // 9. CAFETERIA MANAGER — 5 endpoints
    // ==========================================================
    static json cafeteria_transactions = json::array({
        {{"transaction_id","txn-789"},{"student","Eve Smith"},{"student_id","stu-105"},{"item","Chicken Salad"},{"amount",4.50},{"wallet_balance",15.00},{"allergy_alert","Peanuts"},{"timestamp","2026-02-22T12:15:00Z"}},
        {{"transaction_id","txn-790"},{"student","Bob Miller"},{"student_id","stu-102"},{"item","Pizza Slice"},{"amount",3.00},{"wallet_balance",42.00},{"allergy_alert","None"},{"timestamp","2026-02-22T12:18:00Z"}}
    });

    svr.Get("/api/v1/cafeteria/pos", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(cafeteria_transactions.dump(), "application/json");
    });

    svr.Post("/api/v1/cafeteria/transaction", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            body["transaction_id"] = "txn-" + std::to_string(790 + cafeteria_transactions.size());
            body["timestamp"] = "2026-02-22T12:30:00Z";
            cafeteria_transactions.push_back(body);
            res.status = 201;
            res.set_content(body.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    svr.Get("/api/v1/cafeteria/menu", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{
            {"date","2026-02-22"},
            {"meals", json::array({
                {{"id","meal-1"},{"name","Chicken Salad"},{"price",4.50},{"category","entree"},{"calories",380},{"allergens",json::array({"Dairy"})},{"vegetarian",false}},
                {{"id","meal-2"},{"name","Pizza Slice (Cheese)"},{"price",3.00},{"category","entree"},{"calories",285},{"allergens",json::array({"Gluten","Dairy"})},{"vegetarian",true}},
                {{"id","meal-3"},{"name","Veggie Wrap"},{"price",4.00},{"category","entree"},{"calories",320},{"allergens",json::array({"Gluten"})},{"vegetarian",true}},
                {{"id","meal-4"},{"name","Apple Juice"},{"price",1.50},{"category","beverage"},{"calories",110},{"allergens",json::array()},{"vegetarian",true}},
                {{"id","meal-5"},{"name","Fresh Fruit Cup"},{"price",2.00},{"category","side"},{"calories",95},{"allergens",json::array()},{"vegetarian",true}}
            })}
        }.dump(), "application/json");
    });

    svr.Get("/api/v1/cafeteria/allergy-crosscheck", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"student_id","stu-101"},{"student_name","Alice Johnson"},{"allergies",json::array({"Peanuts"})},{"menu_conflicts",json::array()},{"safe_to_order",json::array({"Chicken Salad","Pizza Slice","Veggie Wrap"})}},
            {{"student_id","stu-106"},{"student_name","Grace Lee"},{"allergies",json::array({"Shellfish","Dairy"})},{"menu_conflicts",json::array({"Chicken Salad","Pizza Slice"})},{"safe_to_order",json::array({"Veggie Wrap","Fresh Fruit Cup"})}}
        }).dump(), "application/json");
    });

    svr.Get("/api/v1/cafeteria/wallet-balances", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json::array({
            {{"student_id","stu-101"},{"student_name","Alice Johnson"},{"balance",28.50},{"low_balance",false}},
            {{"student_id","stu-102"},{"student_name","Bob Miller"},{"balance",42.00},{"low_balance",false}},
            {{"student_id","stu-103"},{"student_name","Charlie Davis"},{"balance",3.50},{"low_balance",true}},
            {{"student_id","stu-105"},{"student_name","Eve Smith"},{"balance",15.00},{"low_balance",false}}
        }).dump(), "application/json");
    });
}

} // namespace sis
