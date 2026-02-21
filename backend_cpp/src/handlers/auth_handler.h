#pragma once

#include "httplib.h"
#include "database.h"
#include "auth.h"

namespace sis {

class AuthHandler {
public:
    AuthHandler(Database& db, Auth& auth);

    void login(const httplib::Request& req, httplib::Response& res);
    void register_user(const httplib::Request& req, httplib::Response& res);
    void refresh_token(const httplib::Request& req, httplib::Response& res);
    void get_profile(const httplib::Request& req, httplib::Response& res);

private:
    Database& db_;
    Auth& auth_;
};

} // namespace sis
