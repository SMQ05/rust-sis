use serde::{Deserialize, Serialize};

/// JWT claims for authentication tokens.
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Claims {
    pub sub: String,       // user_id
    pub tenant_id: String, // multi-tenancy
    pub role: String,      // RBAC role
    pub exp: usize,        // expiration
    pub iat: usize,        // issued at
}

/// JWT claims for impersonation tokens (super_admin acting as a school).
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ImpersonationClaims {
    pub sub: String,         // admin_id
    pub school_id: String,   // school being impersonated
    pub impersonation: bool, // always true for impersonation tokens
    pub exp: i64,            // expiration
    pub iat: i64,            // issued at
}

pub const JWT_EXPIRY_HOURS: i64 = 24;
