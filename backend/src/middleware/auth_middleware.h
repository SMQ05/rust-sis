#pragma once

#include <string>
#include <functional>
#include "httplib.h"
#include "auth.h"
#include "models.h"

namespace sis {

// Context keys stored in request headers (internal use)
const std::string HEADER_USER_ID = "X-User-Id";
const std::string HEADER_USER_ROLE = "X-User-Role";
const std::string HEADER_SCHOOL_ID = "X-School-Id";

class AuthMiddleware {
public:
    explicit AuthMiddleware(Auth& auth);

    // Returns true if authenticated, sets user info in response headers for handlers
    bool authenticate(const httplib::Request& req, httplib::Response& res);

    // Role-based access check
    bool require_role(const httplib::Request& req, httplib::Response& res,
                      const std::vector<Role>& allowed_roles);

    // Extract user info from authenticated request
    static int get_user_id(const httplib::Request& req);
    static Role get_user_role(const httplib::Request& req);
    static int get_school_id(const httplib::Request& req);

private:
    Auth& auth_;
};

} // namespace sis
