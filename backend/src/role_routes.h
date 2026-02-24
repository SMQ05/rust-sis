#pragma once

#include "httplib.h"
#include "middleware/auth_middleware.h"

namespace sis {

class Database;

void setup_role_routes(httplib::Server& server, AuthMiddleware& middleware, Database& db);

// Per-role setup (implemented in separate .cpp files)
void setup_teacher_routes(httplib::Server& svr, AuthMiddleware& mw);
void setup_student_routes(httplib::Server& svr, AuthMiddleware& mw);
void setup_parent_routes(httplib::Server& svr, AuthMiddleware& mw);
void setup_institute_routes(httplib::Server& svr, AuthMiddleware& mw);
void setup_specialized_routes(httplib::Server& svr, AuthMiddleware& mw, Database& db);
void setup_support_routes(httplib::Server& svr, AuthMiddleware& mw);
void setup_audit_routes(httplib::Server& svr, AuthMiddleware& mw);
void setup_tenant_routes(httplib::Server& svr, AuthMiddleware& mw);
void setup_health_routes(httplib::Server& svr, AuthMiddleware& mw);
void setup_notification_routes(httplib::Server& svr, AuthMiddleware& mw);
void setup_edfi_routes(httplib::Server& svr, AuthMiddleware& mw);
void setup_admissions_routes(httplib::Server& svr, AuthMiddleware& mw);
void setup_library_routes(httplib::Server& svr, AuthMiddleware& mw, Database& db);
void setup_dashboard_routes(httplib::Server& svr, AuthMiddleware& mw, Database& db);

} // namespace sis
