#include "database.h"
#include <ctime>
#include <iomanip>
#include <sstream>
#include <iostream>

namespace sis {

// ---------------------------------------------------------------------------
// Construction / destruction
// ---------------------------------------------------------------------------

Database::Database(const std::string& db_path) : db_path_(db_path) {
    int rc = sqlite3_open(db_path_.c_str(), &db_);
    if (rc != SQLITE_OK) {
        std::cerr << "Cannot open database: " << sqlite3_errmsg(db_) << std::endl;
        db_ = nullptr;
    }
}

Database::~Database() {
    if (db_) {
        sqlite3_close(db_);
        db_ = nullptr;
    }
}

// ---------------------------------------------------------------------------
// Schema initialisation
// ---------------------------------------------------------------------------

bool Database::initialize() {
    if (!db_) return false;

    // Enable WAL mode and foreign keys
    exec("PRAGMA journal_mode=WAL;");
    exec("PRAGMA foreign_keys=ON;");

    const char* schema = R"SQL(
        CREATE TABLE IF NOT EXISTS users (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            email           TEXT UNIQUE NOT NULL,
            password_hash   TEXT NOT NULL,
            first_name      TEXT,
            last_name       TEXT,
            role            TEXT NOT NULL DEFAULT 'student',
            school_id       INTEGER DEFAULT 0,
            is_active       INTEGER DEFAULT 1,
            created_at      TEXT,
            updated_at      TEXT,
            deleted_at      TEXT
        );

        CREATE TABLE IF NOT EXISTS schools (
            id                  INTEGER PRIMARY KEY AUTOINCREMENT,
            name                TEXT NOT NULL,
            slug                TEXT UNIQUE,
            address             TEXT,
            phone               TEXT,
            email               TEXT,
            subscription_tier   TEXT DEFAULT 'free',
            is_active           INTEGER DEFAULT 1,
            created_at          TEXT,
            updated_at          TEXT
        );

        CREATE TABLE IF NOT EXISTS students (
            id                  INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id             INTEGER NOT NULL,
            school_id           INTEGER NOT NULL,
            student_number      TEXT,
            grade_level         TEXT,
            enrollment_status   TEXT DEFAULT 'active',
            enrollment_date     TEXT,
            date_of_birth       TEXT,
            gender              TEXT,
            address             TEXT,
            emergency_contact   TEXT,
            emergency_phone     TEXT,
            medical_notes       TEXT,
            created_at          TEXT,
            updated_at          TEXT,
            deleted_at          TEXT,
            FOREIGN KEY (user_id)   REFERENCES users(id),
            FOREIGN KEY (school_id) REFERENCES schools(id)
        );

        CREATE TABLE IF NOT EXISTS courses (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            school_id       INTEGER NOT NULL,
            teacher_id      INTEGER DEFAULT NULL,
            name            TEXT NOT NULL,
            code            TEXT,
            description     TEXT,
            grade_level     TEXT,
            term            TEXT,
            max_students    INTEGER DEFAULT 30,
            is_active       INTEGER DEFAULT 1,
            created_at      TEXT,
            updated_at      TEXT,
            FOREIGN KEY (school_id)  REFERENCES schools(id),
            FOREIGN KEY (teacher_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS course_enrollments (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            course_id   INTEGER NOT NULL,
            student_id  INTEGER NOT NULL,
            enrolled_at TEXT,
            FOREIGN KEY (course_id)  REFERENCES courses(id),
            FOREIGN KEY (student_id) REFERENCES students(id),
            UNIQUE(course_id, student_id)
        );

        CREATE TABLE IF NOT EXISTS gradebook_entries (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            course_id       INTEGER NOT NULL,
            student_id      INTEGER NOT NULL,
            teacher_id      INTEGER DEFAULT NULL,
            assignment_name TEXT,
            category        TEXT,
            score           REAL DEFAULT 0.0,
            max_score       REAL DEFAULT 100.0,
            weight          REAL DEFAULT 1.0,
            comments        TEXT,
            graded_at       TEXT,
            created_at      TEXT,
            updated_at      TEXT,
            FOREIGN KEY (course_id)  REFERENCES courses(id),
            FOREIGN KEY (student_id) REFERENCES students(id)
        );

        CREATE TABLE IF NOT EXISTS attendance_records (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id  INTEGER NOT NULL,
            course_id   INTEGER NOT NULL,
            recorded_by INTEGER DEFAULT NULL,
            date        TEXT,
            status      TEXT DEFAULT 'present',
            method      TEXT DEFAULT 'manual',
            notes       TEXT,
            created_at  TEXT,
            updated_at  TEXT,
            FOREIGN KEY (student_id) REFERENCES students(id),
            FOREIGN KEY (course_id)  REFERENCES courses(id)
        );

        CREATE TABLE IF NOT EXISTS invoices (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            school_id       INTEGER NOT NULL,
            student_id      INTEGER DEFAULT NULL,
            invoice_number  TEXT,
            description     TEXT,
            amount          REAL DEFAULT 0.0,
            paid_amount     REAL DEFAULT 0.0,
            status          TEXT DEFAULT 'draft',
            due_date        TEXT,
            paid_date       TEXT,
            created_at      TEXT,
            updated_at      TEXT,
            FOREIGN KEY (school_id)  REFERENCES schools(id),
            FOREIGN KEY (student_id) REFERENCES students(id)
        );

        CREATE TABLE IF NOT EXISTS payments (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            invoice_id  INTEGER NOT NULL,
            student_id  INTEGER DEFAULT NULL,
            amount      REAL DEFAULT 0.0,
            method      TEXT DEFAULT 'cash',
            reference   TEXT,
            status      TEXT DEFAULT 'pending',
            created_at  TEXT,
            FOREIGN KEY (invoice_id) REFERENCES invoices(id),
            FOREIGN KEY (student_id) REFERENCES students(id)
        );

        CREATE TABLE IF NOT EXISTS health_records (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id  INTEGER NOT NULL,
            record_type TEXT,
            title       TEXT,
            description TEXT,
            severity    TEXT DEFAULT 'low',
            date        TEXT,
            provider    TEXT,
            notes       TEXT,
            created_at  TEXT,
            updated_at  TEXT,
            FOREIGN KEY (student_id) REFERENCES students(id)
        );

        CREATE TABLE IF NOT EXISTS library_books (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            school_id       INTEGER NOT NULL,
            isbn            TEXT,
            title           TEXT NOT NULL,
            author          TEXT,
            category        TEXT,
            total_copies    INTEGER DEFAULT 1,
            available_copies INTEGER DEFAULT 1,
            location        TEXT,
            created_at      TEXT,
            updated_at      TEXT,
            FOREIGN KEY (school_id) REFERENCES schools(id)
        );

        CREATE TABLE IF NOT EXISTS library_checkouts (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            book_id         INTEGER NOT NULL,
            student_id      INTEGER NOT NULL,
            checkout_date   TEXT,
            due_date        TEXT,
            return_date     TEXT,
            status          TEXT DEFAULT 'checked_out',
            created_at      TEXT,
            FOREIGN KEY (book_id)    REFERENCES library_books(id),
            FOREIGN KEY (student_id) REFERENCES students(id)
        );

        CREATE TABLE IF NOT EXISTS notifications (
            id          INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id     INTEGER NOT NULL,
            title       TEXT,
            message     TEXT,
            channel     TEXT DEFAULT 'in_app',
            status      TEXT DEFAULT 'pending',
            created_at  TEXT,
            read_at     TEXT,
            FOREIGN KEY (user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS leads (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            school_id       INTEGER NOT NULL,
            first_name      TEXT,
            last_name       TEXT,
            email           TEXT,
            phone           TEXT,
            source          TEXT DEFAULT 'website',
            status          TEXT DEFAULT 'new',
            grade_applying  TEXT,
            notes           TEXT,
            assigned_to     INTEGER DEFAULT NULL,
            created_at      TEXT,
            updated_at      TEXT,
            FOREIGN KEY (school_id)  REFERENCES schools(id),
            FOREIGN KEY (assigned_to) REFERENCES users(id)
        );
    )SQL";

    return exec(schema);
}

// ---------------------------------------------------------------------------
// Utility helpers
// ---------------------------------------------------------------------------

std::string Database::current_timestamp() {
    std::time_t now = std::time(nullptr);
    std::tm tm_buf{};
#ifdef _WIN32
    gmtime_s(&tm_buf, &now);
#else
    gmtime_r(&now, &tm_buf);
#endif
    char buf[32];
    std::strftime(buf, sizeof(buf), "%Y-%m-%dT%H:%M:%SZ", &tm_buf);
    return std::string(buf);
}

bool Database::exec(const std::string& sql) {
    char* err = nullptr;
    int rc = sqlite3_exec(db_, sql.c_str(), nullptr, nullptr, &err);
    if (rc != SQLITE_OK) {
        std::cerr << "SQL error: " << (err ? err : "unknown") << std::endl;
        sqlite3_free(err);
        return false;
    }
    return true;
}

sqlite3_stmt* Database::prepare(const std::string& sql) {
    sqlite3_stmt* stmt = nullptr;
    int rc = sqlite3_prepare_v2(db_, sql.c_str(), -1, &stmt, nullptr);
    if (rc != SQLITE_OK) {
        std::cerr << "Prepare error: " << sqlite3_errmsg(db_) << std::endl;
        return nullptr;
    }
    return stmt;
}

// ---------------------------------------------------------------------------
// User operations
// ---------------------------------------------------------------------------

bool Database::create_user(User& user) {
    const std::string sql =
        "INSERT INTO users (email, password_hash, first_name, last_name, role, "
        "school_id, is_active, created_at, updated_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;

    std::string now = current_timestamp();
    user.created_at = now;
    user.updated_at = now;

    sqlite3_bind_text(stmt, 1, user.email.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 2, user.password_hash.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 3, user.first_name.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 4, user.last_name.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 5, role_to_string(user.role).c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 6, user.school_id);
    sqlite3_bind_int(stmt, 7, user.is_active ? 1 : 0);
    sqlite3_bind_text(stmt, 8, user.created_at.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 9, user.updated_at.c_str(), -1, SQLITE_TRANSIENT);

    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);

    if (rc != SQLITE_DONE) return false;

    user.id = static_cast<int>(sqlite3_last_insert_rowid(db_));
    return true;
}

static User read_user_row(sqlite3_stmt* stmt) {
    auto col_text = [&](int col) -> std::string {
        const unsigned char* p = sqlite3_column_text(stmt, col);
        return p ? reinterpret_cast<const char*>(p) : "";
    };

    User u;
    u.id            = sqlite3_column_int(stmt, 0);
    u.email         = col_text(1);
    u.password_hash = col_text(2);
    u.first_name    = col_text(3);
    u.last_name     = col_text(4);
    const char* role_str = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 5));
    u.role          = role_str ? string_to_role(role_str) : Role::STUDENT;
    u.school_id     = sqlite3_column_int(stmt, 6);
    u.is_active     = sqlite3_column_int(stmt, 7) != 0;
    u.created_at    = col_text(8);
    u.updated_at    = col_text(9);
    u.deleted_at    = col_text(10);
    return u;
}

User Database::get_user_by_id(int id) {
    const std::string sql =
        "SELECT id, email, password_hash, first_name, last_name, role, "
        "school_id, is_active, created_at, updated_at, deleted_at "
        "FROM users WHERE id = ?;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return User{};

    sqlite3_bind_int(stmt, 1, id);

    User u;
    if (sqlite3_step(stmt) == SQLITE_ROW) {
        u = read_user_row(stmt);
    }
    sqlite3_finalize(stmt);
    return u;
}

User Database::get_user_by_email(const std::string& email) {
    const std::string sql =
        "SELECT id, email, password_hash, first_name, last_name, role, "
        "school_id, is_active, created_at, updated_at, deleted_at "
        "FROM users WHERE email = ?;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return User{};

    sqlite3_bind_text(stmt, 1, email.c_str(), -1, SQLITE_TRANSIENT);

    User u;
    if (sqlite3_step(stmt) == SQLITE_ROW) {
        u = read_user_row(stmt);
    }
    sqlite3_finalize(stmt);
    return u;
}

std::vector<User> Database::list_users(int school_id, int limit, int offset) {
    std::string sql =
        "SELECT id, email, password_hash, first_name, last_name, role, "
        "school_id, is_active, created_at, updated_at, deleted_at "
        "FROM users WHERE deleted_at IS NULL OR deleted_at = ''";

    if (school_id > 0) sql += " AND school_id = ?";
    sql += " ORDER BY id LIMIT ? OFFSET ?;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return {};

    int idx = 1;
    if (school_id > 0) sqlite3_bind_int(stmt, idx++, school_id);
    sqlite3_bind_int(stmt, idx++, limit);
    sqlite3_bind_int(stmt, idx, offset);

    std::vector<User> results;
    while (sqlite3_step(stmt) == SQLITE_ROW) {
        results.push_back(read_user_row(stmt));
    }
    sqlite3_finalize(stmt);
    return results;
}

bool Database::update_user(const User& user) {
    const std::string sql =
        "UPDATE users SET email = ?, password_hash = ?, first_name = ?, "
        "last_name = ?, role = ?, school_id = ?, is_active = ?, updated_at = ? "
        "WHERE id = ?;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;

    std::string now = current_timestamp();

    sqlite3_bind_text(stmt, 1, user.email.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 2, user.password_hash.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 3, user.first_name.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 4, user.last_name.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 5, role_to_string(user.role).c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 6, user.school_id);
    sqlite3_bind_int(stmt, 7, user.is_active ? 1 : 0);
    sqlite3_bind_text(stmt, 8, now.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 9, user.id);

    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    return rc == SQLITE_DONE && sqlite3_changes(db_) > 0;
}

bool Database::soft_delete_user(int id) {
    const std::string sql = "UPDATE users SET deleted_at = ?, is_active = 0 WHERE id = ?;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;

    std::string now = current_timestamp();
    sqlite3_bind_text(stmt, 1, now.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 2, id);

    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    return rc == SQLITE_DONE && sqlite3_changes(db_) > 0;
}

// ---------------------------------------------------------------------------
// School operations
// ---------------------------------------------------------------------------

bool Database::create_school(School& school) {
    const std::string sql =
        "INSERT INTO schools (name, slug, address, phone, email, "
        "subscription_tier, is_active, created_at, updated_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;

    std::string now = current_timestamp();
    school.created_at = now;
    school.updated_at = now;

    sqlite3_bind_text(stmt, 1, school.name.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 2, school.slug.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 3, school.address.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 4, school.phone.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 5, school.email.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 6, school.subscription_tier.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 7, school.is_active ? 1 : 0);
    sqlite3_bind_text(stmt, 8, school.created_at.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 9, school.updated_at.c_str(), -1, SQLITE_TRANSIENT);

    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);

