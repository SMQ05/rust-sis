#include "models.h"
#include "database.h"
#include "middleware/auth_middleware.h"
#include "auth.h"
#include "json.hpp"
#include <httplib.h>
#include <iostream>

using json = nlohmann::json;

namespace sis {

// Forward declarations of handler functions
void handle_catalog_search(const httplib::Request& req, httplib::Response& res, Database& db);
void handle_catalog_details(const httplib::Request& req, httplib::Response& res, Database& db);
void handle_catalog_add(const httplib::Request& req, httplib::Response& res, Database& db);

void handle_checkout(const httplib::Request& req, httplib::Response& res, Database& db);
void handle_checkin(const httplib::Request& req, httplib::Response& res, Database& db);
void handle_renew(const httplib::Request& req, httplib::Response& res, Database& db);

void handle_place_hold(const httplib::Request& req, httplib::Response& res, Database& db);
void handle_get_holds(const httplib::Request& req, httplib::Response& res, Database& db);
void handle_cancel_hold(const httplib::Request& req, httplib::Response& res, Database& db);

void handle_get_loans(const httplib::Request& req, httplib::Response& res, Database& db);
void handle_get_fines(const httplib::Request& req, httplib::Response& res, Database& db);
void handle_pay_fine(const httplib::Request& req, httplib::Response& res, Database& db);
void handle_overdue_report(const httplib::Request& req, httplib::Response& res, Database& db);

// Main setup function
void setup_library_routes(httplib::Server& svr, AuthMiddleware& mw, Database& db) {
    std::cout << "Setting up Library Management routes..." << std::endl;

    // The frontend was calling `/api/library/catalog` but with the router prefix it might be `/api/v1/library/...`
    // Let's attach them under `/api/v1/library`. The frontend's apiClient usually points to `/api/v1`.

    // Catalog Routes
    svr.Get("/api/v1/library/catalog", [&mw, &db](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        handle_catalog_search(req, res, db);
    });

    svr.Get(R"(/api/v1/library/catalog/(\d+))", [&mw, &db](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        handle_catalog_details(req, res, db);
    });

    svr.Post("/api/v1/library/catalog", [&mw, &db](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        if (!mw.require_role(req, res, {Role::ADMIN, Role::LIBRARIAN})) return;
        handle_catalog_add(req, res, db);
    });

    // Circulation Routes (Checkout/Checkin/Renew)
    svr.Post("/api/v1/library/circulation/checkout", [&mw, &db](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        if (!mw.require_role(req, res, {Role::ADMIN, Role::LIBRARIAN})) return;
        handle_checkout(req, res, db);
    });

    svr.Post("/api/v1/library/circulation/checkin", [&mw, &db](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        if (!mw.require_role(req, res, {Role::ADMIN, Role::LIBRARIAN})) return;
        handle_checkin(req, res, db);
    });

    svr.Post(R"(/api/v1/library/circulation/renew/(\d+))", [&mw, &db](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        handle_renew(req, res, db);
    });

    // Holds Routes
    svr.Post("/api/v1/library/holds", [&mw, &db](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        handle_place_hold(req, res, db);
    });

    svr.Get(R"(/api/v1/library/holds/patron/(\d+))", [&mw, &db](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        handle_get_holds(req, res, db);
    });

    svr.Delete(R"(/api/v1/library/holds/(\d+))", [&mw, &db](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        handle_cancel_hold(req, res, db);
    });

    // Patron Active Loans
    svr.Get(R"(/api/v1/library/circulation/loans/patron/(\d+))", [&mw, &db](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        handle_get_loans(req, res, db);
    });

    // Fines Routes
    svr.Get(R"(/api/v1/library/fines/patron/(\d+))", [&mw, &db](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        handle_get_fines(req, res, db);
    });

    svr.Post(R"(/api/v1/library/fines/(\d+)/pay)", [&mw, &db](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        handle_pay_fine(req, res, db);
    });

    // Reports
    svr.Get("/api/v1/library/reports/overdue", [&mw, &db](const httplib::Request& req, httplib::Response& res) {
        if (!mw.authenticate(req, res)) return;
        if (!mw.require_role(req, res, {Role::ADMIN, Role::LIBRARIAN})) return;
        handle_overdue_report(req, res, db);
    });
}

// -------------------------------------------------------------------------
// 1. Catalog Endpoint Implementations
// -------------------------------------------------------------------------

void handle_catalog_search(const httplib::Request& req, httplib::Response& res, Database& db) {
    std::string query = req.has_param("q") ? req.get_param_value("q") : "";
    std::string type = req.has_param("type") ? req.get_param_value("type") : "";
    int limit = req.has_param("limit") ? std::stoi(req.get_param_value("limit")) : 50;
    int offset = req.has_param("offset") ? std::stoi(req.get_param_value("offset")) : 0;

    std::vector<LibraryItem> items = db.list_library_items(query, type, limit, offset);
    json items_array = json::array();
    for (const auto& item : items) {
        items_array.push_back(item.to_json());
    }

    json response_data = {
        {"items", items_array},
        {"total", items.size()}, // In a real app this should be a separate count query
        {"total_pages", (items.size() + limit - 1) / limit > 0 ? (items.size() + limit - 1) / limit : 1}
    };

    res.set_content(response_data.dump(), "application/json");
}

void handle_catalog_details(const httplib::Request& req, httplib::Response& res, Database& db) {
    int item_id;
    try {
        item_id = std::stoi(req.matches[1]);
    } catch (const std::exception&) {
        res.status = 400;
        res.set_content(R"({"error": "Invalid catalog item ID format"})", "application/json");
        return;
    }

    LibraryItem item = db.get_library_item_by_id(item_id);
    if (item.id == 0) {
        res.status = 404;
        res.set_content(R"({"error": "Catalog item not found"})", "application/json");
        return;
    }

    // Attach copies to the item structure
    std::vector<LibraryCopy> copies = db.list_copies_for_item(item_id);
    json copies_array = json::array();
    for (const auto& copy : copies) {
        copies_array.push_back(copy.to_json());
    }

    json response_data = item.to_json();
    response_data["copies"] = copies_array;

    res.set_content(response_data.dump(), "application/json");
}

void handle_catalog_add(const httplib::Request& req, httplib::Response& res, Database& db) {
    try {
        auto json_body = json::parse(req.body);
        
        LibraryItem item;
        item.school_id = json_body.value("school_id", 0); // Need to get this from authed user context typically
        item.title = json_body.value("title", "");
        item.subtitle = json_body.value("subtitle", "");
        item.authors = json_body.value("authors", "[]");
        item.isbn = json_body.value("isbn", "");
        item.item_type = json_body.value("item_type", "book");
        item.cover_image_url = json_body.value("cover_image_url", "");
        item.description = json_body.value("description", "");
        item.available_copies = 0; // Handled by copies table
        item.total_copies = 0;

        if (item.title.empty()) {
            res.status = 400;
            res.set_content(R"({"error": "Title is required"})", "application/json");
            return;
        }

        if (db.create_library_item(item)) {
            // Also add initial copies if provided
            if (json_body.contains("initial_copies") && json_body["initial_copies"].is_number()) {
                int num_copies = json_body["initial_copies"].get<int>();
                for (int i = 0; i < num_copies; ++i) {
                    LibraryCopy copy;
                    copy.item_id = item.id;
                    copy.copy_number = i + 1;
                    // Generate a fake barcode for demo purposes
                    copy.barcode = "BARCODE_" + std::to_string(item.id) + "_" + std::to_string(copy.copy_number);
                    copy.status = "available";
                    db.create_library_copy(copy);
                }
            }
            res.status = 201;
            res.set_content(item.to_json().dump(), "application/json");
        } else {
            res.status = 500;
            res.set_content(R"({"error": "Failed to create catalog item"})", "application/json");
        }
    } catch (const json::exception& e) {
        res.status = 400;
        res.set_content(json{{"error", std::string("JSON parse error: ") + e.what()}}.dump(), "application/json");
    }
}

// -------------------------------------------------------------------------
// 2. Circulation (Checkout/Checkin/Renew)
// -------------------------------------------------------------------------

void handle_checkout(const httplib::Request& req, httplib::Response& res, Database& db) {
    try {
        auto json_body = json::parse(req.body);
        
        std::string barcode = json_body.value("barcode", "");
        int patron_id = json_body.value("patron_id", 0);
        std::string due_date = json_body.value("due_date", "");
        
        if (barcode.empty() || patron_id == 0) {
            res.status = 400;
            res.set_content(R"({"error": "Barcode and patron_id are required"})", "application/json");
            return;
        }

        LibraryCopy copy = db.get_library_copy_by_barcode(barcode);
        if (copy.id == 0) {
            res.status = 404;
            res.set_content(R"({"error": "Copy with that barcode not found"})", "application/json");
            return;
        }
        
        if (copy.status != "available") {
            res.status = 409;
            res.set_content(json{{"error", "Item is not currently available", "current_status", copy.status}}.dump(), "application/json");
            return;
        }

        LibraryLoan loan;
        loan.copy_id = copy.id;
        loan.patron_id = patron_id;
        loan.due_date = due_date; // If empty, assume default is set elsewhere or by frontend
        
        if (db.create_loan(loan)) {
            res.status = 201;
            res.set_content(loan.to_json().dump(), "application/json");
        } else {
            res.status = 500;
            res.set_content(R"({"error": "Failed to create loan"})", "application/json");
        }
    } catch (const json::exception& e) {
        res.status = 400;
        res.set_content(json{{"error", std::string("JSON error: ") + e.what()}}.dump(), "application/json");
    }
}

void handle_checkin(const httplib::Request& req, httplib::Response& res, Database& db) {
    try {
        auto json_body = json::parse(req.body);
        std::string barcode = json_body.value("barcode", "");
        std::string condition_in = json_body.value("condition", "good");

        if (barcode.empty()) {
            res.status = 400;
            res.set_content(R"({"error": "Barcode is required"})", "application/json");
            return;
        }

        LibraryCopy copy = db.get_library_copy_by_barcode(barcode);
        if (copy.id == 0) {
            res.status = 404;
            res.set_content(R"({"error": "Copy not found"})", "application/json");
            return;
        }

        // We need the active loan ID for this copy
        // For simplicity, we can craft a direct query or write a helper. 
        // We'll write a quick query here:
        const std::string sql = "SELECT id FROM library_loans WHERE copy_id = ? AND status IN ('active', 'renewed', 'overdue') ORDER BY id DESC LIMIT 1;";
        sqlite3_stmt* stmt = db.prepare(sql);
        if (!stmt) {
             res.status = 500;
             res.set_content(R"({"error": "Database error"})", "application/json");
             return;
        }
        sqlite3_bind_int(stmt, 1, copy.id);
        int loan_id = 0;
        if (sqlite3_step(stmt) == SQLITE_ROW) {
            loan_id = sqlite3_column_int(stmt, 0);
        }
        sqlite3_finalize(stmt);

        if (loan_id == 0) {
            res.status = 400;
            res.set_content(R"({"error": "No active loan found for this barcode"})", "application/json");
            return;
        }

        if (db.return_loan(loan_id, condition_in)) {
            res.status = 200;
            res.set_content(R"({"message": "Successfully returned item"})", "application/json");
        } else {
            res.status = 500;
            res.set_content(R"({"error": "Failed to check in item"})", "application/json");
        }
    } catch (const json::exception& e) {
        res.status = 400;
        res.set_content(json{{"error", std::string("JSON error: ") + e.what()}}.dump(), "application/json");
    }
}

void handle_renew(const httplib::Request& req, httplib::Response& res, Database& db) {
    try {
        int loan_id = std::stoi(req.matches[1]);
        auto json_body = json::parse(req.body);
        std::string new_due_date = json_body.value("new_due_date", "");
        
        if (db.renew_loan(loan_id, new_due_date)) {
            LibraryLoan loan = db.get_loan_by_id(loan_id);
            res.status = 200;
            res.set_content(loan.to_json().dump(), "application/json");
        } else {
            res.status = 400;
            res.set_content(R"({"error": "Failed to renew item. It may have reached max renewals or be locked."})", "application/json");
        }
    } catch (const std::exception& e) {
        res.status = 400;
        res.set_content(json{{"error", std::string("Request error: ") + e.what()}}.dump(), "application/json");
    }
}

// -------------------------------------------------------------------------
// 3. Holds
// -------------------------------------------------------------------------

void handle_place_hold(const httplib::Request& req, httplib::Response& res, Database& db) {
    try {
        auto json_body = json::parse(req.body);
        
        LibraryHold hold;
        hold.item_id = json_body.value("item_id", 0);
        hold.patron_id = json_body.value("patron_id", 0);
        hold.pickup_location = json_body.value("pickup_location", "Main Desk");
        
        if (hold.item_id == 0 || hold.patron_id == 0) {
            res.status = 400;
            res.set_content(R"({"error": "item_id and patron_id are required"})", "application/json");
            return;
        }

        if (db.create_hold(hold)) {
            res.status = 201;
            res.set_content(hold.to_json().dump(), "application/json");
        } else {
            res.status = 500;
            res.set_content(R"({"error": "Failed to place hold"})", "application/json");
        }
    } catch (const json::exception& e) {
        res.status = 400;
        res.set_content(json{{"error", std::string("JSON parse error: ") + e.what()}}.dump(), "application/json");
    }
}

void handle_get_holds(const httplib::Request& req, httplib::Response& res, Database& db) {
    int patron_id;
    try {
        patron_id = std::stoi(req.matches[1]);
    } catch (...) {
        res.status = 400;
        res.set_content(R"({"error": "Invalid patron ID"})", "application/json");
        return;
    }

    std::vector<LibraryHold> holds = db.list_active_holds_for_patron(patron_id);
    json response = json::array();
    for (const auto& h : holds) {
        response.push_back(h.to_json());
    }

    res.set_content(response.dump(), "application/json");
}

void handle_cancel_hold(const httplib::Request& req, httplib::Response& res, Database& db) {
    int hold_id;
    try {
        hold_id = std::stoi(req.matches[1]);
    } catch (...) {
        res.status = 400;
        res.set_content(R"({"error": "Invalid hold ID format"})", "application/json");
        return;
    }

    if (db.cancel_hold(hold_id)) {
        res.status = 200;
        res.set_content(R"({"message": "Hold cancelled successfully"})", "application/json");
    } else {
        res.status = 500;
        res.set_content(R"({"error": "Internal server error connecting to DB"})", "application/json");
    }
}

// -------------------------------------------------------------------------
// 4. Patron & Active Loans
// -------------------------------------------------------------------------

void handle_get_loans(const httplib::Request& req, httplib::Response& res, Database& db) {
    int patron_id;
    try {
        patron_id = std::stoi(req.matches[1]);
    } catch (...) {
        res.status = 400;
        res.set_content(R"({"error": "Invalid patron ID format"})", "application/json");
        return;
    }

    std::vector<LibraryLoan> loans = db.list_active_loans_for_patron(patron_id);
    json response = json::array();
    for (const auto& l : loans) {
        response.push_back(l.to_json());
    }

    res.set_content(response.dump(), "application/json");
}

// -------------------------------------------------------------------------
// 5. Fines & Reports
// -------------------------------------------------------------------------

void handle_get_fines(const httplib::Request& req, httplib::Response& res, Database& db) {
    int patron_id;
    try {
        patron_id = std::stoi(req.matches[1]);
    } catch (...) {
        res.status = 400;
        res.set_content(R"({"error": "Invalid patron ID"})", "application/json");
        return;
    }

    // Default to outstanding only, allowing query param overrides if necessary
    bool outstanding_only = req.has_param("all") ? false : true;

    std::vector<LibraryFine> fines = db.list_fines_for_patron(patron_id, outstanding_only);
    json response = json::array();
    for (const auto& f : fines) {
        response.push_back(f.to_json());
    }

    res.set_content(response.dump(), "application/json");
}

void handle_pay_fine(const httplib::Request& req, httplib::Response& res, Database& db) {
    int fine_id;
    try {
        fine_id = std::stoi(req.matches[1]);
        auto json_body = json::parse(req.body);
        double amount = json_body.value("amount", 0.0);

        if (amount <= 0) {
            res.status = 400;
            res.set_content(R"({"error": "Amount must be greater than zero"})", "application/json");
            return;
        }

        if (db.pay_fine(fine_id, amount)) {
            res.status = 200;
            res.set_content(R"({"message": "Payment successful"})", "application/json");
        } else {
            res.status = 400;
            res.set_content(R"({"error": "Failed to process payment"})", "application/json");
        }
    } catch (const std::exception& e) {
        res.status = 400;
        res.set_content(json{{"error", std::string("Request error: ") + e.what()}}.dump(), "application/json");
    }
}

void handle_overdue_report(const httplib::Request& req, httplib::Response& res, Database& db) {
    // Basic overdue report returning just the JSON list of overdue items.
    // In a real application, you might do JOINs across tables. Space is short, so a simple approach:
    
    std::string sql = 
        "SELECT l.id, l.due_date, l.patron_id, i.title, c.barcode "
        "FROM library_loans l "
        "JOIN library_copies c ON l.copy_id = c.id "
        "JOIN library_items i ON c.item_id = i.id "
        "WHERE l.status IN ('active', 'renewed', 'overdue') AND l.due_date < datetime('now', 'localtime') "
        "ORDER BY l.due_date ASC;";
        
    sqlite3_stmt* stmt = db.prepare(sql);
    if (!stmt) {
        res.status = 500;
        res.set_content(R"({"error": "DB error"})", "application/json");
        return;
    }

    json response = json::array();
    while (sqlite3_step(stmt) == SQLITE_ROW) {
        json item = {
            {"loan_id", sqlite3_column_int(stmt, 0)},
            {"due_date", reinterpret_cast<const char*>(sqlite3_column_text(stmt, 1))},
            {"patron_id", sqlite3_column_int(stmt, 2)},
            {"title", reinterpret_cast<const char*>(sqlite3_column_text(stmt, 3))},
            {"barcode", reinterpret_cast<const char*>(sqlite3_column_text(stmt, 4))}
        };
        response.push_back(item);
    }
    sqlite3_finalize(stmt);

    res.set_content(response.dump(), "application/json");
}

} // namespace sis
