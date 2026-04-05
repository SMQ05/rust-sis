pub mod auth;
pub mod feature_flags;
pub mod rbac;
pub mod tenant;

pub use auth::AuthMiddleware;
pub use feature_flags::{require_feature_flag, require_module, sync_school_modules_to_redis, check_feature_flags, get_tenant_feature_status};
pub use rbac::require_role;
pub use tenant::{tenant_middleware, TenantContext, tenant_transaction, set_tenant_context};