    if (rc != SQLITE_DONE) return false;

    school.id = static_cast<int>(sqlite3_last_insert_rowid(db_));
    return true;
}

static School read_school_row(sqlite3_stmt* stmt) {
    auto col_text = [&](int col) -> std::string {
        const unsigned char* p = sqlite3_column_text(stmt, col);
        return p ? reinterpret_cast<const char*>(p) : "";
    };

    School s;
    s.id                = sqlite3_column_int(stmt, 0);
    s.name              = col_text(1);
    s.slug              = col_text(2);
    s.address           = col_text(3);
    s.phone             = col_text(4);
    s.email             = col_text(5);
    s.subscription_tier = col_text(6);
    s.is_active         = sqlite3_column_int(stmt, 7) != 0;
    s.created_at        = col_text(8);
    s.updated_at        = col_text(9);
    return s;
}

School Database::get_school_by_id(int id) {
    const std::string sql =
        "SELECT id, name, slug, address, phone, email, subscription_tier, "
        "is_active, created_at, updated_at FROM schools WHERE id = ?;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return School{};

    sqlite3_bind_int(stmt, 1, id);

    School s;
    if (sqlite3_step(stmt) == SQLITE_ROW) {
        s = read_school_row(stmt);
    }
    sqlite3_finalize(stmt);
    return s;
}

std::vector<School> Database::list_schools(int limit, int offset) {
    const std::string sql =
        "SELECT id, name, slug, address, phone, email, subscription_tier, "
        "is_active, created_at, updated_at FROM schools ORDER BY id LIMIT ? OFFSET ?;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return {};

    sqlite3_bind_int(stmt, 1, limit);
    sqlite3_bind_int(stmt, 2, offset);

    std::vector<School> results;
    while (sqlite3_step(stmt) == SQLITE_ROW) {
        results.push_back(read_school_row(stmt));
    }
    sqlite3_finalize(stmt);
    return results;
}

bool Database::update_school(const School& school) {
    const std::string sql =
        "UPDATE schools SET name = ?, slug = ?, address = ?, phone = ?, "
        "email = ?, subscription_tier = ?, is_active = ?, updated_at = ? "
        "WHERE id = ?;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;

    std::string now = current_timestamp();

    sqlite3_bind_text(stmt, 1, school.name.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 2, school.slug.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 3, school.address.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 4, school.phone.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 5, school.email.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 6, school.subscription_tier.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 7, school.is_active ? 1 : 0);
    sqlite3_bind_text(stmt, 8, now.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 9, school.id);

    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    return rc == SQLITE_DONE && sqlite3_changes(db_) > 0;
}

// ---------------------------------------------------------------------------
// Student operations
// ---------------------------------------------------------------------------

