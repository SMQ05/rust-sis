#pragma once

#include "httplib.h"
#include "database.h"
#include "middleware/auth_middleware.h"

namespace sis {

class GradeHandler {
public:
    GradeHandler(Database& db, AuthMiddleware& middleware);

    void list(const httplib::Request& req, httplib::Response& res);
    void get(const httplib::Request& req, httplib::Response& res);
    void create(const httplib::Request& req, httplib::Response& res);
    void update(const httplib::Request& req, httplib::Response& res);
    void remove(const httplib::Request& req, httplib::Response& res);
    void student_average(const httplib::Request& req, httplib::Response& res);

private:
    Database& db_;
    AuthMiddleware& middleware_;
};

} // namespace sis
