#include "server.h"
#include "json.hpp"
#include <iostream>

using json = nlohmann::json;

namespace sis {

Server::Server(const ServerConfig& config) : config_(config) {}

Server::~Server() {
    stop();
}

bool Server::initialize() {
    // Initialize database
    db_ = std::make_unique<Database>(config_.db_path);
    if (!db_->initialize()) {
        std::cerr << "Failed to initialize database" << std::endl;
        return false;
    }

    // Initialize auth
    auth_ = std::make_unique<Auth>(config_.jwt_secret);

    // Initialize middleware
    middleware_ = std::make_unique<AuthMiddleware>(*auth_);

    // Initialize handlers
    auth_handler_ = std::make_unique<AuthHandler>(*db_, *auth_);
    student_handler_ = std::make_unique<StudentHandler>(*db_, *middleware_);
    course_handler_ = std::make_unique<CourseHandler>(*db_, *middleware_);
    grade_handler_ = std::make_unique<GradeHandler>(*db_, *middleware_);
    attendance_handler_ = std::make_unique<AttendanceHandler>(*db_, *middleware_);
    finance_handler_ = std::make_unique<FinanceHandler>(*db_, *middleware_);
    health_handler_ = std::make_unique<HealthHandler>(*db_, *middleware_);
    library_handler_ = std::make_unique<LibraryHandler>(*db_, *middleware_);
    notification_handler_ = std::make_unique<NotificationHandler>(*db_, *middleware_);
    lead_handler_ = std::make_unique<LeadHandler>(*db_, *middleware_);

    // Setup CORS and routes
    setup_cors();
    setup_routes();

    std::cout << "Server initialized successfully" << std::endl;
    return true;
}

void Server::setup_cors() {
    server_.set_pre_routing_handler([](const httplib::Request& req, httplib::Response& res) {
        res.set_header("Access-Control-Allow-Origin", "*");
        res.set_header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
        res.set_header("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Tenant-Subdomain, X-User-ID, X-User-Role");

        if (req.method == "OPTIONS") {
            res.status = 204;
            return httplib::Server::HandlerResponse::Handled;
        }
        return httplib::Server::HandlerResponse::Unhandled;
    });
}

void Server::setup_routes() {
    // Health check
    server_.Get("/health", [](const httplib::Request&, httplib::Response& res) {
        res.set_content(json{{"status", "ok"}, {"service", "SIS Backend (C++)"}}.dump(), "application/json");
    });

    // Auth routes (public)
    server_.Post("/api/v1/auth/login", [this](const httplib::Request& req, httplib::Response& res) {
        auth_handler_->login(req, res);
    });

    server_.Post("/api/v1/auth/register", [this](const httplib::Request& req, httplib::Response& res) {
        auth_handler_->register_user(req, res);
    });

    server_.Post("/api/v1/auth/refresh", [this](const httplib::Request& req, httplib::Response& res) {
        auth_handler_->refresh_token(req, res);
    });

    // Profile (authenticated)
    server_.Get("/api/v1/auth/profile", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        auth_handler_->get_profile(req, res);
    });