bool Database::create_student(Student& student) {
    const std::string sql =
        "INSERT INTO students (user_id, school_id, student_number, grade_level, "
        "enrollment_status, enrollment_date, date_of_birth, gender, address, "
        "emergency_contact, emergency_phone, medical_notes, created_at, updated_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;

    std::string now = current_timestamp();
    student.created_at = now;
    student.updated_at = now;

    sqlite3_bind_int(stmt, 1, student.user_id);
    sqlite3_bind_int(stmt, 2, student.school_id);
    sqlite3_bind_text(stmt, 3, student.student_number.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 4, student.grade_level.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 5, student.enrollment_status.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 6, student.enrollment_date.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 7, student.date_of_birth.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 8, student.gender.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 9, student.address.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 10, student.emergency_contact.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 11, student.emergency_phone.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 12, student.medical_notes.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 13, student.created_at.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 14, student.updated_at.c_str(), -1, SQLITE_TRANSIENT);

    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);

    if (rc != SQLITE_DONE) return false;

    student.id = static_cast<int>(sqlite3_last_insert_rowid(db_));
    return true;
}

static Student read_student_row(sqlite3_stmt* stmt) {
    auto col_text = [&](int col) -> std::string {
        const unsigned char* p = sqlite3_column_text(stmt, col);
        return p ? reinterpret_cast<const char*>(p) : "";
    };

    Student s;
    s.id                = sqlite3_column_int(stmt, 0);
    s.user_id           = sqlite3_column_int(stmt, 1);
    s.school_id         = sqlite3_column_int(stmt, 2);
    s.student_number    = col_text(3);
    s.grade_level       = col_text(4);
    s.enrollment_status = col_text(5);
    s.enrollment_date   = col_text(6);
    s.date_of_birth     = col_text(7);
    s.gender            = col_text(8);
    s.address           = col_text(9);
    s.emergency_contact = col_text(10);
    s.emergency_phone   = col_text(11);
    s.medical_notes     = col_text(12);
    s.created_at        = col_text(13);
    s.updated_at        = col_text(14);
    s.deleted_at        = col_text(15);
    return s;
}

static const char* STUDENT_COLS =
    "id, user_id, school_id, student_number, grade_level, enrollment_status, "
    "enrollment_date, date_of_birth, gender, address, emergency_contact, "
    "emergency_phone, medical_notes, created_at, updated_at, deleted_at";

Student Database::get_student_by_id(int id) {
    std::string sql = "SELECT ";
    sql += STUDENT_COLS;
    sql += " FROM students WHERE id = ?;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return Student{};

    sqlite3_bind_int(stmt, 1, id);

    Student s;
    if (sqlite3_step(stmt) == SQLITE_ROW) {
        s = read_student_row(stmt);
    }
    sqlite3_finalize(stmt);
    return s;
}

Student Database::get_student_by_user_id(int user_id) {
    std::string sql = "SELECT ";
    sql += STUDENT_COLS;
    sql += " FROM students WHERE user_id = ?;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return Student{};

    sqlite3_bind_int(stmt, 1, user_id);

    Student s;
    if (sqlite3_step(stmt) == SQLITE_ROW) {
        s = read_student_row(stmt);
    }
    sqlite3_finalize(stmt);
    return s;
}

std::vector<Student> Database::list_students(int school_id, int limit, int offset) {
    std::string sql = "SELECT ";
    sql += STUDENT_COLS;
    sql += " FROM students WHERE (deleted_at IS NULL OR deleted_at = '')";

    if (school_id > 0) sql += " AND school_id = ?";
    sql += " ORDER BY id LIMIT ? OFFSET ?;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return {};

    int idx = 1;
    if (school_id > 0) sqlite3_bind_int(stmt, idx++, school_id);
    sqlite3_bind_int(stmt, idx++, limit);
    sqlite3_bind_int(stmt, idx, offset);

    std::vector<Student> results;
    while (sqlite3_step(stmt) == SQLITE_ROW) {
        results.push_back(read_student_row(stmt));
    }
    sqlite3_finalize(stmt);
    return results;
}

bool Database::update_student(const Student& student) {
    const std::string sql =
        "UPDATE students SET user_id = ?, school_id = ?, student_number = ?, "
        "grade_level = ?, enrollment_status = ?, enrollment_date = ?, "
        "date_of_birth = ?, gender = ?, address = ?, emergency_contact = ?, "
        "emergency_phone = ?, medical_notes = ?, updated_at = ? WHERE id = ?;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;

    std::string now = current_timestamp();

    sqlite3_bind_int(stmt, 1, student.user_id);
    sqlite3_bind_int(stmt, 2, student.school_id);
    sqlite3_bind_text(stmt, 3, student.student_number.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 4, student.grade_level.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 5, student.enrollment_status.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 6, student.enrollment_date.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 7, student.date_of_birth.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 8, student.gender.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 9, student.address.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 10, student.emergency_contact.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 11, student.emergency_phone.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 12, student.medical_notes.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 13, now.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 14, student.id);

    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    return rc == SQLITE_DONE && sqlite3_changes(db_) > 0;
}

bool Database::soft_delete_student(int id) {
    const std::string sql = "UPDATE students SET deleted_at = ? WHERE id = ?;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;

    std::string now = current_timestamp();
    sqlite3_bind_text(stmt, 1, now.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 2, id);

    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    return rc == SQLITE_DONE && sqlite3_changes(db_) > 0;
}

// ---------------------------------------------------------------------------
// Course operations
// ---------------------------------------------------------------------------

bool Database::create_course(Course& course) {
    const std::string sql =
        "INSERT INTO courses (school_id, teacher_id, name, code, description, "
        "grade_level, term, max_students, is_active, created_at, updated_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;

    std::string now = current_timestamp();
    course.created_at = now;
    course.updated_at = now;

    sqlite3_bind_int(stmt, 1, course.school_id);
    if (course.teacher_id > 0)
        sqlite3_bind_int(stmt, 2, course.teacher_id);
    else
        sqlite3_bind_null(stmt, 2);
    sqlite3_bind_text(stmt, 3, course.name.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 4, course.code.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 5, course.description.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 6, course.grade_level.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 7, course.term.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 8, course.max_students);
    sqlite3_bind_int(stmt, 9, course.is_active ? 1 : 0);
    sqlite3_bind_text(stmt, 10, course.created_at.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 11, course.updated_at.c_str(), -1, SQLITE_TRANSIENT);

    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);

    if (rc != SQLITE_DONE) return false;

    course.id = static_cast<int>(sqlite3_last_insert_rowid(db_));
    return true;
}

static Course read_course_row(sqlite3_stmt* stmt) {
    auto col_text = [&](int col) -> std::string {
        const unsigned char* p = sqlite3_column_text(stmt, col);
        return p ? reinterpret_cast<const char*>(p) : "";
    };

    Course c;
    c.id           = sqlite3_column_int(stmt, 0);
    c.school_id    = sqlite3_column_int(stmt, 1);
    c.teacher_id   = sqlite3_column_int(stmt, 2);
    c.name         = col_text(3);
    c.code         = col_text(4);
    c.description  = col_text(5);
    c.grade_level  = col_text(6);
    c.term         = col_text(7);
    c.max_students = sqlite3_column_int(stmt, 8);
    c.is_active    = sqlite3_column_int(stmt, 9) != 0;
    c.created_at   = col_text(10);
    c.updated_at   = col_text(11);
    return c;
}

static const char* COURSE_COLS =
    "id, school_id, teacher_id, name, code, description, grade_level, "
    "term, max_students, is_active, created_at, updated_at";

Course Database::get_course_by_id(int id) {
    std::string sql = "SELECT ";
    sql += COURSE_COLS;
    sql += " FROM courses WHERE id = ?;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return Course{};

    sqlite3_bind_int(stmt, 1, id);

    Course c;
    if (sqlite3_step(stmt) == SQLITE_ROW) {
        c = read_course_row(stmt);
    }
    sqlite3_finalize(stmt);
    return c;
}

std::vector<Course> Database::list_courses(int school_id, int limit, int offset) {
    std::string sql = "SELECT ";
    sql += COURSE_COLS;
    sql += " FROM courses WHERE 1=1";

    if (school_id > 0) sql += " AND school_id = ?";
    sql += " ORDER BY id LIMIT ? OFFSET ?;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return {};

    int idx = 1;
    if (school_id > 0) sqlite3_bind_int(stmt, idx++, school_id);
    sqlite3_bind_int(stmt, idx++, limit);
    sqlite3_bind_int(stmt, idx, offset);

    std::vector<Course> results;
    while (sqlite3_step(stmt) == SQLITE_ROW) {
        results.push_back(read_course_row(stmt));
    }
    sqlite3_finalize(stmt);
    return results;
}

