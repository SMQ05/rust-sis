#pragma once

#include <string>
#include <memory>
#include "httplib.h"
#include "database.h"
#include "auth.h"
#include "middleware/auth_middleware.h"
#include "handlers/auth_handler.h"
#include "handlers/student_handler.h"
#include "handlers/course_handler.h"
#include "handlers/grade_handler.h"
#include "handlers/attendance_handler.h"
#include "handlers/finance_handler.h"
#include "handlers/health_handler.h"
#include "handlers/library_handler.h"
#include "handlers/notification_handler.h"
#include "handlers/lead_handler.h"

namespace sis {

struct ServerConfig {
    std::string host = "0.0.0.0";
    int port = 8080;
    std::string db_path = "sis.db";
    std::string jwt_secret = "sis-secret-key-change-in-production";
};

class Server {
public:
    explicit Server(const ServerConfig& config);
    ~Server();

    bool initialize();
    void run();
    void stop();

    // Expose for testing
    Database& get_database() { return *db_; }
    Auth& get_auth() { return *auth_; }
    httplib::Server& get_http_server() { return server_; }

private:
    ServerConfig config_;
    httplib::Server server_;
    std::unique_ptr<Database> db_;
    std::unique_ptr<Auth> auth_;
    std::unique_ptr<AuthMiddleware> middleware_;
    std::unique_ptr<AuthHandler> auth_handler_;
    std::unique_ptr<StudentHandler> student_handler_;
    std::unique_ptr<CourseHandler> course_handler_;
    std::unique_ptr<GradeHandler> grade_handler_;
    std::unique_ptr<AttendanceHandler> attendance_handler_;
    std::unique_ptr<FinanceHandler> finance_handler_;
    std::unique_ptr<HealthHandler> health_handler_;
    std::unique_ptr<LibraryHandler> library_handler_;
    std::unique_ptr<NotificationHandler> notification_handler_;
    std::unique_ptr<LeadHandler> lead_handler_;

    void setup_routes();
    void setup_cors();
};

} // namespace sis
