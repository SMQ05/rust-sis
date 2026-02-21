#include "handlers/library_handler.h"
#include "json.hpp"

using json = nlohmann::json;

namespace sis {

LibraryHandler::LibraryHandler(Database& db, AuthMiddleware& middleware)
    : db_(db), middleware_(middleware) {}

void LibraryHandler::list_books(const httplib::Request& req, httplib::Response& res) {
    try {
        int school_id = AuthMiddleware::get_school_id(req);
        auto books = db_.list_books(school_id);
        json arr = json::array();
        for (const auto& b : books) arr.push_back(b.to_json());
        res.set_content(json{{"books", arr}}.dump(), "application/json");
    } catch (const std::exception&) {
        res.status = 500;
        res.set_content(json{{"error","Failed to list books"}}.dump(),"application/json");
    }
}

void LibraryHandler::get_book(const httplib::Request& req, httplib::Response& res) {
    try {
        int id = std::stoi(req.matches[1].str());
        LibraryBook b = db_.get_book_by_id(id);
        if (b.id == 0) {
            res.status = 404;
            res.set_content(json{{"error","Book not found"}}.dump(),"application/json");
            return;
        }
        res.set_content(json{{"book", b.to_json()}}.dump(), "application/json");
    } catch (const std::invalid_argument&) {
        res.status = 400;
        res.set_content(json{{"error","Invalid book ID"}}.dump(),"application/json");
    }
}

void LibraryHandler::create_book(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.require_role(req, res, {Role::ADMIN, Role::INSTITUTE_OWNER, Role::BUSINESS_OWNER})) return;

    try {
        auto body = json::parse(req.body);
        LibraryBook b;
        b.school_id = body.value("school_id", AuthMiddleware::get_school_id(req));
        b.isbn = body.value("isbn", "");
        b.title = body.value("title", "");
        b.author = body.value("author", "");
        b.category = body.value("category", "");
        b.total_copies = body.value("total_copies", 1);
        b.available_copies = body.value("available_copies", b.total_copies);
        b.location = body.value("location", "");

        if (b.title.empty()) {
            res.status = 400;
            res.set_content(json{{"error","title is required"}}.dump(),"application/json");
            return;
        }

        if (!db_.create_book(b)) {
            res.status = 500;
            res.set_content(json{{"error","Failed to create book"}}.dump(),"application/json");
            return;
        }
        res.status = 201;
        res.set_content(json{{"book", b.to_json()}}.dump(), "application/json");
    } catch (const json::exception&) {
        res.status = 400;
        res.set_content(json{{"error","Invalid JSON body"}}.dump(),"application/json");
    }
}

void LibraryHandler::update_book(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.require_role(req, res, {Role::ADMIN, Role::INSTITUTE_OWNER, Role::BUSINESS_OWNER})) return;

    try {
        int id = std::stoi(req.matches[1].str());
        auto body = json::parse(req.body);
        LibraryBook b = db_.get_book_by_id(id);
        if (b.id == 0) {
            res.status = 404;
            res.set_content(json{{"error","Book not found"}}.dump(),"application/json");
            return;
        }
        if (body.contains("isbn")) b.isbn = body["isbn"];
        if (body.contains("title")) b.title = body["title"];
        if (body.contains("author")) b.author = body["author"];
        if (body.contains("category")) b.category = body["category"];
        if (body.contains("total_copies")) b.total_copies = body["total_copies"];
        if (body.contains("available_copies")) b.available_copies = body["available_copies"];
        if (body.contains("location")) b.location = body["location"];

        if (!db_.update_book(b)) {
            res.status = 500;
            res.set_content(json{{"error","Failed to update book"}}.dump(),"application/json");
            return;
        }
        res.set_content(json{{"book", b.to_json()}}.dump(), "application/json");
    } catch (const json::exception&) {
        res.status = 400;
        res.set_content(json{{"error","Invalid JSON body"}}.dump(),"application/json");
    } catch (const std::invalid_argument&) {
        res.status = 400;
        res.set_content(json{{"error","Invalid book ID"}}.dump(),"application/json");
    }
}

void LibraryHandler::checkout(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.require_role(req, res, {Role::ADMIN, Role::TEACHER, Role::INSTITUTE_OWNER, Role::BUSINESS_OWNER})) return;

    try {
        auto body = json::parse(req.body);
        LibraryCheckout c;
        c.book_id = body.value("book_id", 0);
        c.student_id = body.value("student_id", 0);
        c.checkout_date = body.value("checkout_date", "");
        c.due_date = body.value("due_date", "");

        if (c.book_id == 0 || c.student_id == 0) {
            res.status = 400;
            res.set_content(json{{"error","book_id and student_id are required"}}.dump(),"application/json");
            return;
        }

        if (!db_.create_checkout(c)) {
            res.status = 500;
            res.set_content(json{{"error","Failed to checkout book"}}.dump(),"application/json");
            return;
        }
        res.status = 201;
        res.set_content(json{{"checkout", c.to_json()}}.dump(), "application/json");
    } catch (const json::exception&) {
        res.status = 400;
        res.set_content(json{{"error","Invalid JSON body"}}.dump(),"application/json");
    }
}

void LibraryHandler::return_book(const httplib::Request& req, httplib::Response& res) {
    if (!middleware_.require_role(req, res, {Role::ADMIN, Role::TEACHER, Role::INSTITUTE_OWNER, Role::BUSINESS_OWNER})) return;

    try {
        int id = std::stoi(req.matches[1].str());
        if (!db_.return_book(id)) {
            res.status = 500;
            res.set_content(json{{"error","Failed to return book"}}.dump(),"application/json");
            return;
        }
        res.set_content(json{{"message","Book returned successfully"}}.dump(), "application/json");
    } catch (const std::invalid_argument&) {
        res.status = 400;
        res.set_content(json{{"error","Invalid checkout ID"}}.dump(),"application/json");
    }
}

void LibraryHandler::list_checkouts(const httplib::Request& req, httplib::Response& res) {
    try {
        int student_id = 0, book_id = 0;
        if (req.has_param("student_id")) student_id = std::stoi(req.get_param_value("student_id"));
        if (req.has_param("book_id")) book_id = std::stoi(req.get_param_value("book_id"));

        auto checkouts = db_.list_checkouts(student_id, book_id);
        json arr = json::array();
        for (const auto& c : checkouts) arr.push_back(c.to_json());
        res.set_content(json{{"checkouts", arr}}.dump(), "application/json");
    } catch (const std::exception&) {
        res.status = 500;
        res.set_content(json{{"error","Failed to list checkouts"}}.dump(),"application/json");
    }
}

} // namespace sis