bool Database::update_course(const Course& course) {
    const std::string sql =
        "UPDATE courses SET school_id = ?, teacher_id = ?, name = ?, code = ?, "
        "description = ?, grade_level = ?, term = ?, max_students = ?, "
        "is_active = ?, updated_at = ? WHERE id = ?;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;

    std::string now = current_timestamp();

    sqlite3_bind_int(stmt, 1, course.school_id);
    if (course.teacher_id > 0)
        sqlite3_bind_int(stmt, 2, course.teacher_id);
    else
        sqlite3_bind_null(stmt, 2);
    sqlite3_bind_text(stmt, 3, course.name.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 4, course.code.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 5, course.description.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 6, course.grade_level.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 7, course.term.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 8, course.max_students);
    sqlite3_bind_int(stmt, 9, course.is_active ? 1 : 0);
    sqlite3_bind_text(stmt, 10, now.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 11, course.id);

    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    return rc == SQLITE_DONE && sqlite3_changes(db_) > 0;
}

bool Database::enroll_student(int course_id, int student_id) {
    const std::string sql =
        "INSERT OR IGNORE INTO course_enrollments (course_id, student_id, enrolled_at) "
        "VALUES (?, ?, ?);";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;

    std::string now = current_timestamp();
    sqlite3_bind_int(stmt, 1, course_id);
    sqlite3_bind_int(stmt, 2, student_id);
    sqlite3_bind_text(stmt, 3, now.c_str(), -1, SQLITE_TRANSIENT);

    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    return rc == SQLITE_DONE;
}

bool Database::unenroll_student(int course_id, int student_id) {
    const std::string sql =
        "DELETE FROM course_enrollments WHERE course_id = ? AND student_id = ?;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;

    sqlite3_bind_int(stmt, 1, course_id);
    sqlite3_bind_int(stmt, 2, student_id);

    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    return rc == SQLITE_DONE && sqlite3_changes(db_) > 0;
}

std::vector<Student> Database::get_course_students(int course_id) {
    std::string sql =
          "SELECT s.id, s.user_id, s.school_id, s.student_number, s.grade_level, "
          "s.enrollment_status, s.enrollment_date, s.date_of_birth, s.gender, "
          "s.address, s.emergency_contact, s.emergency_phone, s.medical_notes, "
          "s.created_at, s.updated_at, s.deleted_at "
          "FROM students s "
          "INNER JOIN course_enrollments ce ON ce.student_id = s.id "
          "WHERE ce.course_id = ? ORDER BY s.id;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return {};

    sqlite3_bind_int(stmt, 1, course_id);

    std::vector<Student> results;
    while (sqlite3_step(stmt) == SQLITE_ROW) {
        results.push_back(read_student_row(stmt));
    }
    sqlite3_finalize(stmt);
    return results;
}

// ---------------------------------------------------------------------------
// Gradebook operations
// ---------------------------------------------------------------------------

bool Database::create_grade(GradebookEntry& entry) {
    const std::string sql =
        "INSERT INTO gradebook_entries (course_id, student_id, teacher_id, "
        "assignment_name, category, score, max_score, weight, comments, "
        "graded_at, created_at, updated_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;

    std::string now = current_timestamp();
    entry.created_at = now;
    entry.updated_at = now;
    if (entry.graded_at.empty()) entry.graded_at = now;

    sqlite3_bind_int(stmt, 1, entry.course_id);
    sqlite3_bind_int(stmt, 2, entry.student_id);
    if (entry.teacher_id > 0)
        sqlite3_bind_int(stmt, 3, entry.teacher_id);
    else
        sqlite3_bind_null(stmt, 3);
    sqlite3_bind_text(stmt, 4, entry.assignment_name.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 5, entry.category.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_double(stmt, 6, entry.score);
    sqlite3_bind_double(stmt, 7, entry.max_score);
    sqlite3_bind_double(stmt, 8, entry.weight);
    sqlite3_bind_text(stmt, 9, entry.comments.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 10, entry.graded_at.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 11, entry.created_at.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 12, entry.updated_at.c_str(), -1, SQLITE_TRANSIENT);

    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);

    if (rc != SQLITE_DONE) return false;

    entry.id = static_cast<int>(sqlite3_last_insert_rowid(db_));
    return true;
}

static GradebookEntry read_grade_row(sqlite3_stmt* stmt) {
    auto col_text = [&](int col) -> std::string {
        const unsigned char* p = sqlite3_column_text(stmt, col);
        return p ? reinterpret_cast<const char*>(p) : "";
    };

    GradebookEntry g;
    g.id              = sqlite3_column_int(stmt, 0);
    g.course_id       = sqlite3_column_int(stmt, 1);
    g.student_id      = sqlite3_column_int(stmt, 2);
    g.teacher_id      = sqlite3_column_int(stmt, 3);
    g.assignment_name = col_text(4);
    g.category        = col_text(5);
    g.score           = sqlite3_column_double(stmt, 6);
    g.max_score       = sqlite3_column_double(stmt, 7);
    g.weight          = sqlite3_column_double(stmt, 8);
    g.comments        = col_text(9);
    g.graded_at       = col_text(10);
    g.created_at      = col_text(11);
    g.updated_at      = col_text(12);
    return g;
}

static const char* GRADE_COLS =
    "id, course_id, student_id, teacher_id, assignment_name, category, "
    "score, max_score, weight, comments, graded_at, created_at, updated_at";

GradebookEntry Database::get_grade_by_id(int id) {
    std::string sql = "SELECT ";
    sql += GRADE_COLS;
    sql += " FROM gradebook_entries WHERE id = ?;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return GradebookEntry{};

    sqlite3_bind_int(stmt, 1, id);

    GradebookEntry g;
    if (sqlite3_step(stmt) == SQLITE_ROW) {
        g = read_grade_row(stmt);
    }
    sqlite3_finalize(stmt);
    return g;
}

std::vector<GradebookEntry> Database::list_grades(int course_id, int student_id) {
    std::string sql = "SELECT ";
    sql += GRADE_COLS;
    sql += " FROM gradebook_entries WHERE 1=1";

    if (course_id > 0) sql += " AND course_id = ?";
    if (student_id > 0) sql += " AND student_id = ?";
    sql += " ORDER BY id;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return {};

    int idx = 1;
    if (course_id > 0) sqlite3_bind_int(stmt, idx++, course_id);
    if (student_id > 0) sqlite3_bind_int(stmt, idx, student_id);

    std::vector<GradebookEntry> results;
    while (sqlite3_step(stmt) == SQLITE_ROW) {
        results.push_back(read_grade_row(stmt));
    }
    sqlite3_finalize(stmt);
    return results;
}

bool Database::update_grade(const GradebookEntry& entry) {
    const std::string sql =
        "UPDATE gradebook_entries SET course_id = ?, student_id = ?, "
        "teacher_id = ?, assignment_name = ?, category = ?, score = ?, "
        "max_score = ?, weight = ?, comments = ?, graded_at = ?, "
        "updated_at = ? WHERE id = ?;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;

    std::string now = current_timestamp();

    sqlite3_bind_int(stmt, 1, entry.course_id);
    sqlite3_bind_int(stmt, 2, entry.student_id);
    if (entry.teacher_id > 0)
        sqlite3_bind_int(stmt, 3, entry.teacher_id);
    else
        sqlite3_bind_null(stmt, 3);
    sqlite3_bind_text(stmt, 4, entry.assignment_name.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 5, entry.category.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_double(stmt, 6, entry.score);
    sqlite3_bind_double(stmt, 7, entry.max_score);
    sqlite3_bind_double(stmt, 8, entry.weight);
    sqlite3_bind_text(stmt, 9, entry.comments.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 10, entry.graded_at.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 11, now.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 12, entry.id);

    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    return rc == SQLITE_DONE && sqlite3_changes(db_) > 0;
}

bool Database::delete_grade(int id) {
    const std::string sql = "DELETE FROM gradebook_entries WHERE id = ?;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;

    sqlite3_bind_int(stmt, 1, id);

    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    return rc == SQLITE_DONE && sqlite3_changes(db_) > 0;
}

double Database::calculate_student_average(int student_id, int course_id) {
    const std::string sql =
        "SELECT score, max_score, weight FROM gradebook_entries "
        "WHERE student_id = ? AND course_id = ?;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return 0.0;

    sqlite3_bind_int(stmt, 1, student_id);
    sqlite3_bind_int(stmt, 2, course_id);

    double weighted_sum = 0.0;
    double total_weight = 0.0;

    while (sqlite3_step(stmt) == SQLITE_ROW) {
        double score     = sqlite3_column_double(stmt, 0);
        double max_score = sqlite3_column_double(stmt, 1);
        double weight    = sqlite3_column_double(stmt, 2);

        if (max_score > 0.0) {
            weighted_sum += (score / max_score) * weight;
            total_weight += weight;
        }
    }
    sqlite3_finalize(stmt);

    if (total_weight <= 0.0) return 0.0;
    return (weighted_sum / total_weight) * 100.0;
}

// ---------------------------------------------------------------------------
// Attendance operations
// ---------------------------------------------------------------------------

bool Database::create_attendance(AttendanceRecord& record) {
    const std::string sql =
        "INSERT INTO attendance_records (student_id, course_id, recorded_by, "
        "date, status, method, notes, created_at, updated_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;

    std::string now = current_timestamp();
    record.created_at = now;
    record.updated_at = now;

    sqlite3_bind_int(stmt, 1, record.student_id);
    sqlite3_bind_int(stmt, 2, record.course_id);
    if (record.recorded_by > 0)
        sqlite3_bind_int(stmt, 3, record.recorded_by);
    else
        sqlite3_bind_null(stmt, 3);
    sqlite3_bind_text(stmt, 4, record.date.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 5, record.status.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 6, record.method.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 7, record.notes.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 8, record.created_at.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 9, record.updated_at.c_str(), -1, SQLITE_TRANSIENT);

    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);

    if (rc != SQLITE_DONE) return false;

    record.id = static_cast<int>(sqlite3_last_insert_rowid(db_));
    return true;
}

