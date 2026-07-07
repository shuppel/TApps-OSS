use chrono::{DateTime, Utc};
use indexmap::IndexMap;
use serde::{Deserialize, Serialize};

// No schema imports needed — types are local

// ============================================================================
// TEMPO DOMAIN — Root
// ============================================================================

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct TempoData {
    pub sessions: SessionsData,
    pub queue: QueueData,
    pub ledger: LedgerData,
    pub your_tempo: YourTempoData,
    pub settings: TempoSettings,
    pub profile: TempoProfile,
}

impl TempoData {
    pub fn get_path(&self, path: &[&str]) -> Option<serde_json::Value> {
        match path.first()? {
            &"sessions" => serde_json::to_value(&self.sessions).ok(),
            &"queue" => serde_json::to_value(&self.queue).ok(),
            &"ledger" => serde_json::to_value(&self.ledger).ok(),
            &"your_tempo" => serde_json::to_value(&self.your_tempo).ok(),
            &"settings" => serde_json::to_value(&self.settings).ok(),
            &"profile" => serde_json::to_value(&self.profile).ok(),
            _ => None,
        }
    }
}

// ============================================================================
// SESSIONS (Pomodoro / Focus Sessions)
// ============================================================================

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct SessionsData {
    /// Keyed by date: "2026-05-04"
    pub sessions: IndexMap<String, Session>,
    pub active_timer: Option<ActiveTimer>,
    pub recent_sessions: Vec<String>, // date keys, most recent first
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Session {
    pub id: String,
    pub date: String, // "2026-05-04"
    pub status: SessionStatus,
    pub story_blocks: Vec<StoryBlock>,
    pub total_duration: u32, // minutes
    pub target_duration: u32, // minutes
    pub completed_tasks: Vec<String>, // task IDs
    pub frog_task_id: Option<String>,
    pub mood: Option<u8>, // 1-5 post-session rating
    pub notes: Option<String>,
    pub tags: Vec<String>,
    #[serde(with = "chrono::serde::ts_milliseconds_option")]
    pub started_at: Option<DateTime<Utc>>,
    #[serde(with = "chrono::serde::ts_milliseconds_option")]
    pub completed_at: Option<DateTime<Utc>>,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub created_at: DateTime<Utc>,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub updated_at: DateTime<Utc>,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum SessionStatus {
    Planned,
    InProgress,
    Paused,
    Completed,
    Abandoned,
}

impl Default for SessionStatus {
    fn default() -> Self {
        SessionStatus::Planned
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct StoryBlock {
    pub id: String,
    pub block_type: StoryBlockType,
    pub content: String,
    pub duration: u32, // minutes spent
    pub is_completed: bool,
    #[serde(with = "chrono::serde::ts_milliseconds_option")]
    pub started_at: Option<DateTime<Utc>>,
    #[serde(with = "chrono::serde::ts_milliseconds_option")]
    pub completed_at: Option<DateTime<Utc>>,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum StoryBlockType {
    Focus,
    Break,
    Distraction,
    Note,
    Accomplishment,
}

impl Default for StoryBlockType {
    fn default() -> Self {
        StoryBlockType::Focus
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ActiveTimer {
    pub session_id: String,
    pub block_id: Option<String>,
    pub is_running: bool,
    pub elapsed_seconds: u32,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub started_at: DateTime<Utc>,
    #[serde(with = "chrono::serde::ts_milliseconds_option")]
    pub paused_at: Option<DateTime<Utc>>,
}

// ============================================================================
// QUEUE (Task Management)
// ============================================================================

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct QueueData {
    pub tasks: Vec<QueueTask>,
    pub settings: QueueSettings,
    pub sort_mode: SortMode,
    pub group_mode: GroupMode,
    pub archived_tasks: Vec<QueueTask>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct QueueTask {
    pub id: String,
    pub title: String,
    pub description: Option<String>,
    pub status: TaskStatus,
    pub priority: TaskPriority,
    pub duration_estimate: Option<u32>, // minutes
    pub tags: Vec<String>,
    pub project: Option<String>,
    pub is_frog: bool,
    pub is_recurring: bool,
    pub recurrence_rule: Option<RecurrenceRule>,
    pub parent_task_id: Option<String>,
    pub subtasks: Vec<String>, // task IDs
    pub scheduled_date: Option<String>, // "2026-05-04"
    pub scheduled_time: Option<String>, // "14:30"
    pub context: Option<String>, // "@office", "@home"
    pub energy_level: Option<u8>, // 1-5
    pub delegation: Option<Delegation>,
    pub completion_notes: Option<String>,
    #[serde(with = "chrono::serde::ts_milliseconds_option")]
    pub completed_at: Option<DateTime<Utc>>,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub created_at: DateTime<Utc>,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub updated_at: DateTime<Utc>,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum TaskStatus {
    Inbox,
    Today,
    Scheduled,
    Waiting,
    Someday,
    Completed,
    Cancelled,
}

impl Default for TaskStatus {
    fn default() -> Self {
        TaskStatus::Inbox
    }
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum TaskPriority {
    Critical,
    High,
    Medium,
    Low,
    None,
}

impl Default for TaskPriority {
    fn default() -> Self {
        TaskPriority::Medium
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct RecurrenceRule {
    pub frequency: String, // "daily", "weekly", "monthly"
    pub interval: u8,      // every N {frequency}
    pub days_of_week: Vec<u8>, // 0=Sun, 6=Sat
    pub end_date: Option<String>, // "2026-12-31"
    pub max_occurrences: Option<u16>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Delegation {
    pub delegated_to: String,
    pub delegated_at: String, // ISO date
    pub follow_up_date: Option<String>,
    pub is_external: bool,
    pub reminder_sent: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct QueueSettings {
    pub default_sort: SortMode,
    pub default_group: GroupMode,
    pub auto_archive_days: u8,
    pub default_duration: u32, // minutes
    pub morning_start: String, // "09:00"
    pub evening_end: String,   // "17:00"
    pub working_days: Vec<u8>, // 0=Sun, 1=Mon, etc.
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum SortMode {
    Priority,
    DueDate,
    Created,
    Duration,
    Energy,
    Manual,
}

impl Default for SortMode {
    fn default() -> Self {
        SortMode::Priority
    }
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum GroupMode {
    None,
    Status,
    Project,
    Tag,
    Priority,
    Context,
    ScheduledDate,
}

impl Default for GroupMode {
    fn default() -> Self {
        GroupMode::None
    }
}

// ============================================================================
// LEDGER (People / Organizations / Things / Events)
// ============================================================================

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct LedgerData {
    pub entries: Vec<LedgerEntry>,
    pub cadences: Vec<Cadence>,
    pub relations: Vec<Relation>,
    pub compositions: Vec<Composition>,
    pub collections: Vec<Collection>,
    pub pinned_tags: Vec<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LedgerEntry {
    pub id: String,
    pub entry_type: LedgerEntryType,
    pub name: String,
    pub email: Option<String>,
    pub phone: Option<String>,
    pub url: Option<String>,
    pub notes: Option<String>,
    pub tags: Vec<String>,
    pub custom_fields: IndexMap<String, String>,
    pub linked_entry_ids: Vec<String>,
    pub cadence_ids: Vec<String>,
    pub relation_ids: Vec<String>,
    pub blob_key: Option<String>, // R2 key for large attachments
    #[serde(with = "chrono::serde::ts_milliseconds_option")]
    pub last_interacted_at: Option<DateTime<Utc>>,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub created_at: DateTime<Utc>,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub updated_at: DateTime<Utc>,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum LedgerEntryType {
    Person,
    Organization,
    Thing,
    Event,
    Location,
    Opportunity,
    Custom,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Cadence {
    pub id: String,
    pub name: String,
    pub cadence_type: CadenceType,
    pub frequency: String, // "weekly", "monthly", "quarterly", "yearly"
    pub interval: u8,
    pub day_of_week: Option<u8>,  // 0=Sun for weekly
    pub day_of_month: Option<u8>, // 1-31 for monthly
    pub month_of_year: Option<u8>, // 1-12 for yearly
    pub start_date: String,        // "2026-01-01"
    pub end_date: Option<String>,  // "2026-12-31"
    pub max_occurrences: Option<u16>,
    pub linked_entry_ids: Vec<String>,
    pub reminder_days_before: u8,
    pub is_active: bool,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub created_at: DateTime<Utc>,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum CadenceType {
    Meeting,
    FollowUp,
    CheckIn,
    Review,
    Custom,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Relation {
    pub id: String,
    pub from_entry_id: String,
    pub to_entry_id: String,
    pub relation_type: RelationType,
    pub strength: u8, // 1-5
    pub notes: Option<String>,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub created_at: DateTime<Utc>,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum RelationType {
    Colleague,
    Manager,
    Report,
    Client,
    Vendor,
    Mentor,
    Mentee,
    Friend,
    Family,
    Custom,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct Composition {
    pub id: String,
    pub name: String,
    pub entry_ids: Vec<String>,
    pub is_pinned: bool,
    pub sort_order: u16,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct Collection {
    pub id: String,
    pub name: String,
    pub filter_query: String, // e.g., "type:Person tag:vip"
    pub is_smart: bool,       // auto-updates based on filter
    pub entry_ids: Vec<String>, // for manual collections
    pub is_pinned: bool,
}

// ============================================================================
// YOUR TEMPO (Analytics / Debriefs / Reports)
// ============================================================================

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct YourTempoData {
    pub debriefs: Vec<Debrief>,
    pub analytics: AnalyticsSnapshot,
    pub weekly_reports: Vec<WeeklyReport>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct Debrief {
    pub id: String,
    pub session_date: String, // "2026-05-04"
    pub session_id: Option<String>,
    pub productivity_rating: u8,     // 1-5
    pub energy_rating: u8,           // 1-5
    pub satisfaction_rating: u8,   // 1-5
    pub what_worked: Vec<String>,
    pub what_didnt: Vec<String>,
    pub insights: Vec<String>,
    pub tomorrow_priorities: Vec<String>,
    pub mood: Option<String>,
    pub tags: Vec<String>,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub created_at: DateTime<Utc>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct AnalyticsSnapshot {
    pub total_sessions: u32,
    pub total_focus_minutes: u32,
    pub total_tasks_completed: u32,
    pub current_streak_days: u16,
    pub longest_streak_days: u16,
    pub average_productivity: f32,
    pub average_session_duration: f32,
    pub top_tags: Vec<TagCount>,
    pub productivity_trend: Vec<DataPoint>, // last 30 days
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct TagCount {
    pub tag: String,
    pub count: u32,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct DataPoint {
    pub date: String, // "2026-05-04"
    pub value: f32,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct WeeklyReport {
    pub week_start: String, // "2026-W18"
    pub sessions_count: u8,
    pub focus_hours: f32,
    pub tasks_completed: u16,
    pub tasks_created: u16,
    pub frogs_eaten: u8,
    pub productivity_score: f32,
    pub top_accomplishments: Vec<String>,
    pub improvement_areas: Vec<String>,
    pub goals_for_next_week: Vec<String>,
}

// ============================================================================
// SETTINGS (App-wide preferences)
// ============================================================================

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct TempoSettings {
    pub default_tab: String, // "sessions", "queue", "ledger", "your-tempo"
    pub default_session_filter: String,
    pub default_queue_strategy: String,
    pub default_task_priority: String,
    pub default_task_duration: u32,
    pub frog_time_of_day: String, // "morning", "afternoon", "evening"
    pub max_frogs_per_day: u8,
    pub auto_schedule_new_tasks: bool,
    pub ai_assistance_level: AiAssistanceLevel,
    pub notification_sound: String,
    pub reminder_frequency: String, // "hourly", "few_times", "minimal"
    pub daily_digest_enabled: bool,
    pub daily_digest_time: String, // "08:00"
    pub use_24_hour_time: bool,
    pub week_starts_on: u8, // 0=Sun, 1=Mon
    pub task_density: String, // "sparse", "normal", "dense"
    pub reduced_motion: bool,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum AiAssistanceLevel {
    None,
    Suggestions,
    Auto,
}

impl Default for AiAssistanceLevel {
    fn default() -> Self {
        AiAssistanceLevel::Suggestions
    }
}

// ============================================================================
// PROFILE (User identity within Tempo)
// ============================================================================

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct TempoProfile {
    pub display_name: Option<String>,
    pub avatar_url: Option<String>,
    pub work_mode: WorkMode,
    pub preferred_session_length: u32, // minutes
    pub break_duration: u32,           // minutes
    pub focus_intensity: FocusIntensity,
    pub annoy_me_mode: bool,
    pub annoy_me_aggressiveness: u8, // 1-5
    pub timezone: Option<String>,
    pub work_hours_start: String, // "09:00"
    pub work_hours_end: String,   // "17:00"
    pub working_days: Vec<u8>,    // 0=Sun, 1=Mon, etc.
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum WorkMode {
    DeepWork,
    MeetingHeavy,
    Flexible,
    NightOwl,
    EarlyBird,
}

impl Default for WorkMode {
    fn default() -> Self {
        WorkMode::DeepWork
    }
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum FocusIntensity {
    Relaxed,
    Normal,
    Intense,
    Extreme,
}

impl Default for FocusIntensity {
    fn default() -> Self {
        FocusIntensity::Normal
    }
}
