//! Email Utility for sending transactional emails
//! Uses Resend API to send emails via HTTP

use std::sync::Arc;
use crate::AppState;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct EmailConfig {
    pub smtp_host: String,
    pub smtp_port: u16,
    pub smtp_username: String,
    pub smtp_password: String,
    pub from_email: String,
    pub from_name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SendEmailRequest {
    pub to: String,
    pub subject: String,
    pub html_body: String,
    pub text_body: Option<String>,
}

/// Send an email using Resend API via HTTP
pub async fn send_email(
    state: &Arc<AppState>,
    to: &str,
    subject: &str,
    html_body: &str,
) -> Result<(), String> {
    // Check if Resend API key is configured
    let Some(api_key) = &state.resend_api_key else {
        tracing::warn!("RESEND_API_KEY not configured, skipping email send to {}", to);
        tracing::info!("[EMAIL] Would send to: {}", to);
        tracing::info!("[EMAIL] Subject: {}", subject);
        return Ok(());
    };

    // Build the request
    let from = format!("KynexSolutions <{}>", state.email_from);

    let body = serde_json::json!({
        "from": from,
        "to": to,
        "subject": subject,
        "html": html_body
    });

    // Send request to Resend API
    let client = reqwest::Client::new();
    let response = client
        .post("https://api.resend.com/emails")
        .header("Authorization", format!("Bearer {}", api_key))
        .header("Content-Type", "application/json")
        .json(&body)
        .send()
        .await
        .map_err(|e| format!("Failed to send request: {}", e))?;

    // Get response body for logging
    let status = response.status();
    let response_text = response.text().await.unwrap_or_default();
    tracing::info!("Resend API response for {}: {} - {}", to, status, response_text);

    if status.is_success() {
        tracing::info!("Email sent successfully to {}", to);
        Ok(())
    } else {
        tracing::error!("Failed to send email to {}: {} - {}", to, status, response_text);
        Err(format!("Resend API error: {} - {}", status, response_text))
    }
}

/// Send password reset email
pub async fn send_password_reset_email(
    state: &Arc<AppState>,
    to_email: &str,
    to_name: &str,
    reset_token: &str,
    school_name: Option<&str>,
) -> Result<(), String> {
    let reset_url = format!("https://kynexsolutions.com/reset-password?token={}", reset_token);

    let html = format!(
        r#"<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0; font-size: 24px;">Password Reset Request</h1>
    </div>
    <div style="background: #f9fafb; padding: 30px; border-radius: 0 0 10px 10px; border: 1px solid #e5e7eb; border-top: none;">
        <p>Hello {},</p>
        <p>You requested a password reset for your account{}.</p>
        <div style="text-align: center; margin: 30px 0;">
            <a href="{}" style="background: #667eea; color: white; padding: 14px 28px; text-decoration: none; border-radius: 6px; font-weight: 600; display: inline-block;">Reset Password</a>
        </div>
        <p style="color: #6b7280; font-size: 14px;">This link will expire in 24 hours.</p>
        <p style="color: #6b7280; font-size: 14px;">If you didn't request this, please ignore this email.</p>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;">
        <p style="color: #9ca3af; font-size: 12px; text-align: center;">
            © 2026 KynexSolutions. All rights reserved.
        </p>
    </div>
</body>
</html>"#,
        to_name,
        school_name.map(|s| format!(" at {}", s)).unwrap_or_default(),
        reset_url
    );

    let subject = if let Some(school) = school_name {
        format!("Reset your {} password", school)
    } else {
        "Reset your password".to_string()
    };

    send_email(state, to_email, &subject, &html).await
}

/// Generate a one-time password for email verification
pub fn generate_otp() -> String {
    use rand::Rng;
    let mut rng = rand::thread_rng();
    format!("{:06}", rng.gen_range(0..999999))
}

/// Generate a secure confirmation token
pub fn generate_confirmation_token() -> String {
    use rand::Rng;
    use std::time::{SystemTime, UNIX_EPOCH};

    let mut rng = rand::thread_rng();
    let timestamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_secs();

    let random_part: u64 = rng.gen_range(0..u64::MAX);
    format!("{}_{:x}", timestamp, random_part)
}

/// HTML template for welcome/confirmation email
pub fn get_confirmation_email_html(
    school_name: &str,
    confirmation_link: &str,
    otp: &str,
) -> String {
    format!(r#"<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Welcome to Kynex SIS</title>
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0;">Welcome to Kynex SIS!</h1>
    </div>

    <div style="background: #f9fafb; padding: 30px; border-radius: 0 0 10px 10px;">
        <p>Hello,</p>

        <p>Thank you for registering <strong>{school_name}</strong> with Kynex SIS!</p>

        <p>To get started, please verify your email address by clicking the button below:</p>

        <div style="text-align: center; margin: 30px 0;">
            <a href="{confirmation_link}" style="background: #3b82f6; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold;">
                Verify Email Address
            </a>
        </div>

        <p style="text-align: center; font-size: 14px; color: #666;">
            Or use this OTP: <strong style="font-size: 18px; letter-spacing: 2px;">{otp}</strong>
        </p>

        <p><strong>Your login details:</strong></p>
        <ul>
            <li>URL: {confirmation_link}</li>
            <li>Trial Period: 14 days</li>
        </ul>

        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;">

        <p style="font-size: 12px; color: #666;">
            If you didn't create this account, please ignore this email or contact support.
        </p>

        <p style="font-size: 12px; color: #666;">
            Best regards,<br>
            The Kynex SIS Team
        </p>
    </div>
</body>
</html>"#,
        school_name = school_name,
        confirmation_link = confirmation_link,
        otp = otp
    )
}

/// HTML template for admin password set email
pub fn get_password_set_email_html(
    school_name: &str,
    admin_email: &str,
    temp_password: &str,
    set_password_link: &str,
) -> String {
    format!(r#"<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Set Your Password - Kynex SIS</title>
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background: linear-gradient(135deg, #1e3a8a 0%, #3b82f6 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0;">Set Your Password</h1>
    </div>

    <div style="background: #f9fafb; padding: 30px; border-radius: 0 0 10px 10px;">
        <p>Hello,</p>

        <p>Your school <strong>{school_name}</strong> has been set up on Kynex SIS.</p>

        <p>Admin Email: <strong>{admin_email}</strong></p>

        <div style="background: #fef3c7; border: 1px solid #f59e0b; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <p style="margin: 0; color: #92400e;"><strong>Important:</strong> Please set your password by clicking the button below.</p>
        </div>

        <div style="text-align: center; margin: 30px 0;">
            <a href="{set_password_link}" style="background: #10b981; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold;">
                Set Password
            </a>
        </div>

        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;">

        <p style="font-size: 12px; color: #666;">
            If you have any questions, please contact support.
        </p>

        <p style="font-size: 12px; color: #666;">
            Best regards,<br>
            The Kynex SIS Team
        </p>
    </div>
</body>
</html>"#,
        school_name = school_name,
        admin_email = admin_email,
        set_password_link = set_password_link
    )
}

/// HTML template for password reset email
pub fn get_password_reset_email_html(
    school_name: &str,
    reset_link: &str,
) -> String {
    format!(r#"<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Reset Your Password - Kynex SIS</title>
</head>
<body style="font-family: Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; text-align: center; border-radius: 10px 10px 0 0;">
        <h1 style="color: white; margin: 0;">Reset Your Password</h1>
    </div>

    <div style="background: #f9fafb; padding: 30px; border-radius: 0 0 10px 10px;">
        <p>Hello,</p>

        <p>We received a request to reset your password for <strong>{school_name}</strong>.</p>

        <div style="text-align: center; margin: 30px 0;">
            <a href="{reset_link}" style="background: #667eea; color: white; padding: 15px 30px; text-decoration: none; border-radius: 5px; display: inline-block; font-weight: bold;">
                Reset Password
            </a>
        </div>

        <p style="font-size: 14px; color: #666;">
            This link will expire in 24 hours.
        </p>

        <div style="background: #fef3c7; border: 1px solid #f59e0b; padding: 15px; border-radius: 5px; margin: 20px 0;">
            <p style="margin: 0; color: #92400e; font-size: 14px;">
                <strong>Security Notice:</strong> If you didn't request a password reset, please ignore this email or contact support if you have concerns.
            </p>
        </div>

        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;">

        <p style="font-size: 12px; color: #666;">
            If the button doesn't work, copy and paste this link into your browser:<br>
            <span style="color: #667eea; word-break: break-all;">{reset_link}</span>
        </p>

        <p style="font-size: 12px; color: #666;">
            Best regards,<br>
            The Kynex SIS Team
        </p>
    </div>
</body>
</html>"#,
        school_name = school_name,
        reset_link = reset_link
    )
}
