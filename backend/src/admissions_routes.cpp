#include "role_routes.h"
#include "json.hpp"
using json = nlohmann::json;

namespace sis {

static json build_applications() {
    json apps = json::array();

    json a1;
    a1["id"] = "app-101";
    a1["student_first_name"] = "Zara";
    a1["student_last_name"] = "Khan";
    a1["parent_name"] = "Ahmed Khan";
    a1["parent_email"] = "ahmed.khan@email.com";
    a1["parent_phone"] = "+1-555-0401";
    a1["grade_applying"] = "Grade 6";
    a1["previous_school"] = "Sunrise Academy";
    a1["source"] = "website";
    a1["stage"] = "review";
    a1["priority"] = "high";
    a1["applied_at"] = "2026-02-15T10:00:00Z";
    a1["updated_at"] = "2026-02-20T14:00:00Z";
    a1["assigned_to"] = "registrar-1";
    a1["documents_complete"] = true;
    a1["fee_paid"] = true;
    a1["notes"] = "Strong academic record - recommend fast-track";
    apps.push_back(a1);

    json a2;
    a2["id"] = "app-102";
    a2["student_first_name"] = "Liam";
    a2["student_last_name"] = "O'Connor";
    a2["parent_name"] = "Siobhan O'Connor";
    a2["parent_email"] = "siobhan@email.com";
    a2["parent_phone"] = "+1-555-0402";
    a2["grade_applying"] = "Grade 9";
    a2["previous_school"] = "St. Patrick's School";
    a2["source"] = "referral";
    a2["stage"] = "submitted";
    a2["priority"] = "medium";
    a2["applied_at"] = "2026-02-18T08:30:00Z";
    a2["updated_at"] = "2026-02-18T08:30:00Z";
    a2["assigned_to"] = "";
    a2["documents_complete"] = false;
    a2["fee_paid"] = false;
    a2["notes"] = "";
    apps.push_back(a2);

    json a3;
    a3["id"] = "app-103";
    a3["student_first_name"] = "Mei";
    a3["student_last_name"] = "Chen";
    a3["parent_name"] = "Wei Chen";
    a3["parent_email"] = "wei.chen@email.com";
    a3["parent_phone"] = "+1-555-0403";
    a3["grade_applying"] = "Grade 10";
    a3["previous_school"] = "Shanghai International School";
    a3["source"] = "event";
    a3["stage"] = "interview";
    a3["priority"] = "high";
    a3["applied_at"] = "2026-02-10T12:00:00Z";
    a3["updated_at"] = "2026-02-21T09:00:00Z";
    a3["assigned_to"] = "registrar-1";
    a3["documents_complete"] = true;
    a3["fee_paid"] = true;
    a3["notes"] = "International transfer - needs transcript evaluation";
    apps.push_back(a3);

    json a4;
    a4["id"] = "app-104";
    a4["student_first_name"] = "Aiden";
    a4["student_last_name"] = "Williams";
    a4["parent_name"] = "Marcus Williams";
    a4["parent_email"] = "marcus.w@email.com";
    a4["parent_phone"] = "+1-555-0404";
    a4["grade_applying"] = "Grade 1";
    a4["previous_school"] = "N/A (Kindergarten)";
    a4["source"] = "walk_in";
    a4["stage"] = "accepted";
    a4["priority"] = "low";
    a4["applied_at"] = "2026-01-20T15:00:00Z";
    a4["updated_at"] = "2026-02-22T11:00:00Z";
    a4["assigned_to"] = "admin-1";
    a4["documents_complete"] = true;
    a4["fee_paid"] = true;
    a4["notes"] = "Sibling already enrolled (Grade 3)";
    apps.push_back(a4);

    json a5;
    a5["id"] = "app-105";
    a5["student_first_name"] = "Sofia";
    a5["student_last_name"] = "Rodriguez";
    a5["parent_name"] = "Maria Rodriguez";
    a5["parent_email"] = "maria.r@email.com";
    a5["parent_phone"] = "+1-555-0405";
    a5["grade_applying"] = "Grade 7";
    a5["previous_school"] = "Lincoln Middle School";
    a5["source"] = "advertisement";
    a5["stage"] = "enrolled";
    a5["priority"] = "medium";
    a5["applied_at"] = "2026-01-05T09:00:00Z";
    a5["updated_at"] = "2026-02-01T16:00:00Z";
    a5["assigned_to"] = "registrar-1";
    a5["documents_complete"] = true;
    a5["fee_paid"] = true;
    a5["notes"] = "Scholarship applicant - need-based aid approved";
    apps.push_back(a5);

    return apps;
}

static json build_documents() {
    json docs = json::array();
    docs.push_back(json{{"id","doc-1"},{"application_id","app-101"},{"type","birth_certificate"},{"filename","zara_birth_cert.pdf"},{"status","verified"},{"uploaded_at","2026-02-15"},{"verified_by","registrar-1"}});
    docs.push_back(json{{"id","doc-2"},{"application_id","app-101"},{"type","previous_report_card"},{"filename","zara_grades_2025.pdf"},{"status","verified"},{"uploaded_at","2026-02-15"},{"verified_by","registrar-1"}});
    docs.push_back(json{{"id","doc-3"},{"application_id","app-101"},{"type","immunization_record"},{"filename","zara_vaccines.pdf"},{"status","verified"},{"uploaded_at","2026-02-16"},{"verified_by","nurse-1"}});
    docs.push_back(json{{"id","doc-4"},{"application_id","app-102"},{"type","birth_certificate"},{"filename","liam_birth_cert.pdf"},{"status","pending"},{"uploaded_at","2026-02-18"},{"verified_by",""}});
    docs.push_back(json{{"id","doc-5"},{"application_id","app-103"},{"type","transcript"},{"filename","mei_transcript_SIS.pdf"},{"status","under_review"},{"uploaded_at","2026-02-11"},{"verified_by",""}});
    docs.push_back(json{{"id","doc-6"},{"application_id","app-103"},{"type","passport"},{"filename","mei_passport.pdf"},{"status","verified"},{"uploaded_at","2026-02-11"},{"verified_by","admin-1"}});
    return docs;
}

static json build_form_templates() {
    json forms = json::array();

    json f1;
    f1["id"] = "form-1";
    f1["name"] = "Standard Admission Application";
    f1["status"] = "active";
    f1["version"] = 3;
    f1["created_at"] = "2025-12-01";
    f1["fields"] = json::array({
        json{{"id","f-name"},{"type","text"},{"label","Student Full Name"},{"required",true},{"section","student_info"}},
        json{{"id","f-dob"},{"type","date"},{"label","Date of Birth"},{"required",true},{"section","student_info"}},
        json{{"id","f-grade"},{"type","select"},{"label","Grade Applying For"},{"required",true},{"section","student_info"},{"options",json::array({"K","1","2","3","4","5","6","7","8","9","10","11","12"})}},
        json{{"id","f-prev-school"},{"type","text"},{"label","Previous School"},{"required",false},{"section","student_info"}},
        json{{"id","f-parent-name"},{"type","text"},{"label","Parent/Guardian Name"},{"required",true},{"section","parent_info"}},
        json{{"id","f-parent-email"},{"type","email"},{"label","Parent Email"},{"required",true},{"section","parent_info"}},
        json{{"id","f-parent-phone"},{"type","phone"},{"label","Parent Phone"},{"required",true},{"section","parent_info"}},
        json{{"id","f-address"},{"type","textarea"},{"label","Home Address"},{"required",true},{"section","parent_info"}},
        json{{"id","f-allergies"},{"type","textarea"},{"label","Known Allergies"},{"required",false},{"section","medical"}},
        json{{"id","f-special-needs"},{"type","checkbox"},{"label","Has IEP/504 Plan"},{"required",false},{"section","medical"}},
        json{{"id","f-docs"},{"type","file"},{"label","Upload Documents"},{"required",false},{"section","documents"},{"accept",".pdf,.jpg,.png"}}
    });
    forms.push_back(f1);

    json f2;
    f2["id"] = "form-2";
    f2["name"] = "International Student Application";
    f2["status"] = "active";
    f2["version"] = 1;
    f2["created_at"] = "2026-01-15";
    f2["fields"] = json::array({
        json{{"id","f-name"},{"type","text"},{"label","Student Full Name"},{"required",true},{"section","student_info"}},
        json{{"id","f-passport"},{"type","text"},{"label","Passport Number"},{"required",true},{"section","student_info"}},
        json{{"id","f-nationality"},{"type","text"},{"label","Nationality"},{"required",true},{"section","student_info"}},
        json{{"id","f-visa"},{"type","select"},{"label","Visa Status"},{"required",true},{"section","student_info"},{"options",json::array({"F-1","J-1","Dependent","Other"})}},
        json{{"id","f-english-prof"},{"type","select"},{"label","English Proficiency"},{"required",true},{"section","academic"},{"options",json::array({"Native","Advanced","Intermediate","Beginner"})}}
    });
    forms.push_back(f2);

    return forms;
}

void setup_admissions_routes(httplib::Server& svr, AuthMiddleware& mw) {
    static json applications = build_applications();
    static json documents = build_documents();
    static json form_templates = build_form_templates();

    // ===== APPLICATION PIPELINE & KANBAN =====

    svr.Get("/api/v1/admissions/applications", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        auto stage_filter = req.get_param_value("stage");
        if (stage_filter.empty()) {
            res.set_content(applications.dump(), "application/json");
            return;
        }
        json filtered = json::array();
        for (auto& a : applications) {
            if (a["stage"] == stage_filter) filtered.push_back(a);
        }
        res.set_content(filtered.dump(), "application/json");
    });

