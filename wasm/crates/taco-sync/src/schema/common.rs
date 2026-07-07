use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

use crate::schema::UserId;

// ============================================================================
// COMMON DATA — Shared across all apps
// ============================================================================

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct CommonData {
    pub user: UserIdentity,
    pub preferences: GlobalPreferences,
}

impl CommonData {
    pub fn get_path(&self, path: &[&str]) -> Option<serde_json::Value> {
        match path.first()? {
            &"user" => serde_json::to_value(&self.user).ok(),
            &"preferences" => serde_json::to_value(&self.preferences).ok(),
            _ => None,
        }
    }
}

// ============================================================================
// USER IDENTITY
// ============================================================================

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct UserIdentity {
    pub id: UserId,
    pub email: String,
    pub display_name: Option<String>,
    pub avatar_url: Option<String>,
    pub timezone: Option<String>,
    pub language: String, // "en", "es", "fr", etc.
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub created_at: DateTime<Utc>,
    #[serde(with = "chrono::serde::ts_milliseconds_option")]
    pub last_login_at: Option<DateTime<Utc>>,
    pub is_deleted: bool,
}

impl Default for UserIdentity {
    fn default() -> Self {
        Self {
            id: String::new(),
            email: String::new(),
            display_name: None,
            avatar_url: None,
            timezone: None,
            language: "en".to_string(),
            created_at: Utc::now(),
            last_login_at: None,
            is_deleted: false,
        }
    }
}

// ============================================================================
// GLOBAL PREFERENCES
// ============================================================================

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct GlobalPreferences {
    pub theme: ThemePreference,
    pub reduced_motion: bool,
    pub language: String,
    pub date_format: String,      // "MM/DD/YYYY", "DD/MM/YYYY", "YYYY-MM-DD"
    pub time_format: TimeFormat,
    pub week_starts_on: u8,        // 0=Sun, 1=Mon
    pub default_apps: Vec<String>, // ["tenure", "tempo"] — shown in nav
    pub notifications: NotificationPreferences,
    pub accessibility: AccessibilityPreferences,
    pub privacy: PrivacyPreferences,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum ThemePreference {
    System,
    Light,
    Dark,
    Calm,
    Maximalist,
}

impl Default for ThemePreference {
    fn default() -> Self {
        ThemePreference::System
    }
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum TimeFormat {
    TwelveHour,
    TwentyFourHour,
}

impl Default for TimeFormat {
    fn default() -> Self {
        TimeFormat::TwelveHour
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct NotificationPreferences {
    pub email_enabled: bool,
    pub push_enabled: bool,
    pub daily_digest: bool,
    pub weekly_report: bool,
    pub task_reminders: bool,
    pub session_reminders: bool,
    pub cadence_reminders: bool,
    pub marketing: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct AccessibilityPreferences {
    pub font_size: FontSize,
    pub high_contrast: bool,
    pub screen_reader_optimized: bool,
    pub keyboard_shortcuts: bool,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum FontSize {
    Small,
    Normal,
    Large,
    ExtraLarge,
}

impl Default for FontSize {
    fn default() -> Self {
        FontSize::Normal
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct PrivacyPreferences {
    pub share_usage_data: bool,
    pub allow_ai_training: bool,
    pub public_profile: bool,
    pub show_activity_status: bool,
    pub export_format: ExportFormat,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum ExportFormat {
    Json,
    Markdown,
    Pdf,
    Csv,
}

impl Default for ExportFormat {
    fn default() -> Self {
        ExportFormat::Json
    }
}
