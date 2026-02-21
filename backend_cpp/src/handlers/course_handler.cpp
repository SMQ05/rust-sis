#include "handlers/course_handler.h"
#include "json.hpp"

using json = nlohmann::json;

namespace sis {

CourseHandler::CourseHandler(Database& db, AuthMiddleware& middleware)
    : db_(db), middleware_(middleware) {}

void CourseHandler::list(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.authenticate(req, res)) return;

    try {
        int school_id = 0;
        if (req.has_param("school_id")) {
            school_id = std::stoi(req.get_param_value("school_id"));
        } else {
            school_id = AuthMiddleware::get_school_id(req);
        }

        std::vector<Course> courses = db_.list_courses(school_id);

        json arr = json::array();
        for (const auto& c : courses) {
            arr.push_back(c.to_json());
        }

        res.set_content(json{{"courses", arr}}.dump(), "application/json");
    } catch (const std::exception& e) {
        res.status = 500;
        res.set_content(json{{"error", "Failed to list courses"}}.dump(), "application/json");
    }
}

void CourseHandler::get(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.authenticate(req, res)) return;

    try {
        int id = std::stoi(req.matches[1].str());
        Course course = db_.get_course_by_id(id);

        if (course.id == 0) {
            res.status = 404;
            res.set_content(json{{"error", "Course not found"}}.dump(), "application/json");
            return;
        }

        res.set_content(json{{"course", course.to_json()}}.dump(), "application/json");
    } catch (const std::invalid_argument&) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid course ID"}}.dump(), "application/json");
    } catch (const std::exception& e) {
        res.status = 500;
        res.set_content(json{{"error", "Failed to get course"}}.dump(), "application/json");
    }
}

void CourseHandler::create(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.authenticate(req, res)) return;
    if (!middleware_.require_role(req, res, {Role::ADMIN, Role::INSTITUTE_OWNER, Role::BUSINESS_OWNER, Role::TEACHER})) return;

    try {
        auto body = json::parse(req.body);

        Course course;
        course.school_id = body.value("school_id", 0);
        course.teacher_id = body.value("teacher_id", 0);
        course.name = body.value("name", "");
        course.code = body.value("code", "");
        course.description = body.value("description", "");
        course.grade_level = body.value("grade_level", "");
        course.term = body.value("term", "");
        course.max_students = body.value("max_students", 30);

        if (course.name.empty() || course.school_id == 0) {
            res.status = 400;
            res.set_content(json{{"error", "name and school_id are required"}}.dump(), "application/json");
            return;
        }

        if (!db_.create_course(course)) {
            res.status = 500;
            res.set_content(json{{"error", "Failed to create course"}}.dump(), "application/json");
            return;
        }

        res.status = 201;
        res.set_content(json{{"course", course.to_json()}}.dump(), "application/json");
    } catch (const json::exception& e) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid JSON body"}}.dump(), "application/json");
    } catch (const std::exception& e) {
        res.status = 500;
        res.set_content(json{{"error", "Failed to create course"}}.dump(), "application/json");
    }
}

void CourseHandler::update(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.authenticate(req, res)) return;
    if (!middleware_.require_role(req, res, {Role::ADMIN, Role::INSTITUTE_OWNER, Role::BUSINESS_OWNER, Role::TEACHER})) return;

    try {
        int id = std::stoi(req.matches[1].str());
        Course course = db_.get_course_by_id(id);

        if (course.id == 0) {
            res.status = 404;
            res.set_content(json{{"error", "Course not found"}}.dump(), "application/json");
            return;
        }

        auto body = json::parse(req.body);

        if (body.contains("teacher_id")) course.teacher_id = body["teacher_id"].get<int>();
        if (body.contains("name")) course.name = body["name"].get<std::string>();
        if (body.contains("code")) course.code = body["code"].get<std::string>();
        if (body.contains("description")) course.description = body["description"].get<std::string>();
        if (body.contains("grade_level")) course.grade_level = body["grade_level"].get<std::string>();
        if (body.contains("term")) course.term = body["term"].get<std::string>();
        if (body.contains("max_students")) course.max_students = body["max_students"].get<int>();

        if (!db_.update_course(course)) {
            res.status = 500;
            res.set_content(json{{"error", "Failed to update course"}}.dump(), "application/json");
            return;
        }

        res.set_content(json{{"course", course.to_json()}}.dump(), "application/json");
    } catch (const json::exception& e) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid JSON body"}}.dump(), "application/json");
    } catch (const std::invalid_argument&) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid course ID"}}.dump(), "application/json");
    } catch (const std::exception& e) {
        res.status = 500;
        res.set_content(json{{"error", "Failed to update course"}}.dump(), "application/json");
    }
}

