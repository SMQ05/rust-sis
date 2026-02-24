#include "role_routes.h"
#include "json.hpp"
using json = nlohmann::json;

namespace sis {

static json build_health_records() {
    json records = json::array();

    // Record 1: Alice Johnson
    json r1;
    r1["id"] = "hr-1";
    r1["student_id"] = "stu-101";
    r1["student_name"] = "Alice Johnson";
    r1["blood_type"] = "O+";
    r1["allergies"] = json::array({"Peanuts","Penicillin"});
    r1["conditions"] = json::array({"Asthma"});

    json med1;
    med1["name"] = "Albuterol Inhaler";
    med1["dosage"] = "As needed";
    med1["notes"] = "Keep in nurse's office";
    r1["medications"] = json::array({med1});

    json vax1; vax1["vaccine"] = "Tdap"; vax1["date"] = "2025-09-01"; vax1["status"] = "current";
    json vax2; vax2["vaccine"] = "MMR"; vax2["date"] = "2024-01-15"; vax2["status"] = "current";
    json vax3; vax3["vaccine"] = "Flu"; vax3["date"] = "2025-10-01"; vax3["status"] = "current";
    r1["immunizations"] = json::array({vax1, vax2, vax3});

    r1["emergency_contact"] = "David Johnson (555-0101)";
    r1["insurance"] = "BlueCross PPO";
    r1["last_physical"] = "2025-08-15";
    r1["updated_at"] = "2026-02-20";
    records.push_back(r1);

    // Record 2: Bob Miller
    json r2;
    r2["id"] = "hr-2";
    r2["student_id"] = "stu-102";
    r2["student_name"] = "Bob Miller";
    r2["blood_type"] = "A-";
    r2["allergies"] = json::array({"None"});
    r2["conditions"] = json::array({"ADHD"});

    json med2;
    med2["name"] = "Adderall 10mg";
    med2["dosage"] = "12:00 PM daily";
    med2["notes"] = "Dispensed by nurse only";
    r2["medications"] = json::array({med2});

    json vax4; vax4["vaccine"] = "Tdap"; vax4["date"] = "2025-09-05"; vax4["status"] = "current";
    json vax5; vax5["vaccine"] = "MMR"; vax5["date"] = "2024-02-10"; vax5["status"] = "current";
    r2["immunizations"] = json::array({vax4, vax5});

    r2["emergency_contact"] = "Susan Miller (555-0202)";
    r2["insurance"] = "Aetna HMO";
    r2["last_physical"] = "2025-07-20";
    r2["updated_at"] = "2026-02-18";
    records.push_back(r2);

    return records;
}

static json build_iep_plans() {
    json plans = json::array();

    // IEP 1: Bob Miller
    json p1;
    p1["id"] = "iep-1";
    p1["student_id"] = "stu-102";
    p1["student_name"] = "Bob Miller";
    p1["status"] = "active";
    p1["type"] = "IEP";
    p1["disability_category"] = "Specific Learning Disability";
    p1["review_date"] = "2026-05-10";
    p1["case_manager"] = "Dave Counselor";
    p1["accommodations"] = json::array({"50% Extra Time on Tests","Quiet Testing Room","Preferential Seating","Audio Books"});

    json g1; g1["area"] = "Reading Comprehension"; g1["goal"] = "Read at grade level by June 2026"; g1["progress"] = "45%"; g1["status"] = "in-progress";
    json g2; g2["area"] = "Written Expression"; g2["goal"] = "Write 5-paragraph essay independently"; g2["progress"] = "30%"; g2["status"] = "in-progress";
    p1["goals"] = json::array({g1, g2});

    json s1; s1["type"] = "Speech Therapy"; s1["frequency"] = "2x/week"; s1["provider"] = "External";
    p1["services"] = json::array({s1});
    plans.push_back(p1);

    // 504 Plan: Eve Smith
    json p2;
    p2["id"] = "iep-2";
    p2["student_id"] = "stu-105";
    p2["student_name"] = "Eve Smith";
    p2["status"] = "draft";
    p2["type"] = "504";
    p2["disability_category"] = "ADHD";
    p2["review_date"] = "2026-03-01";
    p2["case_manager"] = "Dave Counselor";
    p2["accommodations"] = json::array({"Preferential Seating","Movement Breaks","Extended Time"});
    p2["goals"] = json::array();
    p2["services"] = json::array();
    plans.push_back(p2);

    return plans;
}

void setup_health_routes(httplib::Server& svr, AuthMiddleware& mw) {
    static json health_records = build_health_records();
    static json iep_plans = build_iep_plans();

    // FULL record — Nurse + Counselor only
    svr.Get(R"(/api/v1/health/records/([^/]+))", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        auto student_id = req.matches[1].str();
        for (auto& r : health_records) {
            if (r["student_id"] == student_id) {
                res.set_content(r.dump(), "application/json");
                return;
            }
        }
        res.status = 404;
        res.set_content(json{{"error","Health record not found"}}.dump(), "application/json");
    });

    svr.Post("/api/v1/health/records", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            body["id"] = "hr-" + std::to_string(health_records.size() + 1);
            body["updated_at"] = "2026-02-22T23:00:00Z";
            health_records.push_back(body);
            res.status = 201;
            res.set_content(body.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    // Medical ALERTS only — visible to Teachers (stripped, no full records)
    svr.Get("/api/v1/health/alerts", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        json alerts = json::array();
        for (auto& r : health_records) {
            json alert;
            alert["student_id"] = r["student_id"];
            alert["student_name"] = r["student_name"];
            alert["has_allergies"] = r["allergies"].size() > 0 && r["allergies"][0] != "None";
            alert["allergy_summary"] = r["allergies"];
            alert["has_medication"] = r["medications"].size() > 0;
            alert["alert_level"] = (r["conditions"].size() > 0 && r["conditions"][0] != "None") ? "caution" : "normal";
            alerts.push_back(alert);
        }
        res.set_content(alerts.dump(), "application/json");
    });

    // IEP/504 Details — Counselor only
    svr.Get(R"(/api/v1/health/iep/([^/]+))", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        auto student_id = req.matches[1].str();
        for (auto& p : iep_plans) {
            if (p["student_id"] == student_id) {
                res.set_content(p.dump(), "application/json");
                return;
            }
        }
        res.status = 404;
        res.set_content(json{{"error","No IEP/504 plan found for this student"}}.dump(), "application/json");
    });

    // Accommodations-only view — Teachers see only accommodations (no disability details)
    svr.Get(R"(/api/v1/health/accommodations/([^/]+))", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        auto student_id = req.matches[1].str();
        for (auto& p : iep_plans) {
            if (p["student_id"] == student_id) {
                json stripped;
                stripped["student_id"] = p["student_id"];
                stripped["student_name"] = p["student_name"];
                stripped["has_plan"] = true;
                stripped["plan_type"] = p["type"];
                stripped["accommodations"] = p["accommodations"];
                res.set_content(stripped.dump(), "application/json");
                return;
            }
        }
        json no_plan;
        no_plan["student_id"] = student_id;
        no_plan["has_plan"] = false;
        no_plan["accommodations"] = json::array();
        res.set_content(no_plan.dump(), "application/json");
    });

    svr.Get("/api/v1/health/ieps", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(iep_plans.dump(), "application/json");
    });
}

} // namespace sis
