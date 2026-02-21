#include "handlers/grade_handler.h"
#include "json.hpp"

using json = nlohmann::json;

namespace sis {

GradeHandler::GradeHandler(Database& db, AuthMiddleware& middleware)
    : db_(db), middleware_(middleware) {}

void GradeHandler::list(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.authenticate(req, res)) return;

    int user_id = AuthMiddleware::get_user_id(req);
    Role role = AuthMiddleware::get_user_role(req);

    try {
        int course_id = 0;
        int student_id = 0;

        if (req.has_param("course_id")) {
            course_id = std::stoi(req.get_param_value("course_id"));
        }
        if (req.has_param("student_id")) {
            student_id = std::stoi(req.get_param_value("student_id"));
        }

        // RBAC: students only see their own grades
        if (role == Role::STUDENT) {
            Student self = db_.get_student_by_user_id(user_id);
            if (self.id == 0) {
                res.status = 403;
                res.set_content(json{{"error", "Student record not found"}}.dump(), "application/json");
                return;
            }
            student_id = self.id;
        }

        std::vector<GradebookEntry> grades = db_.list_grades(course_id, student_id);

        json arr = json::array();
        for (const auto& g : grades) {
            arr.push_back(g.to_json());
        }

        res.set_content(json{{"grades", arr}}.dump(), "application/json");
    } catch (const std::exception& e) {
        res.status = 500;
        res.set_content(json{{"error", "Failed to list grades"}}.dump(), "application/json");
    }
}

void GradeHandler::get(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.authenticate(req, res)) return;

    int user_id = AuthMiddleware::get_user_id(req);
    Role role = AuthMiddleware::get_user_role(req);

    try {
        int id = std::stoi(req.matches[1].str());
        GradebookEntry grade = db_.get_grade_by_id(id);

        if (grade.id == 0) {
            res.status = 404;
            res.set_content(json{{"error", "Grade not found"}}.dump(), "application/json");
            return;
        }

        // RBAC: students can only see their own grades
        if (role == Role::STUDENT) {
            Student self = db_.get_student_by_user_id(user_id);
            if (self.id != grade.student_id) {
                res.status = 403;
                res.set_content(json{{"error", "Access denied"}}.dump(), "application/json");
                return;
            }
        }

        res.set_content(json{{"grade", grade.to_json()}}.dump(), "application/json");
    } catch (const std::invalid_argument&) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid grade ID"}}.dump(), "application/json");
    } catch (const std::exception& e) {
        res.status = 500;
        res.set_content(json{{"error", "Failed to get grade"}}.dump(), "application/json");
    }
}

void GradeHandler::create(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.authenticate(req, res)) return;
    if (!middleware_.require_role(req, res, {Role::TEACHER})) return;

    int user_id = AuthMiddleware::get_user_id(req);

    try {
        auto body = json::parse(req.body);

        GradebookEntry entry;
        entry.course_id = body.value("course_id", 0);
        entry.student_id = body.value("student_id", 0);
        entry.teacher_id = user_id;
        entry.assignment_name = body.value("assignment_name", "");
        entry.category = body.value("category", "");
        entry.score = body.value("score", 0.0);
        entry.max_score = body.value("max_score", 100.0);
        entry.weight = body.value("weight", 1.0);
        entry.comments = body.value("comments", "");

        if (entry.course_id == 0 || entry.student_id == 0 || entry.assignment_name.empty()) {
            res.status = 400;
            res.set_content(json{{"error", "course_id, student_id, and assignment_name are required"}}.dump(), "application/json");
            return;
        }

        if (!db_.create_grade(entry)) {
            res.status = 500;
            res.set_content(json{{"error", "Failed to create grade"}}.dump(), "application/json");
            return;
        }

        res.status = 201;
        res.set_content(json{{"grade", entry.to_json()}}.dump(), "application/json");
    } catch (const json::exception& e) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid JSON body"}}.dump(), "application/json");
    } catch (const std::exception& e) {
        res.status = 500;
        res.set_content(json{{"error", "Failed to create grade"}}.dump(), "application/json");
    }
}

