#include "auth.h"

TEST(auth_hash_password) {
    sis::Auth auth("test-secret");
    std::string hash = auth.hash_password("MyPassword123");
    ASSERT_FALSE(hash.empty());
    ASSERT_TRUE(hash.find(':') != std::string::npos); // Should contain salt:hash
    return true;
}

TEST(auth_verify_password_correct) {
    sis::Auth auth("test-secret");
    std::string hash = auth.hash_password("SecurePass456");
    ASSERT_TRUE(auth.verify_password("SecurePass456", hash));
    return true;
}

TEST(auth_verify_password_incorrect) {
    sis::Auth auth("test-secret");
    std::string hash = auth.hash_password("RightPassword");
    ASSERT_FALSE(auth.verify_password("WrongPassword", hash));
    return true;
}

TEST(auth_generate_and_validate_token) {
    sis::Auth auth("my-secret-key");
    std::string token = auth.generate_token(42, sis::Role::TEACHER, 7);
    ASSERT_FALSE(token.empty());

    int user_id = 0;
    sis::Role role;
    int school_id = 0;
    ASSERT_TRUE(auth.validate_token(token, user_id, role, school_id));
    ASSERT_EQ(user_id, 42);
    ASSERT_EQ(role, sis::Role::TEACHER);
    ASSERT_EQ(school_id, 7);
    return true;
}

TEST(auth_invalid_token) {
    sis::Auth auth("my-secret-key");
    int user_id = 0;
    sis::Role role;
    int school_id = 0;
    ASSERT_FALSE(auth.validate_token("invalid.token.here", user_id, role, school_id));
    return true;
}

TEST(auth_token_wrong_secret) {
    sis::Auth auth1("secret-1");
    sis::Auth auth2("secret-2");

    std::string token = auth1.generate_token(1, sis::Role::ADMIN, 1);
    int user_id = 0;
    sis::Role role;
    int school_id = 0;
    ASSERT_FALSE(auth2.validate_token(token, user_id, role, school_id));
    return true;
}