static AttendanceRecord read_attendance_row(sqlite3_stmt* stmt) {
    auto col_text = [&](int col) -> std::string {
        const unsigned char* p = sqlite3_column_text(stmt, col);
        return p ? reinterpret_cast<const char*>(p) : "";
    };

    AttendanceRecord r;
    r.id          = sqlite3_column_int(stmt, 0);
    r.student_id  = sqlite3_column_int(stmt, 1);
    r.course_id   = sqlite3_column_int(stmt, 2);
    r.recorded_by = sqlite3_column_int(stmt, 3);
    r.date        = col_text(4);
    r.status      = col_text(5);
    r.method      = col_text(6);
    r.notes       = col_text(7);
    r.created_at  = col_text(8);
    r.updated_at  = col_text(9);
    return r;
}

static const char* ATTENDANCE_COLS =
    "id, student_id, course_id, recorded_by, date, status, method, "
    "notes, created_at, updated_at";

std::vector<AttendanceRecord> Database::list_attendance(int student_id, int course_id,
                                                         const std::string& date) {
    std::string sql = "SELECT ";
    sql += ATTENDANCE_COLS;
    sql += " FROM attendance_records WHERE 1=1";

    if (student_id > 0) sql += " AND student_id = ?";
    if (course_id > 0) sql += " AND course_id = ?";
    if (!date.empty()) sql += " AND date = ?";
    sql += " ORDER BY id;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return {};

    int idx = 1;
    if (student_id > 0) sqlite3_bind_int(stmt, idx++, student_id);
    if (course_id > 0) sqlite3_bind_int(stmt, idx++, course_id);
    if (!date.empty()) sqlite3_bind_text(stmt, idx, date.c_str(), -1, SQLITE_TRANSIENT);

    std::vector<AttendanceRecord> results;
    while (sqlite3_step(stmt) == SQLITE_ROW) {
        results.push_back(read_attendance_row(stmt));
    }
    sqlite3_finalize(stmt);
    return results;
}

bool Database::update_attendance(const AttendanceRecord& record) {
    const std::string sql =
        "UPDATE attendance_records SET student_id = ?, course_id = ?, "
        "recorded_by = ?, date = ?, status = ?, method = ?, notes = ?, "
        "updated_at = ? WHERE id = ?;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;

    std::string now = current_timestamp();

    sqlite3_bind_int(stmt, 1, record.student_id);
    sqlite3_bind_int(stmt, 2, record.course_id);
    if (record.recorded_by > 0)
        sqlite3_bind_int(stmt, 3, record.recorded_by);
    else
        sqlite3_bind_null(stmt, 3);
    sqlite3_bind_text(stmt, 4, record.date.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 5, record.status.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 6, record.method.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 7, record.notes.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 8, now.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 9, record.id);

    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    return rc == SQLITE_DONE && sqlite3_changes(db_) > 0;
}

// ---------------------------------------------------------------------------
// Invoice operations
// ---------------------------------------------------------------------------

bool Database::create_invoice(Invoice& invoice) {
    const std::string sql =
        "INSERT INTO invoices (school_id, student_id, invoice_number, description, "
        "amount, paid_amount, status, due_date, created_at, updated_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;

    std::string now = current_timestamp();
    invoice.created_at = now;
    invoice.updated_at = now;
    if (invoice.status.empty()) invoice.status = "draft";

    sqlite3_bind_int(stmt, 1, invoice.school_id);
    if (invoice.student_id > 0)
        sqlite3_bind_int(stmt, 2, invoice.student_id);
    else
        sqlite3_bind_null(stmt, 2);
    sqlite3_bind_text(stmt, 3, invoice.invoice_number.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 4, invoice.description.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_double(stmt, 5, invoice.amount);
    sqlite3_bind_double(stmt, 6, invoice.paid_amount);
    sqlite3_bind_text(stmt, 7, invoice.status.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 8, invoice.due_date.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 9, invoice.created_at.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 10, invoice.updated_at.c_str(), -1, SQLITE_TRANSIENT);

    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);

    if (rc != SQLITE_DONE) return false;
    invoice.id = static_cast<int>(sqlite3_last_insert_rowid(db_));
    return true;
}

Invoice Database::get_invoice_by_id(int id) {
    Invoice inv;
    const std::string sql = "SELECT id, school_id, student_id, invoice_number, description, "
        "amount, paid_amount, status, due_date, paid_date, created_at, updated_at "
        "FROM invoices WHERE id = ?;";
    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return inv;
    sqlite3_bind_int(stmt, 1, id);
    if (sqlite3_step(stmt) == SQLITE_ROW) {
        inv.id = sqlite3_column_int(stmt, 0);
        inv.school_id = sqlite3_column_int(stmt, 1);
        inv.student_id = sqlite3_column_int(stmt, 2);
        inv.invoice_number = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 3) ? sqlite3_column_text(stmt, 3) : reinterpret_cast<const unsigned char*>(""));
        inv.description = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 4) ? sqlite3_column_text(stmt, 4) : reinterpret_cast<const unsigned char*>(""));
        inv.amount = sqlite3_column_double(stmt, 5);
        inv.paid_amount = sqlite3_column_double(stmt, 6);
        inv.status = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 7) ? sqlite3_column_text(stmt, 7) : reinterpret_cast<const unsigned char*>(""));
        inv.due_date = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 8) ? sqlite3_column_text(stmt, 8) : reinterpret_cast<const unsigned char*>(""));
        inv.paid_date = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 9) ? sqlite3_column_text(stmt, 9) : reinterpret_cast<const unsigned char*>(""));
        inv.created_at = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 10) ? sqlite3_column_text(stmt, 10) : reinterpret_cast<const unsigned char*>(""));
        inv.updated_at = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 11) ? sqlite3_column_text(stmt, 11) : reinterpret_cast<const unsigned char*>(""));
    }
    sqlite3_finalize(stmt);
    return inv;
}

std::vector<Invoice> Database::list_invoices(int school_id, int student_id) {
    std::string sql = "SELECT id, school_id, student_id, invoice_number, description, "
        "amount, paid_amount, status, due_date, paid_date, created_at, updated_at FROM invoices";
    std::vector<std::string> conditions;
    if (school_id > 0) conditions.push_back("school_id = ?");
    if (student_id > 0) conditions.push_back("student_id = ?");
    if (!conditions.empty()) {
        sql += " WHERE " + conditions[0];
        for (size_t i = 1; i < conditions.size(); i++) sql += " AND " + conditions[i];
    }
    sql += " ORDER BY created_at DESC;";

    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return {};

    int idx = 1;
    if (school_id > 0) sqlite3_bind_int(stmt, idx++, school_id);
    if (student_id > 0) sqlite3_bind_int(stmt, idx++, student_id);

    std::vector<Invoice> results;
    while (sqlite3_step(stmt) == SQLITE_ROW) {
        Invoice inv;
        inv.id = sqlite3_column_int(stmt, 0);
        inv.school_id = sqlite3_column_int(stmt, 1);
        inv.student_id = sqlite3_column_int(stmt, 2);
        inv.invoice_number = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 3) ? sqlite3_column_text(stmt, 3) : reinterpret_cast<const unsigned char*>(""));
        inv.description = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 4) ? sqlite3_column_text(stmt, 4) : reinterpret_cast<const unsigned char*>(""));
        inv.amount = sqlite3_column_double(stmt, 5);
        inv.paid_amount = sqlite3_column_double(stmt, 6);
        inv.status = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 7) ? sqlite3_column_text(stmt, 7) : reinterpret_cast<const unsigned char*>(""));
        inv.due_date = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 8) ? sqlite3_column_text(stmt, 8) : reinterpret_cast<const unsigned char*>(""));
        inv.paid_date = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 9) ? sqlite3_column_text(stmt, 9) : reinterpret_cast<const unsigned char*>(""));
        inv.created_at = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 10) ? sqlite3_column_text(stmt, 10) : reinterpret_cast<const unsigned char*>(""));
        inv.updated_at = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 11) ? sqlite3_column_text(stmt, 11) : reinterpret_cast<const unsigned char*>(""));
        results.push_back(inv);
    }
    sqlite3_finalize(stmt);
    return results;
}

