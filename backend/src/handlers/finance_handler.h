#pragma once

#include "database.h"
#include "middleware/auth_middleware.h"
#include "httplib.h"

namespace sis {

class FinanceHandler {
public:
    FinanceHandler(Database& db, AuthMiddleware& middleware);

    void list_invoices(const httplib::Request& req, httplib::Response& res);
    void get_invoice(const httplib::Request& req, httplib::Response& res);
    void create_invoice(const httplib::Request& req, httplib::Response& res);
    void update_invoice(const httplib::Request& req, httplib::Response& res);
    void list_payments(const httplib::Request& req, httplib::Response& res);
    void create_payment(const httplib::Request& req, httplib::Response& res);

private:
    Database& db_;
    AuthMiddleware& middleware_;
};

} // namespace sis