    // Student routes
    server_.Get("/api/v1/students", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        student_handler_->list(req, res);
    });

    server_.Get(R"(/api/v1/students/(\d+))", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        student_handler_->get(req, res);
    });

    server_.Post("/api/v1/students", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        student_handler_->create(req, res);
    });

    server_.Put(R"(/api/v1/students/(\d+))", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        student_handler_->update(req, res);
    });

    server_.Delete(R"(/api/v1/students/(\d+))", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        student_handler_->remove(req, res);
    });

    // Course routes
    server_.Get("/api/v1/courses", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        course_handler_->list(req, res);
    });

    server_.Get(R"(/api/v1/courses/(\d+))", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        course_handler_->get(req, res);
    });

    server_.Post("/api/v1/courses", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        course_handler_->create(req, res);
    });

    server_.Put(R"(/api/v1/courses/(\d+))", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        course_handler_->update(req, res);
    });

    server_.Post(R"(/api/v1/courses/(\d+)/enroll)", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        course_handler_->enroll(req, res);
    });

    server_.Post(R"(/api/v1/courses/(\d+)/unenroll)", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        course_handler_->unenroll(req, res);
    });

    server_.Get(R"(/api/v1/courses/(\d+)/students)", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        course_handler_->get_students(req, res);
    });

    // Gradebook routes
    server_.Get("/api/v1/grades", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        grade_handler_->list(req, res);
    });

    server_.Get(R"(/api/v1/grades/(\d+))", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        grade_handler_->get(req, res);
    });

    server_.Post("/api/v1/grades", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        grade_handler_->create(req, res);
    });

    server_.Put(R"(/api/v1/grades/(\d+))", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        grade_handler_->update(req, res);
    });

    server_.Delete(R"(/api/v1/grades/(\d+))", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        grade_handler_->remove(req, res);
    });

    server_.Get("/api/v1/grades/average", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        grade_handler_->student_average(req, res);
    });

    // Attendance routes
    server_.Get("/api/v1/attendance", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        attendance_handler_->list(req, res);
    });

    server_.Post("/api/v1/attendance", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        attendance_handler_->create(req, res);
    });

    server_.Put(R"(/api/v1/attendance/(\d+))", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        attendance_handler_->update(req, res);
    });

    // Schools routes (admin only)
    server_.Get("/api/v1/schools", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        auto schools = db_->list_schools();
        json arr = json::array();
        for (const auto& s : schools) {
            arr.push_back(s.to_json());
        }
        res.set_content(json{{"schools", arr}, {"total", arr.size()}}.dump(), "application/json");
    });

    server_.Post("/api/v1/schools", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        if (!middleware_->require_role(req, res, {Role::BUSINESS_OWNER})) return;
        try {
            auto body = json::parse(req.body);
            School school;
            school.name = body.value("name", "");
            school.slug = body.value("slug", "");
            school.address = body.value("address", "");
            school.phone = body.value("phone", "");
            school.email = body.value("email", "");
            school.subscription_tier = body.value("subscription_tier", "free");

            if (school.name.empty()) {
                res.status = 400;
                res.set_content(json{{"error", "School name is required"}}.dump(), "application/json");
                return;
            }

            if (db_->create_school(school)) {
                res.status = 201;
                res.set_content(json{{"school", school.to_json()}}.dump(), "application/json");
            } else {
                res.status = 500;
                res.set_content(json{{"error", "Failed to create school"}}.dump(), "application/json");
            }
        } catch (const json::exception&) {
            res.status = 400;
            res.set_content(json{{"error", "Invalid JSON body"}}.dump(), "application/json");
        }
    });

    // Finance routes
    server_.Get("/api/v1/invoices", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        finance_handler_->list_invoices(req, res);
    });

    server_.Get(R"(/api/v1/invoices/(\d+))", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        finance_handler_->get_invoice(req, res);
    });

    server_.Post("/api/v1/invoices", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        finance_handler_->create_invoice(req, res);
    });

    server_.Put(R"(/api/v1/invoices/(\d+))", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        finance_handler_->update_invoice(req, res);
    });

    server_.Get("/api/v1/payments", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        finance_handler_->list_payments(req, res);
    });

    server_.Post("/api/v1/payments", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        finance_handler_->create_payment(req, res);
    });

    // Health record routes
    server_.Get("/api/v1/health-records", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        health_handler_->list(req, res);
    });

    server_.Get(R"(/api/v1/health-records/(\d+))", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        health_handler_->get(req, res);
    });

    server_.Post("/api/v1/health-records", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        health_handler_->create(req, res);
    });

    server_.Put(R"(/api/v1/health-records/(\d+))", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        health_handler_->update(req, res);
    });

    // Library routes
    server_.Get("/api/v1/library/books", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        library_handler_->list_books(req, res);
    });

    server_.Get(R"(/api/v1/library/books/(\d+))", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        library_handler_->get_book(req, res);
    });

    server_.Post("/api/v1/library/books", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        library_handler_->create_book(req, res);
    });

    server_.Put(R"(/api/v1/library/books/(\d+))", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        library_handler_->update_book(req, res);
    });

    server_.Post("/api/v1/library/checkouts", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        library_handler_->checkout(req, res);
    });

    server_.Post(R"(/api/v1/library/checkouts/(\d+)/return)", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        library_handler_->return_book(req, res);
    });

    server_.Get("/api/v1/library/checkouts", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        library_handler_->list_checkouts(req, res);
    });

    // Notification routes
    server_.Get("/api/v1/notifications", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        notification_handler_->list(req, res);
    });

    server_.Post("/api/v1/notifications", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        notification_handler_->create(req, res);
    });

    server_.Put(R"(/api/v1/notifications/(\d+)/read)", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        notification_handler_->mark_read(req, res);
    });

    // Lead/Admissions routes
    server_.Get("/api/v1/leads", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        lead_handler_->list(req, res);
    });

    server_.Get(R"(/api/v1/leads/(\d+))", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        lead_handler_->get(req, res);
    });

    server_.Post("/api/v1/leads", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        lead_handler_->create(req, res);
    });

    server_.Put(R"(/api/v1/leads/(\d+))", [this](const httplib::Request& req, httplib::Response& res) {
        if (!middleware_->authenticate(req, res)) return;
        lead_handler_->update(req, res);
    });
}

void Server::run() {
    std::cout << "SIS Backend (C++) listening on " << config_.host << ":" << config_.port << std::endl;
    std::cout << "API Base: http://" << config_.host << ":" << config_.port << "/api/v1/" << std::endl;
    server_.listen(config_.host, config_.port);
}

void Server::stop() {
    server_.stop();
}

} // namespace sis
