//! Institute Owner Module
//! 
//! This module implements the highest authority features for institute owners,
//! including approval workflows, emergency controls, analytics dashboards,
//! policy management, and data exports.

pub mod analytics;
pub mod approvals;
pub mod emergency;
pub mod exports;
pub mod extended;
pub mod policies;

// Re-export commonly used items
pub use analytics::*;
pub use approvals::*;
pub use emergency::*;
pub use exports::*;
pub use extended::*;
pub use policies::*;
