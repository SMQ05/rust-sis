#include <iostream>
#include <string>
#include <vector>
#include <functional>
#include <sstream>
#include <cstdlib>

// Simple test framework
struct TestCase {
    std::string name;
    std::function<bool()> func;
};

static std::vector<TestCase>& get_tests() {
    static std::vector<TestCase> tests;
    return tests;
}

static int g_pass = 0;
static int g_fail = 0;

#define TEST(name) \
    static bool test_##name(); \
    static bool _reg_##name = []() { \
        get_tests().push_back({#name, test_##name}); \
        return true; \
    }(); \
    static bool test_##name()

#define ASSERT_TRUE(expr) \
    if (!(expr)) { \
        std::cerr << "  FAIL: " << #expr << " at " << __FILE__ << ":" << __LINE__ << std::endl; \
        return false; \
    }

#define ASSERT_FALSE(expr) ASSERT_TRUE(!(expr))

#define ASSERT_EQ(a, b) \
    if ((a) != (b)) { \
        std::cerr << "  FAIL: " << #a << " == " << #b << " (" << (a) << " != " << (b) << ") at " << __FILE__ << ":" << __LINE__ << std::endl; \
        return false; \
    }

#define ASSERT_NE(a, b) \
    if ((a) == (b)) { \
        std::cerr << "  FAIL: " << #a << " != " << #b << " at " << __FILE__ << ":" << __LINE__ << std::endl; \
        return false; \
    }

#define ASSERT_GT(a, b) \
    if (!((a) > (b))) { \
        std::cerr << "  FAIL: " << #a << " > " << #b << " (" << (a) << " <= " << (b) << ") at " << __FILE__ << ":" << __LINE__ << std::endl; \
        return false; \
    }

// Include test files
#include "test_database.cpp"
#include "test_auth.cpp"
#include "test_models.cpp"
#include "test_api.cpp"

int main(int argc, char* argv[]) {
    std::cout << "========================================" << std::endl;
    std::cout << "  SIS C++ Backend Tests" << std::endl;
    std::cout << "========================================" << std::endl;
    std::cout << std::endl;

    for (const auto& test : get_tests()) {
        std::cout << "Running: " << test.name << "... ";
        try {
            if (test.func()) {
                std::cout << "PASS" << std::endl;
                g_pass++;
            } else {
                std::cout << "FAIL" << std::endl;
                g_fail++;
            }
        } catch (const std::exception& e) {
            std::cout << "EXCEPTION: " << e.what() << std::endl;
            g_fail++;
        }
    }

    std::cout << std::endl;
    std::cout << "========================================" << std::endl;
    std::cout << "  Results: " << g_pass << " passed, " << g_fail << " failed" << std::endl;
    std::cout << "========================================" << std::endl;

    // Clean up test database
    std::remove("/tmp/sis_test.db");

    return g_fail > 0 ? 1 : 0;
}