bool Database::update_invoice(const Invoice& invoice) {
    const std::string sql =
        "UPDATE invoices SET description = ?, amount = ?, paid_amount = ?, "
        "status = ?, due_date = ?, paid_date = ?, updated_at = ? WHERE id = ?;";
    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;
    std::string now = current_timestamp();
    sqlite3_bind_text(stmt, 1, invoice.description.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_double(stmt, 2, invoice.amount);
    sqlite3_bind_double(stmt, 3, invoice.paid_amount);
    sqlite3_bind_text(stmt, 4, invoice.status.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 5, invoice.due_date.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 6, invoice.paid_date.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 7, now.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 8, invoice.id);
    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    return rc == SQLITE_DONE;
}

// ---------------------------------------------------------------------------
// Payment operations
// ---------------------------------------------------------------------------

bool Database::create_payment(Payment& payment) {
    const std::string sql =
        "INSERT INTO payments (invoice_id, student_id, amount, method, reference, status, created_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?);";
    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;
    std::string now = current_timestamp();
    payment.created_at = now;
    if (payment.status.empty()) payment.status = "pending";
    sqlite3_bind_int(stmt, 1, payment.invoice_id);
    if (payment.student_id > 0) sqlite3_bind_int(stmt, 2, payment.student_id);
    else sqlite3_bind_null(stmt, 2);
    sqlite3_bind_double(stmt, 3, payment.amount);
    sqlite3_bind_text(stmt, 4, payment.method.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 5, payment.reference.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 6, payment.status.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 7, payment.created_at.c_str(), -1, SQLITE_TRANSIENT);
    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    if (rc != SQLITE_DONE) return false;
    payment.id = static_cast<int>(sqlite3_last_insert_rowid(db_));
    return true;
}

std::vector<Payment> Database::list_payments(int invoice_id, int student_id) {
    std::string sql = "SELECT id, invoice_id, student_id, amount, method, reference, status, created_at FROM payments";
    std::vector<std::string> conds;
    if (invoice_id > 0) conds.push_back("invoice_id = ?");
    if (student_id > 0) conds.push_back("student_id = ?");
    if (!conds.empty()) { sql += " WHERE " + conds[0]; for (size_t i=1;i<conds.size();i++) sql += " AND " + conds[i]; }
    sql += " ORDER BY created_at DESC;";
    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return {};
    int idx = 1;
    if (invoice_id > 0) sqlite3_bind_int(stmt, idx++, invoice_id);
    if (student_id > 0) sqlite3_bind_int(stmt, idx++, student_id);
    std::vector<Payment> results;
    while (sqlite3_step(stmt) == SQLITE_ROW) {
        Payment p;
        p.id = sqlite3_column_int(stmt, 0);
        p.invoice_id = sqlite3_column_int(stmt, 1);
        p.student_id = sqlite3_column_int(stmt, 2);
        p.amount = sqlite3_column_double(stmt, 3);
        p.method = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 4) ? sqlite3_column_text(stmt, 4) : reinterpret_cast<const unsigned char*>(""));
        p.reference = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 5) ? sqlite3_column_text(stmt, 5) : reinterpret_cast<const unsigned char*>(""));
        p.status = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 6) ? sqlite3_column_text(stmt, 6) : reinterpret_cast<const unsigned char*>(""));
        p.created_at = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 7) ? sqlite3_column_text(stmt, 7) : reinterpret_cast<const unsigned char*>(""));
        results.push_back(p);
    }
    sqlite3_finalize(stmt);
    return results;
}

// ---------------------------------------------------------------------------
// Health record operations
// ---------------------------------------------------------------------------

bool Database::create_health_record(HealthRecord& record) {
    const std::string sql =
        "INSERT INTO health_records (student_id, record_type, title, description, severity, date, provider, notes, created_at, updated_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);";
    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;
    std::string now = current_timestamp();
    record.created_at = now;
    record.updated_at = now;
    sqlite3_bind_int(stmt, 1, record.student_id);
    sqlite3_bind_text(stmt, 2, record.record_type.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 3, record.title.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 4, record.description.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 5, record.severity.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 6, record.date.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 7, record.provider.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 8, record.notes.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 9, record.created_at.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 10, record.updated_at.c_str(), -1, SQLITE_TRANSIENT);
    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    if (rc != SQLITE_DONE) return false;
    record.id = static_cast<int>(sqlite3_last_insert_rowid(db_));
    return true;
}

HealthRecord Database::get_health_record_by_id(int id) {
    HealthRecord r;
    const std::string sql = "SELECT id, student_id, record_type, title, description, severity, date, provider, notes, created_at, updated_at FROM health_records WHERE id = ?;";
    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return r;
    sqlite3_bind_int(stmt, 1, id);
    if (sqlite3_step(stmt) == SQLITE_ROW) {
        r.id = sqlite3_column_int(stmt, 0);
        r.student_id = sqlite3_column_int(stmt, 1);
        r.record_type = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 2) ? sqlite3_column_text(stmt, 2) : reinterpret_cast<const unsigned char*>(""));
        r.title = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 3) ? sqlite3_column_text(stmt, 3) : reinterpret_cast<const unsigned char*>(""));
        r.description = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 4) ? sqlite3_column_text(stmt, 4) : reinterpret_cast<const unsigned char*>(""));
        r.severity = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 5) ? sqlite3_column_text(stmt, 5) : reinterpret_cast<const unsigned char*>(""));
        r.date = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 6) ? sqlite3_column_text(stmt, 6) : reinterpret_cast<const unsigned char*>(""));
        r.provider = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 7) ? sqlite3_column_text(stmt, 7) : reinterpret_cast<const unsigned char*>(""));
        r.notes = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 8) ? sqlite3_column_text(stmt, 8) : reinterpret_cast<const unsigned char*>(""));
        r.created_at = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 9) ? sqlite3_column_text(stmt, 9) : reinterpret_cast<const unsigned char*>(""));
        r.updated_at = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 10) ? sqlite3_column_text(stmt, 10) : reinterpret_cast<const unsigned char*>(""));
    }
    sqlite3_finalize(stmt);
    return r;
}

std::vector<HealthRecord> Database::list_health_records(int student_id) {
    std::string sql = "SELECT id, student_id, record_type, title, description, severity, date, provider, notes, created_at, updated_at FROM health_records";
    if (student_id > 0) sql += " WHERE student_id = ?";
    sql += " ORDER BY date DESC;";
    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return {};
    if (student_id > 0) sqlite3_bind_int(stmt, 1, student_id);
    std::vector<HealthRecord> results;
    while (sqlite3_step(stmt) == SQLITE_ROW) {
        HealthRecord r;
        r.id = sqlite3_column_int(stmt, 0);
        r.student_id = sqlite3_column_int(stmt, 1);
        r.record_type = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 2) ? sqlite3_column_text(stmt, 2) : reinterpret_cast<const unsigned char*>(""));
        r.title = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 3) ? sqlite3_column_text(stmt, 3) : reinterpret_cast<const unsigned char*>(""));
        r.description = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 4) ? sqlite3_column_text(stmt, 4) : reinterpret_cast<const unsigned char*>(""));
        r.severity = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 5) ? sqlite3_column_text(stmt, 5) : reinterpret_cast<const unsigned char*>(""));
        r.date = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 6) ? sqlite3_column_text(stmt, 6) : reinterpret_cast<const unsigned char*>(""));
        r.provider = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 7) ? sqlite3_column_text(stmt, 7) : reinterpret_cast<const unsigned char*>(""));
        r.notes = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 8) ? sqlite3_column_text(stmt, 8) : reinterpret_cast<const unsigned char*>(""));
        r.created_at = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 9) ? sqlite3_column_text(stmt, 9) : reinterpret_cast<const unsigned char*>(""));
        r.updated_at = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 10) ? sqlite3_column_text(stmt, 10) : reinterpret_cast<const unsigned char*>(""));
        results.push_back(r);
    }
    sqlite3_finalize(stmt);
    return results;
}

