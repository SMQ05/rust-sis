#pragma once

#include "database.h"
#include "middleware/auth_middleware.h"
#include "httplib.h"

namespace sis {

class LibraryHandler {
public:
    LibraryHandler(Database& db, AuthMiddleware& middleware);

    void list_books(const httplib::Request& req, httplib::Response& res);
    void get_book(const httplib::Request& req, httplib::Response& res);
    void create_book(const httplib::Request& req, httplib::Response& res);
    void update_book(const httplib::Request& req, httplib::Response& res);
    void checkout(const httplib::Request& req, httplib::Response& res);
    void return_book(const httplib::Request& req, httplib::Response& res);
    void list_checkouts(const httplib::Request& req, httplib::Response& res);

private:
    Database& db_;
    AuthMiddleware& middleware_;
};

} // namespace sis
