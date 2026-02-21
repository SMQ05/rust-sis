#include "handlers/auth_handler.h"
#include "json.hpp"
#include "middleware/auth_middleware.h"

using json = nlohmann::json;

namespace sis {

AuthHandler::AuthHandler(Database& db, Auth& auth) : db_(db), auth_(auth) {}

void AuthHandler::login(const httplib::Request& req, httplib::Response& res) {
    try {
        auto body = json::parse(req.body);
        std::string email = body.value("email", "");
        std::string password = body.value("password", "");

        if (email.empty() || password.empty()) {
            res.status = 400;
            res.set_content(json{{"error", "Email and password are required"}}.dump(), "application/json");
            return;
        }

        User user = db_.get_user_by_email(email);
        if (user.id == 0) {
            res.status = 401;
            res.set_content(json{{"error", "Invalid credentials"}}.dump(), "application/json");
            return;
        }

        if (!user.is_active) {
            res.status = 401;
            res.set_content(json{{"error", "Account is disabled"}}.dump(), "application/json");
            return;
        }

        if (!auth_.verify_password(password, user.password_hash)) {
            res.status = 401;
            res.set_content(json{{"error", "Invalid credentials"}}.dump(), "application/json");
            return;
        }

        std::string token = auth_.generate_token(user.id, user.role, user.school_id);

        json response = {
            {"token", token},
            {"user", user.to_json()}
        };

        res.set_content(response.dump(), "application/json");
    } catch (const json::exception& e) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid JSON body"}}.dump(), "application/json");
    }
}

void AuthHandler::register_user(const httplib::Request& req, httplib::Response& res) {
    try {
        auto body = json::parse(req.body);
        std::string email = body.value("email", "");
        std::string password = body.value("password", "");
        std::string first_name = body.value("first_name", "");
        std::string last_name = body.value("last_name", "");
        std::string role_str = body.value("role", "student");
        int school_id = body.value("school_id", 0);

        if (email.empty() || password.empty()) {
            res.status = 400;
            res.set_content(json{{"error", "Email and password are required"}}.dump(), "application/json");
            return;
        }

        if (password.length() < 8) {
            res.status = 400;
            res.set_content(json{{"error", "Password must be at least 8 characters"}}.dump(), "application/json");
            return;
        }

        // Check if email already exists
        User existing = db_.get_user_by_email(email);
        if (existing.id != 0) {
            res.status = 409;
            res.set_content(json{{"error", "Email already registered"}}.dump(), "application/json");
            return;
        }

        User user;
        user.email = email;
        user.password_hash = auth_.hash_password(password);
        user.first_name = first_name;
        user.last_name = last_name;
        user.role = string_to_role(role_str);
        user.school_id = school_id;

        if (!db_.create_user(user)) {
            res.status = 500;
            res.set_content(json{{"error", "Failed to create user"}}.dump(), "application/json");
            return;
        }

        std::string token = auth_.generate_token(user.id, user.role, user.school_id);

        res.status = 201;
        json response = {
            {"token", token},
            {"user", user.to_json()}
        };
        res.set_content(response.dump(), "application/json");
    } catch (const json::exception& e) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid JSON body"}}.dump(), "application/json");
    }
}

void AuthHandler::refresh_token(const httplib::Request& req, httplib::Response& res) {
    try {
        auto body = json::parse(req.body);
        std::string token = body.value("token", "");

        if (token.empty()) {
            res.status = 400;
            res.set_content(json{{"error", "Token is required"}}.dump(), "application/json");
            return;
        }

        int user_id = 0;
        Role role;
        int school_id = 0;

        if (!auth_.validate_token(token, user_id, role, school_id)) {
            res.status = 401;
            res.set_content(json{{"error", "Invalid or expired token"}}.dump(), "application/json");
            return;
        }

        std::string new_token = auth_.generate_token(user_id, role, school_id);
        res.set_content(json{{"token", new_token}}.dump(), "application/json");
    } catch (const json::exception& e) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid JSON body"}}.dump(), "application/json");
    }
}

void AuthHandler::get_profile(const httplib::Request& req, httplib::Response& res) {
    int user_id = AuthMiddleware::get_user_id(req);
    if (user_id == 0) {
        res.status = 401;
        res.set_content(json{{"error", "Not authenticated"}}.dump(), "application/json");
        return;
    }

    User user = db_.get_user_by_id(user_id);
    if (user.id == 0) {
        res.status = 404;
        res.set_content(json{{"error", "User not found"}}.dump(), "application/json");
        return;
    }

    res.set_content(json{{"user", user.to_json()}}.dump(), "application/json");
}

} // namespace sis