    svr.Post("/api/v1/admissions/applications", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            body["id"] = "app-" + std::to_string(105 + (int)applications.size());
            body["stage"] = "submitted";
            body["applied_at"] = "2026-02-22T23:00:00Z";
            body["updated_at"] = "2026-02-22T23:00:00Z";
            body["documents_complete"] = false;
            body["fee_paid"] = false;
            applications.push_back(body);
            res.status = 201;
            res.set_content(body.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    svr.Get(R"(/api/v1/admissions/applications/([^/]+))", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        auto id = req.matches[1].str();
        for (auto& a : applications) {
            if (a["id"] == id) {
                res.set_content(a.dump(), "application/json");
                return;
            }
        }
        res.status = 404;
    });

    svr.Patch(R"(/api/v1/admissions/applications/([^/]+))", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto id = req.matches[1].str();
            auto body = json::parse(req.body);
            for (auto& a : applications) {
                if (a["id"] == id) {
                    a.merge_patch(body);
                    a["updated_at"] = "2026-02-22T23:00:00Z";
                    res.set_content(a.dump(), "application/json");
                    return;
                }
            }
            res.status = 404;
        } catch(...) { res.status = 400; }
    });

    // Kanban board data — counts per stage
    svr.Get("/api/v1/admissions/pipeline", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        // Kanban stages: submitted → review → interview → assessment → accepted → enrolled → waitlisted → rejected
        json stages = json::array({"submitted","review","interview","assessment","accepted","enrolled","waitlisted","rejected"});
        json pipeline = json::array();
        for (auto& stage : stages) {
            int count = 0;
            json stage_apps = json::array();
            for (auto& a : applications) {
                if (a["stage"] == stage) {
                    count++;
                    json card;
                    card["id"] = a["id"];
                    card["name"] = a["student_first_name"].get<std::string>() + " " + a["student_last_name"].get<std::string>();
                    card["grade"] = a["grade_applying"];
                    card["priority"] = a["priority"];
                    card["docs_complete"] = a["documents_complete"];
                    card["fee_paid"] = a["fee_paid"];
                    stage_apps.push_back(card);
                }
            }
            json col;
            col["stage"] = stage;
            col["count"] = count;
            col["applications"] = stage_apps;
            pipeline.push_back(col);
        }
        res.set_content(pipeline.dump(), "application/json");
    });

    // Funnel analytics
    svr.Get("/api/v1/admissions/funnel", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{
            {"period", "2025-2026"},
            {"total_inquiries", 120},
            {"total_applications", 85},
            {"total_interviews", 52},
            {"total_accepted", 38},
            {"total_enrolled", 30},
            {"total_rejected", 8},
            {"total_waitlisted", 5},
            {"total_withdrawn", 4},
            {"conversion_rates", {
                {"inquiry_to_application", 70.8},
                {"application_to_interview", 61.2},
                {"interview_to_accepted", 73.1},
                {"accepted_to_enrolled", 78.9}
            }},
            {"by_source", json::array({
                {{"source","website"},{"count",40},{"enrolled",12},{"rate",30.0}},
                {{"source","referral"},{"count",25},{"enrolled",10},{"rate",40.0}},
                {{"source","event"},{"count",20},{"enrolled",5},{"rate",25.0}},
                {{"source","advertisement"},{"count",15},{"enrolled",2},{"rate",13.3}},
                {{"source","walk_in"},{"count",5},{"enrolled",1},{"rate",20.0}}
            })},
            {"by_grade", json::array({
                {{"grade","K-2"},{"applications",18},{"enrolled",8}},
                {{"grade","3-5"},{"applications",22},{"enrolled",9}},
                {{"grade","6-8"},{"applications",25},{"enrolled",8}},
                {{"grade","9-12"},{"applications",20},{"enrolled",5}}
            })}
        }.dump(), "application/json");
    });

    // Enrollment trend analytics
    svr.Get("/api/v1/admissions/analytics", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        res.set_content(json{
            {"current_cycle", "2026-2027"},
            {"applications_this_month", 12},
            {"applications_last_month", 18},
            {"avg_processing_days", 14.2},
            {"slots_available", json::array({
                {{"grade","Grade 1"},{"capacity",30},{"enrolled",28},{"available",2}},
                {{"grade","Grade 6"},{"capacity",35},{"enrolled",25},{"available",10}},
                {{"grade","Grade 9"},{"capacity",40},{"enrolled",32},{"available",8}},
                {{"grade","Grade 10"},{"capacity",40},{"enrolled",38},{"available",2}}
            })},
            {"monthly_trend", json::array({5, 8, 12, 18, 22, 15, 10, 8, 25, 30, 20, 12})}
        }.dump(), "application/json");
    });

    // ===== DOCUMENT MANAGEMENT =====

    svr.Get(R"(/api/v1/admissions/applications/([^/]+)/documents)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        auto app_id = req.matches[1].str();
        json app_docs = json::array();
        for (auto& d : documents) {
            if (d["application_id"] == app_id) app_docs.push_back(d);
        }
        res.set_content(app_docs.dump(), "application/json");
    });

    svr.Post(R"(/api/v1/admissions/applications/([^/]+)/documents)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            body["id"] = "doc-" + std::to_string(documents.size() + 1);
            body["application_id"] = req.matches[1].str();
            body["status"] = "pending";
            body["uploaded_at"] = "2026-02-22";
            body["verified_by"] = "";
            documents.push_back(body);
            res.status = 201;
            res.set_content(body.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    svr.Patch(R"(/api/v1/admissions/documents/([^/]+)/verify)", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        auto doc_id = req.matches[1].str();
        for (auto& d : documents) {
            if (d["id"] == doc_id) {
                d["status"] = "verified";
                d["verified_by"] = "registrar-1";
                res.set_content(d.dump(), "application/json");
                return;
            }
        }
        res.status = 404;
    });

    // ===== FORM BUILDER =====

    svr.Get("/api/v1/admissions/forms", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        // Return overview (without full field definitions)
        json overview = json::array();
        for (auto& f : form_templates) {
            json o;
            o["id"] = f["id"];
            o["name"] = f["name"];
            o["status"] = f["status"];
            o["version"] = f["version"];
            o["field_count"] = f["fields"].size();
            o["created_at"] = f["created_at"];
            overview.push_back(o);
        }
        res.set_content(overview.dump(), "application/json");
    });

    svr.Post("/api/v1/admissions/forms", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            body["id"] = "form-" + std::to_string(form_templates.size() + 1);
            body["version"] = 1;
            body["status"] = "draft";
            body["created_at"] = "2026-02-22";
            form_templates.push_back(body);
            res.status = 201;
            res.set_content(body.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    svr.Get(R"(/api/v1/admissions/forms/([^/]+))", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        auto id = req.matches[1].str();
        for (auto& f : form_templates) {
            if (f["id"] == id) {
                res.set_content(f.dump(), "application/json");
                return;
            }
        }
        res.status = 404;
    });

    // ===== ENROLLMENT WIZARD =====

    static json enrollment_checklists = json::array({
        json{{"application_id","app-104"},{"student_name","Aiden Williams"},{"status","in_progress"},{"items",json::array({
            json{{"id","chk-1"},{"label","Application Fee Paid"},{"completed",true}},
            json{{"id","chk-2"},{"label","Documents Verified"},{"completed",true}},
            json{{"id","chk-3"},{"label","Medical Forms Submitted"},{"completed",true}},
            json{{"id","chk-4"},{"label","Parent Orientation Complete"},{"completed",false}},
            json{{"id","chk-5"},{"label","Uniform Order Placed"},{"completed",false}},
            json{{"id","chk-6"},{"label","Tuition Agreement Signed"},{"completed",true}},
            json{{"id","chk-7"},{"label","Class Assignment Confirmed"},{"completed",false}}
        })}}
    });

    svr.Post("/api/v1/admissions/enroll", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            auto app_id = body.value("application_id", "");
            // Move application to enrolled stage
            for (auto& a : applications) {
                if (a["id"] == app_id) {
                    a["stage"] = "enrolled";
                    a["updated_at"] = "2026-02-22T23:00:00Z";
                    break;
                }
            }
            res.status = 201;
            res.set_content(json{
                {"status","success"},
                {"message","Student enrolled successfully"},
                {"application_id",app_id},
                {"student_id","stu-new-" + app_id.substr(4)},
                {"next_steps",json::array({"Complete enrollment checklist","Assign to class","Send welcome packet"})}
            }.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    svr.Get(R"(/api/v1/admissions/enrollment-checklist/([^/]+))", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        auto app_id = req.matches[1].str();
        for (auto& c : enrollment_checklists) {
            if (c["application_id"] == app_id) {
                int total = c["items"].size();
                int done = 0;
                for (auto& item : c["items"]) {
                    if (item["completed"] == true) done++;
                }
                json result = c;
                result["progress"] = (total > 0) ? (done * 100 / total) : 0;
                result["completed_count"] = done;
                result["total_count"] = total;
                res.set_content(result.dump(), "application/json");
                return;
            }
        }
        res.status = 404;
    });

    svr.Patch(R"(/api/v1/admissions/enrollment-checklist/([^/]+))", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto app_id = req.matches[1].str();
            auto body = json::parse(req.body);
            for (auto& c : enrollment_checklists) {
                if (c["application_id"] == app_id) {
                    if (body.contains("item_id") && body.contains("completed")) {
                        for (auto& item : c["items"]) {
                            if (item["id"] == body["item_id"]) {
                                item["completed"] = body["completed"];
                                break;
                            }
                        }
                    }
                    res.set_content(c.dump(), "application/json");
                    return;
                }
            }
            res.status = 404;
        } catch(...) { res.status = 400; }
    });

    // ===== PAYMENTS =====

    static json payments = json::array({
        json{{"id","pay-1"},{"application_id","app-101"},{"type","application_fee"},{"amount",150.00},{"currency","USD"},{"status","completed"},{"method","credit_card"},{"paid_at","2026-02-15T10:30:00Z"},{"receipt_id","RCP-2026-0001"}},
        json{{"id","pay-2"},{"application_id","app-103"},{"type","application_fee"},{"amount",150.00},{"currency","USD"},{"status","completed"},{"method","paypal"},{"paid_at","2026-02-10T12:15:00Z"},{"receipt_id","RCP-2026-0002"}},
        json{{"id","pay-3"},{"application_id","app-104"},{"type","enrollment_deposit"},{"amount",500.00},{"currency","USD"},{"status","completed"},{"method","bank_transfer"},{"paid_at","2026-02-20T09:00:00Z"},{"receipt_id","RCP-2026-0003"}}
    });

    svr.Post("/api/v1/admissions/payments", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        try {
            auto body = json::parse(req.body);
            body["id"] = "pay-" + std::to_string(payments.size() + 1);
            body["status"] = "completed";
            body["paid_at"] = "2026-02-22T23:00:00Z";
            body["receipt_id"] = "RCP-2026-" + std::to_string(3 + (int)payments.size());
            payments.push_back(body);
            // Mark fee_paid on the application
            if (body.contains("application_id")) {
                for (auto& a : applications) {
                    if (a["id"] == body["application_id"]) {
                        a["fee_paid"] = true;
                        break;
                    }
                }
            }
            res.status = 201;
            res.set_content(body.dump(), "application/json");
        } catch(...) { res.status = 400; }
    });

    svr.Get(R"(/api/v1/admissions/payments/([^/]+))", [&mw](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        auto app_id = req.matches[1].str();
        json app_payments = json::array();
        for (auto& p : payments) {
            if (p["application_id"] == app_id) app_payments.push_back(p);
        }
        res.set_content(app_payments.dump(), "application/json");
    });
}

} // namespace sis
