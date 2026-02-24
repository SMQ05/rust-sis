cmake_minimum_required(VERSION 3.16)
project(sis_backend VERSION 1.0.0 LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_EXPORT_COMPILE_COMMANDS ON)

# Find required packages
find_package(Threads REQUIRED)
find_package(OpenSSL REQUIRED)
find_package(SQLite3 REQUIRED)

# Main library (shared between server and tests)
add_library(sis_core STATIC
    src/database.cpp
    src/auth.cpp
    src/server.cpp
    src/handlers/auth_handler.cpp
    src/handlers/student_handler.cpp
    src/handlers/course_handler.cpp
    src/handlers/grade_handler.cpp
    src/handlers/attendance_handler.cpp
    src/handlers/finance_handler.cpp
    src/handlers/health_handler.cpp
    src/handlers/notification_handler.cpp
    src/handlers/lead_handler.cpp
    src/middleware/auth_middleware.cpp
    src/role_routes.cpp
    src/teacher_routes.cpp
    src/student_routes.cpp
    src/parent_routes.cpp
    src/institute_routes.cpp
    src/specialized_routes.cpp
    src/support_routes.cpp
    src/audit_routes.cpp
    src/tenant_routes.cpp
    src/health_routes.cpp
    src/notification_routes.cpp
    src/edfi_routes.cpp
    src/admissions_routes.cpp
    src/library_routes.cpp
    src/dashboard_routes.cpp
    src/attendance_dashboard_aggregator.cpp
)

target_include_directories(sis_core PUBLIC
    ${CMAKE_CURRENT_SOURCE_DIR}/include
    ${CMAKE_CURRENT_SOURCE_DIR}/src
)

target_link_libraries(sis_core PUBLIC
    Threads::Threads
    OpenSSL::SSL
    OpenSSL::Crypto
    SQLite::SQLite3
)

# Main executable
add_executable(sis_server src/main.cpp)
target_link_libraries(sis_server PRIVATE sis_core)

# Tests
enable_testing()
add_executable(sis_tests
    tests/test_main.cpp
)

target_include_directories(sis_tests PRIVATE
    ${CMAKE_CURRENT_SOURCE_DIR}/include
    ${CMAKE_CURRENT_SOURCE_DIR}/src
)

target_link_libraries(sis_tests PRIVATE sis_core)

add_test(NAME SISTests COMMAND sis_tests)
