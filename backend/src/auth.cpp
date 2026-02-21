#include "auth.h"
#include <openssl/hmac.h>
#include <openssl/evp.h>
#include <openssl/rand.h>
#include <sstream>
#include <iomanip>
#include <cstring>
#include "json.hpp"

using json = nlohmann::json;

namespace sis {

static constexpr int PBKDF2_ITERATIONS = 10000;
static constexpr int TOKEN_LIFETIME_SECONDS = 3600;

Auth::Auth(const std::string& secret_key) : secret_key_(secret_key) {}

// --- helpers ---

static std::string bytes_to_hex(const unsigned char* data, size_t len) {
    std::ostringstream oss;
    for (size_t i = 0; i < len; ++i)
        oss << std::hex << std::setfill('0') << std::setw(2) << static_cast<int>(data[i]);
    return oss.str();
}

static std::vector<unsigned char> hex_to_bytes(const std::string& hex) {
    std::vector<unsigned char> bytes;
    for (size_t i = 0; i + 1 < hex.size(); i += 2) {
        unsigned int byte;
        std::istringstream(hex.substr(i, 2)) >> std::hex >> byte;
        bytes.push_back(static_cast<unsigned char>(byte));
    }
    return bytes;
}

// --- base64 (URL-safe, no padding) ---

static const char B64_TABLE[] =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

std::string Auth::base64_encode(const std::string& input) {
    std::string out;
    int val = 0, valb = -6;
    for (unsigned char c : input) {
        val = (val << 8) + c;
        valb += 8;
        while (valb >= 0) {
            out.push_back(B64_TABLE[(val >> valb) & 0x3F]);
            valb -= 6;
        }
    }
    if (valb > -6)
        out.push_back(B64_TABLE[((val << 8) >> (valb + 8)) & 0x3F]);
    // URL-safe: replace +/ with -_, strip padding
    for (auto& c : out) {
        if (c == '+') c = '-';
        else if (c == '/') c = '_';
    }
    return out;
}

std::string Auth::base64_decode(const std::string& input) {
    // Build reverse lookup
    std::vector<int> T(256, -1);
    for (int i = 0; i < 64; ++i) T[static_cast<unsigned char>(B64_TABLE[i])] = i;
    // URL-safe aliases
    T[static_cast<unsigned char>('-')] = 62;
    T[static_cast<unsigned char>('_')] = 63;

    std::string out;
    int val = 0, valb = -8;
    for (unsigned char c : input) {
        if (T[c] == -1) break;
        val = (val << 6) + T[c];
        valb += 6;
        if (valb >= 0) {
            out.push_back(static_cast<char>((val >> valb) & 0xFF));
            valb -= 8;
        }
    }
    return out;
}

// --- HMAC-SHA256 ---

std::string Auth::hmac_sha256(const std::string& key, const std::string& data) {
    unsigned char result[EVP_MAX_MD_SIZE];
    unsigned int len = 0;
    HMAC(EVP_sha256(),
         key.data(), static_cast<int>(key.size()),
         reinterpret_cast<const unsigned char*>(data.data()), data.size(),
         result, &len);
    return std::string(reinterpret_cast<char*>(result), len);
}

// --- Password hashing (PBKDF2-SHA256) ---

std::string Auth::hash_password(const std::string& password) {
    unsigned char salt[16];
    RAND_bytes(salt, sizeof(salt));

    unsigned char key[32];
    PKCS5_PBKDF2_HMAC(password.c_str(), static_cast<int>(password.size()),
                       salt, sizeof(salt), PBKDF2_ITERATIONS, EVP_sha256(),
                       sizeof(key), key);

    return bytes_to_hex(salt, sizeof(salt)) + ":" + bytes_to_hex(key, sizeof(key));
}

bool Auth::verify_password(const std::string& password, const std::string& hash) {
    auto colon = hash.find(':');
    if (colon == std::string::npos) return false;

    std::string salt_hex = hash.substr(0, colon);
    std::string expected_hex = hash.substr(colon + 1);

    auto salt = hex_to_bytes(salt_hex);
    if (salt.empty()) return false;

    unsigned char key[32];
    PKCS5_PBKDF2_HMAC(password.c_str(), static_cast<int>(password.size()),
                       salt.data(), static_cast<int>(salt.size()), PBKDF2_ITERATIONS,
                       EVP_sha256(), sizeof(key), key);

    std::string derived_hex = bytes_to_hex(key, sizeof(key));
    // Constant-time comparison
    if (derived_hex.size() != expected_hex.size()) return false;
    unsigned char diff = 0;
    for (size_t i = 0; i < derived_hex.size(); ++i)
        diff |= static_cast<unsigned char>(derived_hex[i]) ^ static_cast<unsigned char>(expected_hex[i]);
    return diff == 0;
}

// --- Token generation / validation ---

std::string Auth::generate_token(int user_id, Role role, int school_id) {
    json header = {{"alg", "HS256"}, {"typ", "JWT"}};
    std::time_t now = std::time(nullptr);
    json payload = {
        {"user_id", user_id},
        {"role", role_to_string(role)},
        {"school_id", school_id},
        {"exp", static_cast<long long>(now + TOKEN_LIFETIME_SECONDS)},
        {"iat", static_cast<long long>(now)}
    };

    std::string header_b64 = base64_encode(header.dump());
    std::string payload_b64 = base64_encode(payload.dump());
    std::string signature = hmac_sha256(secret_key_, header_b64 + "." + payload_b64);
    std::string sig_b64 = base64_encode(signature);

    return header_b64 + "." + payload_b64 + "." + sig_b64;
}

bool Auth::validate_token(const std::string& token, int& user_id, Role& role, int& school_id) {
    // Split into 3 parts
    size_t dot1 = token.find('.');
    if (dot1 == std::string::npos) return false;
    size_t dot2 = token.find('.', dot1 + 1);
    if (dot2 == std::string::npos) return false;
    if (token.find('.', dot2 + 1) != std::string::npos) return false;

    std::string header_b64 = token.substr(0, dot1);
    std::string payload_b64 = token.substr(dot1 + 1, dot2 - dot1 - 1);
    std::string sig_b64 = token.substr(dot2 + 1);

    // Verify signature
    std::string expected_sig = hmac_sha256(secret_key_, header_b64 + "." + payload_b64);
    std::string expected_sig_b64 = base64_encode(expected_sig);
    if (sig_b64.size() != expected_sig_b64.size()) return false;
    unsigned char diff = 0;
    for (size_t i = 0; i < sig_b64.size(); ++i)
        diff |= static_cast<unsigned char>(sig_b64[i]) ^ static_cast<unsigned char>(expected_sig_b64[i]);
    if (diff != 0) return false;

    // Parse payload
    std::string payload_json = base64_decode(payload_b64);
    json payload;
    try {
        payload = json::parse(payload_json);
    } catch (...) {
        return false;
    }

    // Check expiration
    if (!payload.contains("exp")) return false;
    long long exp = payload["exp"].get<long long>();
    if (std::time(nullptr) > exp) return false;

    // Extract fields
    if (!payload.contains("user_id") || !payload.contains("role") || !payload.contains("school_id"))
        return false;

    user_id = payload["user_id"].get<int>();
    role = string_to_role(payload["role"].get<std::string>());
    school_id = payload["school_id"].get<int>();
    return true;
}

} // namespace sis
