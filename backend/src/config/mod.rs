use serde::{Deserialize, Serialize};
use sqlx::prelude::FromRow;

/// JWT claims for authentication tokens.
#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct Claims {
    pub sub: String,        // user_id
    pub tenant_id: String,  // multi-tenancy
    pub role: String,       // RBAC role
    pub exp: usize,         // expiration
    pub iat: usize,         // issued at
}

pub const JWT_EXPIRY_HOURS: i64 = 24;
