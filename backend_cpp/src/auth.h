#pragma once

#include <string>
#include <ctime>
#include "models.h"

namespace sis {

class Auth {
public:
    explicit Auth(const std::string& secret_key);

    // Password hashing
    std::string hash_password(const std::string& password);
    bool verify_password(const std::string& password, const std::string& hash);

    // Token management
    std::string generate_token(int user_id, Role role, int school_id);
    bool validate_token(const std::string& token, int& user_id, Role& role, int& school_id);

private:
    std::string secret_key_;

    std::string hmac_sha256(const std::string& key, const std::string& data);
    std::string base64_encode(const std::string& input);
    std::string base64_decode(const std::string& input);
};

} // namespace sis