void GradeHandler::update(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.authenticate(req, res)) return;
    if (!middleware_.require_role(req, res, {Role::TEACHER})) return;

    try {
        int id = std::stoi(req.matches[1].str());
        GradebookEntry entry = db_.get_grade_by_id(id);

        if (entry.id == 0) {
            res.status = 404;
            res.set_content(json{{"error", "Grade not found"}}.dump(), "application/json");
            return;
        }

        auto body = json::parse(req.body);

        if (body.contains("assignment_name")) entry.assignment_name = body["assignment_name"].get<std::string>();
        if (body.contains("category")) entry.category = body["category"].get<std::string>();
        if (body.contains("score")) entry.score = body["score"].get<double>();
        if (body.contains("max_score")) entry.max_score = body["max_score"].get<double>();
        if (body.contains("weight")) entry.weight = body["weight"].get<double>();
        if (body.contains("comments")) entry.comments = body["comments"].get<std::string>();

        if (!db_.update_grade(entry)) {
            res.status = 500;
            res.set_content(json{{"error", "Failed to update grade"}}.dump(), "application/json");
            return;
        }

        res.set_content(json{{"grade", entry.to_json()}}.dump(), "application/json");
    } catch (const json::exception& e) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid JSON body"}}.dump(), "application/json");
    } catch (const std::invalid_argument&) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid grade ID"}}.dump(), "application/json");
    } catch (const std::exception& e) {
        res.status = 500;
        res.set_content(json{{"error", "Failed to update grade"}}.dump(), "application/json");
    }
}

void GradeHandler::remove(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.authenticate(req, res)) return;
    if (!middleware_.require_role(req, res, {Role::TEACHER})) return;

    try {
        int id = std::stoi(req.matches[1].str());
        GradebookEntry entry = db_.get_grade_by_id(id);

        if (entry.id == 0) {
            res.status = 404;
            res.set_content(json{{"error", "Grade not found"}}.dump(), "application/json");
            return;
        }

        if (!db_.delete_grade(id)) {
            res.status = 500;
            res.set_content(json{{"error", "Failed to delete grade"}}.dump(), "application/json");
            return;
        }

        res.set_content(json{{"message", "Grade deleted"}}.dump(), "application/json");
    } catch (const std::invalid_argument&) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid grade ID"}}.dump(), "application/json");
    } catch (const std::exception& e) {
        res.status = 500;
        res.set_content(json{{"error", "Failed to delete grade"}}.dump(), "application/json");
    }
}

void GradeHandler::student_average(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.authenticate(req, res)) return;

    try {
        int student_id = 0;
        int course_id = 0;

        if (req.has_param("student_id")) {
            student_id = std::stoi(req.get_param_value("student_id"));
        }
        if (req.has_param("course_id")) {
            course_id = std::stoi(req.get_param_value("course_id"));
        }

        if (student_id == 0 || course_id == 0) {
            res.status = 400;
            res.set_content(json{{"error", "student_id and course_id are required"}}.dump(), "application/json");
            return;
        }

        // RBAC: students can only see their own average
        Role role = AuthMiddleware::get_user_role(req);
        if (role == Role::STUDENT) {
            int user_id = AuthMiddleware::get_user_id(req);
            Student self = db_.get_student_by_user_id(user_id);
            if (self.id != student_id) {
                res.status = 403;
                res.set_content(json{{"error", "Access denied"}}.dump(), "application/json");
                return;
            }
        }

        double average = db_.calculate_student_average(student_id, course_id);

        json response = {
            {"student_id", student_id},
            {"course_id", course_id},
            {"average", average}
        };

        res.set_content(response.dump(), "application/json");
    } catch (const std::exception& e) {
        res.status = 500;
        res.set_content(json{{"error", "Failed to calculate average"}}.dump(), "application/json");
    }
}

} // namespace sis
