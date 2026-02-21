#include "middleware/auth_middleware.h"
#include "json.hpp"
#include <algorithm>

using json = nlohmann::json;

namespace sis {

AuthMiddleware::AuthMiddleware(Auth& auth) : auth_(auth) {}

bool AuthMiddleware::authenticate(const httplib::Request& req, httplib::Response& res) {
    auto it = req.headers.find("Authorization");
    if (it == req.headers.end()) {
        res.status = 401;
        res.set_content(json{{"error", "Authorization header required"}}.dump(), "application/json");
        return false;
    }

    std::string auth_header = it->second;
    if (auth_header.substr(0, 7) != "Bearer ") {
        res.status = 401;
        res.set_content(json{{"error", "Invalid authorization format"}}.dump(), "application/json");
        return false;
    }

    std::string token = auth_header.substr(7);
    int user_id = 0;
    Role role;
    int school_id = 0;

    if (!auth_.validate_token(token, user_id, role, school_id)) {
        res.status = 401;
        res.set_content(json{{"error", "Invalid or expired token"}}.dump(), "application/json");
        return false;
    }

    // Store user info in request headers for downstream handlers
    // Note: We use const_cast because httplib::Request is const in handlers
    // In practice, we pass these via a different mechanism
    const_cast<httplib::Request&>(req).set_header(HEADER_USER_ID, std::to_string(user_id));
    const_cast<httplib::Request&>(req).set_header(HEADER_USER_ROLE, role_to_string(role));
    const_cast<httplib::Request&>(req).set_header(HEADER_SCHOOL_ID, std::to_string(school_id));

    return true;
}

bool AuthMiddleware::require_role(const httplib::Request& req, httplib::Response& res,
                                   const std::vector<Role>& allowed_roles) {
    Role user_role = get_user_role(req);
    for (const auto& role : allowed_roles) {
        if (user_role == role) return true;
    }

    res.status = 403;
    res.set_content(json{{"error", "Insufficient permissions"}}.dump(), "application/json");
    return false;
}

int AuthMiddleware::get_user_id(const httplib::Request& req) {
    auto it = req.headers.find(HEADER_USER_ID);
    if (it != req.headers.end()) {
        return std::stoi(it->second);
    }
    return 0;
}

Role AuthMiddleware::get_user_role(const httplib::Request& req) {
    auto it = req.headers.find(HEADER_USER_ROLE);
    if (it != req.headers.end()) {
        return string_to_role(it->second);
    }
    return Role::STUDENT;
}

int AuthMiddleware::get_school_id(const httplib::Request& req) {
    auto it = req.headers.find(HEADER_SCHOOL_ID);
    if (it != req.headers.end()) {
        return std::stoi(it->second);
    }
    return 0;
}

} // namespace sis