bool Database::update_health_record(const HealthRecord& record) {
    const std::string sql =
        "UPDATE health_records SET record_type = ?, title = ?, description = ?, severity = ?, "
        "date = ?, provider = ?, notes = ?, updated_at = ? WHERE id = ?;";
    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;
    std::string now = current_timestamp();
    sqlite3_bind_text(stmt, 1, record.record_type.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 2, record.title.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 3, record.description.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 4, record.severity.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 5, record.date.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 6, record.provider.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 7, record.notes.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 8, now.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 9, record.id);
    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    return rc == SQLITE_DONE;
}

// ---------------------------------------------------------------------------
// Library operations
// ---------------------------------------------------------------------------

bool Database::create_book(LibraryBook& book) {
    const std::string sql =
        "INSERT INTO library_books (school_id, isbn, title, author, category, total_copies, available_copies, location, created_at, updated_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?);";
    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;
    std::string now = current_timestamp();
    book.created_at = now;
    book.updated_at = now;
    sqlite3_bind_int(stmt, 1, book.school_id);
    sqlite3_bind_text(stmt, 2, book.isbn.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 3, book.title.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 4, book.author.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 5, book.category.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 6, book.total_copies);
    sqlite3_bind_int(stmt, 7, book.available_copies);
    sqlite3_bind_text(stmt, 8, book.location.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 9, book.created_at.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 10, book.updated_at.c_str(), -1, SQLITE_TRANSIENT);
    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    if (rc != SQLITE_DONE) return false;
    book.id = static_cast<int>(sqlite3_last_insert_rowid(db_));
    return true;
}

LibraryBook Database::get_book_by_id(int id) {
    LibraryBook b;
    const std::string sql = "SELECT id, school_id, isbn, title, author, category, total_copies, available_copies, location, created_at, updated_at FROM library_books WHERE id = ?;";
    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return b;
    sqlite3_bind_int(stmt, 1, id);
    if (sqlite3_step(stmt) == SQLITE_ROW) {
        b.id = sqlite3_column_int(stmt, 0);
        b.school_id = sqlite3_column_int(stmt, 1);
        b.isbn = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 2) ? sqlite3_column_text(stmt, 2) : reinterpret_cast<const unsigned char*>(""));
        b.title = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 3) ? sqlite3_column_text(stmt, 3) : reinterpret_cast<const unsigned char*>(""));
        b.author = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 4) ? sqlite3_column_text(stmt, 4) : reinterpret_cast<const unsigned char*>(""));
        b.category = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 5) ? sqlite3_column_text(stmt, 5) : reinterpret_cast<const unsigned char*>(""));
        b.total_copies = sqlite3_column_int(stmt, 6);
        b.available_copies = sqlite3_column_int(stmt, 7);
        b.location = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 8) ? sqlite3_column_text(stmt, 8) : reinterpret_cast<const unsigned char*>(""));
        b.created_at = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 9) ? sqlite3_column_text(stmt, 9) : reinterpret_cast<const unsigned char*>(""));
        b.updated_at = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 10) ? sqlite3_column_text(stmt, 10) : reinterpret_cast<const unsigned char*>(""));
    }
    sqlite3_finalize(stmt);
    return b;
}

std::vector<LibraryBook> Database::list_books(int school_id) {
    std::string sql = "SELECT id, school_id, isbn, title, author, category, total_copies, available_copies, location, created_at, updated_at FROM library_books";
    if (school_id > 0) sql += " WHERE school_id = ?";
    sql += " ORDER BY title ASC;";
    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return {};
    if (school_id > 0) sqlite3_bind_int(stmt, 1, school_id);
    std::vector<LibraryBook> results;
    while (sqlite3_step(stmt) == SQLITE_ROW) {
        LibraryBook b;
        b.id = sqlite3_column_int(stmt, 0);
        b.school_id = sqlite3_column_int(stmt, 1);
        b.isbn = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 2) ? sqlite3_column_text(stmt, 2) : reinterpret_cast<const unsigned char*>(""));
        b.title = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 3) ? sqlite3_column_text(stmt, 3) : reinterpret_cast<const unsigned char*>(""));
        b.author = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 4) ? sqlite3_column_text(stmt, 4) : reinterpret_cast<const unsigned char*>(""));
        b.category = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 5) ? sqlite3_column_text(stmt, 5) : reinterpret_cast<const unsigned char*>(""));
        b.total_copies = sqlite3_column_int(stmt, 6);
        b.available_copies = sqlite3_column_int(stmt, 7);
        b.location = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 8) ? sqlite3_column_text(stmt, 8) : reinterpret_cast<const unsigned char*>(""));
        b.created_at = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 9) ? sqlite3_column_text(stmt, 9) : reinterpret_cast<const unsigned char*>(""));
        b.updated_at = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 10) ? sqlite3_column_text(stmt, 10) : reinterpret_cast<const unsigned char*>(""));
        results.push_back(b);
    }
    sqlite3_finalize(stmt);
    return results;
}

bool Database::update_book(const LibraryBook& book) {
    const std::string sql =
        "UPDATE library_books SET isbn = ?, title = ?, author = ?, category = ?, "
        "total_copies = ?, available_copies = ?, location = ?, updated_at = ? WHERE id = ?;";
    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;
    std::string now = current_timestamp();
    sqlite3_bind_text(stmt, 1, book.isbn.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 2, book.title.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 3, book.author.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 4, book.category.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 5, book.total_copies);
    sqlite3_bind_int(stmt, 6, book.available_copies);
    sqlite3_bind_text(stmt, 7, book.location.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 8, now.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 9, book.id);
    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    return rc == SQLITE_DONE;
}

bool Database::create_checkout(LibraryCheckout& checkout) {
    const std::string sql =
        "INSERT INTO library_checkouts (book_id, student_id, checkout_date, due_date, status, created_at) "
        "VALUES (?, ?, ?, ?, ?, ?);";
    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;
    std::string now = current_timestamp();
    checkout.created_at = now;
    if (checkout.status.empty()) checkout.status = "checked_out";
    sqlite3_bind_int(stmt, 1, checkout.book_id);
    sqlite3_bind_int(stmt, 2, checkout.student_id);
    sqlite3_bind_text(stmt, 3, checkout.checkout_date.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 4, checkout.due_date.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 5, checkout.status.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 6, checkout.created_at.c_str(), -1, SQLITE_TRANSIENT);
    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    if (rc != SQLITE_DONE) return false;
    checkout.id = static_cast<int>(sqlite3_last_insert_rowid(db_));
    return true;
}

std::vector<LibraryCheckout> Database::list_checkouts(int student_id, int book_id) {
    std::string sql = "SELECT id, book_id, student_id, checkout_date, due_date, return_date, status, created_at FROM library_checkouts";
    std::vector<std::string> conds;
    if (student_id > 0) conds.push_back("student_id = ?");
    if (book_id > 0) conds.push_back("book_id = ?");
    if (!conds.empty()) { sql += " WHERE " + conds[0]; for (size_t i=1;i<conds.size();i++) sql += " AND " + conds[i]; }
    sql += " ORDER BY created_at DESC;";
    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return {};
    int idx = 1;
    if (student_id > 0) sqlite3_bind_int(stmt, idx++, student_id);
    if (book_id > 0) sqlite3_bind_int(stmt, idx++, book_id);
    std::vector<LibraryCheckout> results;
    while (sqlite3_step(stmt) == SQLITE_ROW) {
        LibraryCheckout c;
        c.id = sqlite3_column_int(stmt, 0);
        c.book_id = sqlite3_column_int(stmt, 1);
        c.student_id = sqlite3_column_int(stmt, 2);
        c.checkout_date = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 3) ? sqlite3_column_text(stmt, 3) : reinterpret_cast<const unsigned char*>(""));
        c.due_date = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 4) ? sqlite3_column_text(stmt, 4) : reinterpret_cast<const unsigned char*>(""));
        c.return_date = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 5) ? sqlite3_column_text(stmt, 5) : reinterpret_cast<const unsigned char*>(""));
        c.status = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 6) ? sqlite3_column_text(stmt, 6) : reinterpret_cast<const unsigned char*>(""));
        c.created_at = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 7) ? sqlite3_column_text(stmt, 7) : reinterpret_cast<const unsigned char*>(""));
        results.push_back(c);
    }
    sqlite3_finalize(stmt);
    return results;
}

bool Database::return_book(int checkout_id) {
    std::string now = current_timestamp();
    const std::string sql = "UPDATE library_checkouts SET return_date = ?, status = 'returned' WHERE id = ?;";
    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;
    sqlite3_bind_text(stmt, 1, now.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 2, checkout_id);
    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    return rc == SQLITE_DONE;
}

// ---------------------------------------------------------------------------
// Notification operations
// ---------------------------------------------------------------------------

