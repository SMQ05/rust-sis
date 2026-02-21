#include "server.h"
#include <iostream>
#include <csignal>
#include <cstdlib>

static sis::Server* g_server = nullptr;

void signal_handler(int signal) {
    std::cout << "\nReceived signal " << signal << ", shutting down..." << std::endl;
    if (g_server) {
        g_server->stop();
    }
}

int main(int argc, char* argv[]) {
    sis::ServerConfig config;

    // Parse environment variables or command-line args
    const char* env_port = std::getenv("SIS_PORT");
    if (env_port) config.port = std::atoi(env_port);

    const char* env_host = std::getenv("SIS_HOST");
    if (env_host) config.host = env_host;

    const char* env_db = std::getenv("SIS_DB_PATH");
    if (env_db) config.db_path = env_db;

    const char* env_secret = std::getenv("SIS_JWT_SECRET");
    if (env_secret) config.jwt_secret = env_secret;

    // Command-line overrides
    for (int i = 1; i < argc; i++) {
        std::string arg = argv[i];
        if (arg == "--port" && i + 1 < argc) {
            config.port = std::atoi(argv[++i]);
        } else if (arg == "--host" && i + 1 < argc) {
            config.host = argv[++i];
        } else if (arg == "--db" && i + 1 < argc) {
            config.db_path = argv[++i];
        } else if (arg == "--secret" && i + 1 < argc) {
            config.jwt_secret = argv[++i];
        } else if (arg == "--help") {
            std::cout << "SIS Backend (C++)" << std::endl;
            std::cout << "Usage: " << argv[0] << " [options]" << std::endl;
            std::cout << "Options:" << std::endl;
            std::cout << "  --port PORT    Server port (default: 8080, env: SIS_PORT)" << std::endl;
            std::cout << "  --host HOST    Server host (default: 0.0.0.0, env: SIS_HOST)" << std::endl;
            std::cout << "  --db PATH      Database path (default: sis.db, env: SIS_DB_PATH)" << std::endl;
            std::cout << "  --secret KEY   JWT secret (env: SIS_JWT_SECRET)" << std::endl;
            std::cout << "  --help         Show this help" << std::endl;
            return 0;
        }
    }

    // Setup signal handlers
    std::signal(SIGINT, signal_handler);
    std::signal(SIGTERM, signal_handler);

    // Create and run server
    sis::Server server(config);
    g_server = &server;

    if (!server.initialize()) {
        std::cerr << "Failed to initialize server" << std::endl;
        return 1;
    }

    std::cout << "==================================================" << std::endl;
    std::cout << "  SIS - School Information System (C++ Backend)" << std::endl;
    std::cout << "==================================================" << std::endl;
    std::cout << "  Host:     " << config.host << std::endl;
    std::cout << "  Port:     " << config.port << std::endl;
    std::cout << "  Database: " << config.db_path << std::endl;
    std::cout << "==================================================" << std::endl;
    std::cout << std::endl;
    std::cout << "Available endpoints:" << std::endl;
    std::cout << "  GET    /health" << std::endl;
    std::cout << "  POST   /api/v1/auth/login" << std::endl;
    std::cout << "  POST   /api/v1/auth/register" << std::endl;
    std::cout << "  POST   /api/v1/auth/refresh" << std::endl;
    std::cout << "  GET    /api/v1/auth/profile" << std::endl;
    std::cout << "  GET    /api/v1/students" << std::endl;
    std::cout << "  GET    /api/v1/students/:id" << std::endl;
    std::cout << "  POST   /api/v1/students" << std::endl;
    std::cout << "  PUT    /api/v1/students/:id" << std::endl;
    std::cout << "  DELETE /api/v1/students/:id" << std::endl;
    std::cout << "  GET    /api/v1/courses" << std::endl;
    std::cout << "  GET    /api/v1/courses/:id" << std::endl;
    std::cout << "  POST   /api/v1/courses" << std::endl;
    std::cout << "  PUT    /api/v1/courses/:id" << std::endl;
    std::cout << "  POST   /api/v1/courses/:id/enroll" << std::endl;
    std::cout << "  POST   /api/v1/courses/:id/unenroll" << std::endl;
    std::cout << "  GET    /api/v1/courses/:id/students" << std::endl;
    std::cout << "  GET    /api/v1/grades" << std::endl;
    std::cout << "  GET    /api/v1/grades/:id" << std::endl;
    std::cout << "  POST   /api/v1/grades" << std::endl;
    std::cout << "  PUT    /api/v1/grades/:id" << std::endl;
    std::cout << "  DELETE /api/v1/grades/:id" << std::endl;
    std::cout << "  GET    /api/v1/grades/average" << std::endl;
    std::cout << "  GET    /api/v1/attendance" << std::endl;
    std::cout << "  POST   /api/v1/attendance" << std::endl;
    std::cout << "  PUT    /api/v1/attendance/:id" << std::endl;
    std::cout << "  GET    /api/v1/schools" << std::endl;
    std::cout << "  POST   /api/v1/schools" << std::endl;
    std::cout << "  GET    /api/v1/invoices" << std::endl;
    std::cout << "  GET    /api/v1/invoices/:id" << std::endl;
    std::cout << "  POST   /api/v1/invoices" << std::endl;
    std::cout << "  PUT    /api/v1/invoices/:id" << std::endl;
    std::cout << "  GET    /api/v1/payments" << std::endl;
    std::cout << "  POST   /api/v1/payments" << std::endl;
    std::cout << "  GET    /api/v1/health-records" << std::endl;
    std::cout << "  GET    /api/v1/health-records/:id" << std::endl;
    std::cout << "  POST   /api/v1/health-records" << std::endl;
    std::cout << "  PUT    /api/v1/health-records/:id" << std::endl;
    std::cout << "  GET    /api/v1/library/books" << std::endl;
    std::cout << "  GET    /api/v1/library/books/:id" << std::endl;
    std::cout << "  POST   /api/v1/library/books" << std::endl;
    std::cout << "  PUT    /api/v1/library/books/:id" << std::endl;
    std::cout << "  POST   /api/v1/library/checkouts" << std::endl;
    std::cout << "  POST   /api/v1/library/checkouts/:id/return" << std::endl;
    std::cout << "  GET    /api/v1/library/checkouts" << std::endl;
    std::cout << "  GET    /api/v1/notifications" << std::endl;
    std::cout << "  POST   /api/v1/notifications" << std::endl;
    std::cout << "  PUT    /api/v1/notifications/:id/read" << std::endl;
    std::cout << "  GET    /api/v1/leads" << std::endl;
    std::cout << "  GET    /api/v1/leads/:id" << std::endl;
    std::cout << "  POST   /api/v1/leads" << std::endl;
    std::cout << "  PUT    /api/v1/leads/:id" << std::endl;
    std::cout << std::endl;

    server.run();

    std::cout << "Server stopped." << std::endl;
    return 0;
}