void CourseHandler::enroll(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.authenticate(req, res)) return;
    if (!middleware_.require_role(req, res, {Role::ADMIN, Role::INSTITUTE_OWNER, Role::BUSINESS_OWNER, Role::TEACHER})) return;

    try {
        int course_id = std::stoi(req.matches[1].str());
        auto body = json::parse(req.body);
        int student_id = body.value("student_id", 0);

        if (student_id == 0) {
            res.status = 400;
            res.set_content(json{{"error", "student_id is required"}}.dump(), "application/json");
            return;
        }

        Course course = db_.get_course_by_id(course_id);
        if (course.id == 0) {
            res.status = 404;
            res.set_content(json{{"error", "Course not found"}}.dump(), "application/json");
            return;
        }

        if (!db_.enroll_student(course_id, student_id)) {
            res.status = 500;
            res.set_content(json{{"error", "Failed to enroll student"}}.dump(), "application/json");
            return;
        }

        res.status = 201;
        res.set_content(json{{"message", "Student enrolled successfully"}}.dump(), "application/json");
    } catch (const json::exception& e) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid JSON body"}}.dump(), "application/json");
    } catch (const std::invalid_argument&) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid course ID"}}.dump(), "application/json");
    } catch (const std::exception& e) {
        res.status = 500;
        res.set_content(json{{"error", "Failed to enroll student"}}.dump(), "application/json");
    }
}

void CourseHandler::unenroll(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.authenticate(req, res)) return;
    if (!middleware_.require_role(req, res, {Role::ADMIN, Role::INSTITUTE_OWNER, Role::BUSINESS_OWNER, Role::TEACHER})) return;

    try {
        int course_id = std::stoi(req.matches[1].str());
        auto body = json::parse(req.body);
        int student_id = body.value("student_id", 0);

        if (student_id == 0) {
            res.status = 400;
            res.set_content(json{{"error", "student_id is required"}}.dump(), "application/json");
            return;
        }

        if (!db_.unenroll_student(course_id, student_id)) {
            res.status = 500;
            res.set_content(json{{"error", "Failed to unenroll student"}}.dump(), "application/json");
            return;
        }

        res.set_content(json{{"message", "Student unenrolled successfully"}}.dump(), "application/json");
    } catch (const json::exception& e) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid JSON body"}}.dump(), "application/json");
    } catch (const std::invalid_argument&) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid course ID"}}.dump(), "application/json");
    } catch (const std::exception& e) {
        res.status = 500;
        res.set_content(json{{"error", "Failed to unenroll student"}}.dump(), "application/json");
    }
}

void CourseHandler::get_students(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.authenticate(req, res)) return;

    try {
        int course_id = std::stoi(req.matches[1].str());

        Course course = db_.get_course_by_id(course_id);
        if (course.id == 0) {
            res.status = 404;
            res.set_content(json{{"error", "Course not found"}}.dump(), "application/json");
            return;
        }

        std::vector<Student> students = db_.get_course_students(course_id);

        json arr = json::array();
        for (const auto& s : students) {
            arr.push_back(s.to_json());
        }

        res.set_content(json{{"students", arr}}.dump(), "application/json");
    } catch (const std::invalid_argument&) {
        res.status = 400;
        res.set_content(json{{"error", "Invalid course ID"}}.dump(), "application/json");
    } catch (const std::exception& e) {
        res.status = 500;
        res.set_content(json{{"error", "Failed to get course students"}}.dump(), "application/json");
    }
}

} // namespace sis
