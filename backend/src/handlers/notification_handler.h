#pragma once

#include "database.h"
#include "middleware/auth_middleware.h"
#include "httplib.h"

namespace sis {

class NotificationHandler {
public:
    NotificationHandler(Database& db, AuthMiddleware& middleware);

    void list(const httplib::Request& req, httplib::Response& res);
    void create(const httplib::Request& req, httplib::Response& res);
    void mark_read(const httplib::Request& req, httplib::Response& res);

private:
    Database& db_;
    AuthMiddleware& middleware_;
};

} // namespace sis