bool Database::create_notification(Notification& notification) {
    const std::string sql =
        "INSERT INTO notifications (user_id, title, message, channel, status, created_at) "
        "VALUES (?, ?, ?, ?, ?, ?);";
    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;
    std::string now = current_timestamp();
    notification.created_at = now;
    if (notification.status.empty()) notification.status = "pending";
    if (notification.channel.empty()) notification.channel = "in_app";
    sqlite3_bind_int(stmt, 1, notification.user_id);
    sqlite3_bind_text(stmt, 2, notification.title.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 3, notification.message.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 4, notification.channel.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 5, notification.status.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 6, notification.created_at.c_str(), -1, SQLITE_TRANSIENT);
    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    if (rc != SQLITE_DONE) return false;
    notification.id = static_cast<int>(sqlite3_last_insert_rowid(db_));
    return true;
}

std::vector<Notification> Database::list_notifications(int user_id) {
    std::string sql = "SELECT id, user_id, title, message, channel, status, created_at, read_at FROM notifications";
    if (user_id > 0) sql += " WHERE user_id = ?";
    sql += " ORDER BY created_at DESC;";
    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return {};
    if (user_id > 0) sqlite3_bind_int(stmt, 1, user_id);
    std::vector<Notification> results;
    while (sqlite3_step(stmt) == SQLITE_ROW) {
        Notification n;
        n.id = sqlite3_column_int(stmt, 0);
        n.user_id = sqlite3_column_int(stmt, 1);
        n.title = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 2) ? sqlite3_column_text(stmt, 2) : reinterpret_cast<const unsigned char*>(""));
        n.message = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 3) ? sqlite3_column_text(stmt, 3) : reinterpret_cast<const unsigned char*>(""));
        n.channel = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 4) ? sqlite3_column_text(stmt, 4) : reinterpret_cast<const unsigned char*>(""));
        n.status = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 5) ? sqlite3_column_text(stmt, 5) : reinterpret_cast<const unsigned char*>(""));
        n.created_at = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 6) ? sqlite3_column_text(stmt, 6) : reinterpret_cast<const unsigned char*>(""));
        n.read_at = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 7) ? sqlite3_column_text(stmt, 7) : reinterpret_cast<const unsigned char*>(""));
        results.push_back(n);
    }
    sqlite3_finalize(stmt);
    return results;
}

bool Database::mark_notification_read(int id) {
    std::string now = current_timestamp();
    const std::string sql = "UPDATE notifications SET status = 'read', read_at = ? WHERE id = ?;";
    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;
    sqlite3_bind_text(stmt, 1, now.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 2, id);
    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    return rc == SQLITE_DONE;
}

// ---------------------------------------------------------------------------
// Lead operations
// ---------------------------------------------------------------------------

bool Database::create_lead(Lead& lead) {
    const std::string sql =
        "INSERT INTO leads (school_id, first_name, last_name, email, phone, source, status, grade_applying, notes, assigned_to, created_at, updated_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);";
    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;
    std::string now = current_timestamp();
    lead.created_at = now;
    lead.updated_at = now;
    if (lead.status.empty()) lead.status = "new";
    if (lead.source.empty()) lead.source = "website";
    sqlite3_bind_int(stmt, 1, lead.school_id);
    sqlite3_bind_text(stmt, 2, lead.first_name.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 3, lead.last_name.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 4, lead.email.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 5, lead.phone.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 6, lead.source.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 7, lead.status.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 8, lead.grade_applying.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 9, lead.notes.c_str(), -1, SQLITE_TRANSIENT);
    if (lead.assigned_to > 0) sqlite3_bind_int(stmt, 10, lead.assigned_to);
    else sqlite3_bind_null(stmt, 10);
    sqlite3_bind_text(stmt, 11, lead.created_at.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 12, lead.updated_at.c_str(), -1, SQLITE_TRANSIENT);
    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    if (rc != SQLITE_DONE) return false;
    lead.id = static_cast<int>(sqlite3_last_insert_rowid(db_));
    return true;
}

Lead Database::get_lead_by_id(int id) {
    Lead l;
    const std::string sql = "SELECT id, school_id, first_name, last_name, email, phone, source, status, grade_applying, notes, assigned_to, created_at, updated_at FROM leads WHERE id = ?;";
    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return l;
    sqlite3_bind_int(stmt, 1, id);
    if (sqlite3_step(stmt) == SQLITE_ROW) {
        l.id = sqlite3_column_int(stmt, 0);
        l.school_id = sqlite3_column_int(stmt, 1);
        l.first_name = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 2) ? sqlite3_column_text(stmt, 2) : reinterpret_cast<const unsigned char*>(""));
        l.last_name = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 3) ? sqlite3_column_text(stmt, 3) : reinterpret_cast<const unsigned char*>(""));
        l.email = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 4) ? sqlite3_column_text(stmt, 4) : reinterpret_cast<const unsigned char*>(""));
        l.phone = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 5) ? sqlite3_column_text(stmt, 5) : reinterpret_cast<const unsigned char*>(""));
        l.source = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 6) ? sqlite3_column_text(stmt, 6) : reinterpret_cast<const unsigned char*>(""));
        l.status = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 7) ? sqlite3_column_text(stmt, 7) : reinterpret_cast<const unsigned char*>(""));
        l.grade_applying = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 8) ? sqlite3_column_text(stmt, 8) : reinterpret_cast<const unsigned char*>(""));
        l.notes = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 9) ? sqlite3_column_text(stmt, 9) : reinterpret_cast<const unsigned char*>(""));
        l.assigned_to = sqlite3_column_int(stmt, 10);
        l.created_at = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 11) ? sqlite3_column_text(stmt, 11) : reinterpret_cast<const unsigned char*>(""));
        l.updated_at = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 12) ? sqlite3_column_text(stmt, 12) : reinterpret_cast<const unsigned char*>(""));
    }
    sqlite3_finalize(stmt);
    return l;
}

std::vector<Lead> Database::list_leads(int school_id) {
    std::string sql = "SELECT id, school_id, first_name, last_name, email, phone, source, status, grade_applying, notes, assigned_to, created_at, updated_at FROM leads";
    if (school_id > 0) sql += " WHERE school_id = ?";
    sql += " ORDER BY created_at DESC;";
    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return {};
    if (school_id > 0) sqlite3_bind_int(stmt, 1, school_id);
    std::vector<Lead> results;
    while (sqlite3_step(stmt) == SQLITE_ROW) {
        Lead l;
        l.id = sqlite3_column_int(stmt, 0);
        l.school_id = sqlite3_column_int(stmt, 1);
        l.first_name = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 2) ? sqlite3_column_text(stmt, 2) : reinterpret_cast<const unsigned char*>(""));
        l.last_name = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 3) ? sqlite3_column_text(stmt, 3) : reinterpret_cast<const unsigned char*>(""));
        l.email = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 4) ? sqlite3_column_text(stmt, 4) : reinterpret_cast<const unsigned char*>(""));
        l.phone = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 5) ? sqlite3_column_text(stmt, 5) : reinterpret_cast<const unsigned char*>(""));
        l.source = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 6) ? sqlite3_column_text(stmt, 6) : reinterpret_cast<const unsigned char*>(""));
        l.status = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 7) ? sqlite3_column_text(stmt, 7) : reinterpret_cast<const unsigned char*>(""));
        l.grade_applying = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 8) ? sqlite3_column_text(stmt, 8) : reinterpret_cast<const unsigned char*>(""));
        l.notes = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 9) ? sqlite3_column_text(stmt, 9) : reinterpret_cast<const unsigned char*>(""));
        l.assigned_to = sqlite3_column_int(stmt, 10);
        l.created_at = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 11) ? sqlite3_column_text(stmt, 11) : reinterpret_cast<const unsigned char*>(""));
        l.updated_at = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 12) ? sqlite3_column_text(stmt, 12) : reinterpret_cast<const unsigned char*>(""));
        results.push_back(l);
    }
    sqlite3_finalize(stmt);
    return results;
}

bool Database::update_lead(const Lead& lead) {
    const std::string sql =
        "UPDATE leads SET first_name = ?, last_name = ?, email = ?, phone = ?, source = ?, "
        "status = ?, grade_applying = ?, notes = ?, assigned_to = ?, updated_at = ? WHERE id = ?;";
    sqlite3_stmt* stmt = prepare(sql);
    if (!stmt) return false;
    std::string now = current_timestamp();
    sqlite3_bind_text(stmt, 1, lead.first_name.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 2, lead.last_name.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 3, lead.email.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 4, lead.phone.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 5, lead.source.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 6, lead.status.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 7, lead.grade_applying.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 8, lead.notes.c_str(), -1, SQLITE_TRANSIENT);
    if (lead.assigned_to > 0) sqlite3_bind_int(stmt, 9, lead.assigned_to);
    else sqlite3_bind_null(stmt, 9);
    sqlite3_bind_text(stmt, 10, now.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 11, lead.id);
    int rc = sqlite3_step(stmt);
    sqlite3_finalize(stmt);
    return rc == SQLITE_DONE;
}

} // namespace sis
