use chrono::{DateTime, Utc};
use indexmap::IndexMap;
use serde::{Deserialize, Serialize};

// No schema imports needed — types are local

// ============================================================================
// TENURE DOMAIN — Root
// ============================================================================

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct TenureData {
    pub pipeline: PipelineData,
    pub prepare: PrepareData,
    pub prosper: ProsperData,
    pub discover: DiscoverData,
    pub apply: ApplyData,
}

impl TenureData {
    pub fn get_path(&self, path: &[&str]) -> Option<serde_json::Value> {
        match path.first()? {
            &"pipeline" => serde_json::to_value(&self.pipeline).ok(),
            &"prepare" => serde_json::to_value(&self.prepare).ok(),
            &"prosper" => serde_json::to_value(&self.prosper).ok(),
            &"discover" => serde_json::to_value(&self.discover).ok(),
            &"apply" => serde_json::to_value(&self.apply).ok(),
            _ => None,
        }
    }
}

// ============================================================================
// PIPELINE (Job Application Tracking)
// ============================================================================

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct PipelineData {
    pub applications: Vec<JobApplication>,
    pub profile: Option<UserProfile>,
    pub settings: ProspectSettings,
    pub feature_flags: TenureFeatureFlags,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct JobApplication {
    pub id: String,
    pub company_name: String,
    pub position_title: String,
    pub status: ApplicationStatus,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub date_applied: DateTime<Utc>,
    pub url: Option<String>,
    pub salary: Option<SalaryRange>,
    pub location: Option<String>,
    pub notes: Option<String>,
    pub phase_comments: Vec<PhaseComment>,
    pub is_snoozed: bool,
    #[serde(with = "chrono::serde::ts_milliseconds_option")]
    pub snooze_until: Option<DateTime<Utc>>,
    pub tags: Vec<String>,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub updated_at: DateTime<Utc>,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub created_at: DateTime<Utc>,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum ApplicationStatus {
    Bookmarked,
    Applied,
    PhoneScreen,
    TechnicalInterview,
    FinalInterview,
    Offer,
    Accepted,
    Rejected,
    Ghosted,
    Withdrawn,
}

impl Default for ApplicationStatus {
    fn default() -> Self {
        ApplicationStatus::Bookmarked
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct PhaseComment {
    pub id: String,
    pub phase: String,
    pub text: String,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub created_at: DateTime<Utc>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct SalaryRange {
    pub min: u64,
    pub max: u64,
    pub currency: String, // "USD"
    pub period: String, // "annual", "monthly", "hourly"
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct UserProfile {
    pub target_roles: Vec<String>,
    pub target_locations: Vec<String>,
    pub min_salary: Option<u64>,
    pub remote_preference: RemotePreference,
    pub visa_status: String,
    pub relocation_willing: bool,
    pub years_experience: u8,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum RemotePreference {
    RemoteOnly,
    Hybrid,
    OnSite,
    Flexible,
}

impl Default for RemotePreference {
    fn default() -> Self {
        RemotePreference::Flexible
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct ProspectSettings {
    pub auto_archive_days: u16,
    pub notify_on_status_change: bool,
    pub default_sort: String,
    pub default_filter: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct TenureFeatureFlags {
    pub enable_ai_suggestions: bool,
    pub enable_cover_letter_gen: bool,
    pub enable_interview_prep: bool,
    pub enable_salary_negotiation: bool,
}

// ============================================================================
// PREPARE (Resume Builder / Wizard / Repository)
// ============================================================================

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct PrepareData {
    pub master_resume: Option<MasterResume>,
    pub variants: Vec<ResumeVariant>,
    pub wizard_state: WizardState,
    pub current_variant_id: Option<String>,
    pub mutation_history: Vec<MutationHistoryEntry>,
    pub job_targets: Vec<JobTarget>,
    pub comparison_sessions: Vec<ComparisonSession>,
    pub wizard_session: Option<WizardSession>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct MasterResume {
    pub id: String,
    pub parsed_sections: ResumeSections,
    pub raw_text: String,
    pub file_name: Option<String>,
    pub file_type: Option<String>, // "pdf", "docx", "txt"
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub uploaded_at: DateTime<Utc>,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub updated_at: DateTime<Utc>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct ResumeSections {
    pub summary: String,
    pub experience: Vec<WorkExperience>,
    pub education: Vec<Education>,
    pub skills: Vec<String>,
    pub certifications: Vec<Certification>,
    pub projects: Vec<Project>,
    pub publications: Vec<Publication>,
    pub languages: Vec<Language>,
    pub awards: Vec<Award>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct WorkExperience {
    pub id: String,
    pub company: String,
    pub title: String,
    pub location: Option<String>,
    #[serde(with = "chrono::serde::ts_milliseconds_option")]
    pub start_date: Option<DateTime<Utc>>,
    #[serde(with = "chrono::serde::ts_milliseconds_option")]
    pub end_date: Option<DateTime<Utc>>,
    pub is_current: bool,
    pub bullet_points: Vec<String>,
    pub achievements: Vec<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct Education {
    pub id: String,
    pub institution: String,
    pub degree: String,
    pub field: String,
    pub gpa: Option<f32>,
    #[serde(with = "chrono::serde::ts_milliseconds_option")]
    pub graduation_date: Option<DateTime<Utc>>,
    pub honors: Vec<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct Certification {
    pub id: String,
    pub name: String,
    pub issuer: String,
    #[serde(with = "chrono::serde::ts_milliseconds_option")]
    pub date_obtained: Option<DateTime<Utc>>,
    #[serde(with = "chrono::serde::ts_milliseconds_option")]
    pub expiration_date: Option<DateTime<Utc>>,
    pub credential_id: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct Project {
    pub id: String,
    pub name: String,
    pub description: String,
    pub technologies: Vec<String>,
    pub url: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct Publication {
    pub id: String,
    pub title: String,
    pub authors: Vec<String>,
    pub venue: String,
    pub year: u16,
    pub url: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct Language {
    pub name: String,
    pub proficiency: String, // "native", "fluent", "conversational", "basic"
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct Award {
    pub id: String,
    pub title: String,
    pub issuer: String,
    pub year: u16,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ResumeVariant {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub target_job_title: String,
    pub modified_sections: ResumeSections,
    pub is_tailored: bool,
    pub tailoring_notes: Option<String>,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub created_at: DateTime<Utc>,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub updated_at: DateTime<Utc>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct WizardState {
    pub current_step: WizardStep,
    pub completed_steps: Vec<WizardStep>,
    pub answers: IndexMap<String, String>, // question_id -> answer
    pub suggestions: Vec<WizardSuggestion>,
    pub is_complete: bool,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum WizardStep {
    Upload,
    ParseReview,
    ExperienceEdit,
    EducationEdit,
    SkillsReview,
    SummaryEdit,
    Tailor,
    FinalReview,
    Export,
}

impl Default for WizardStep {
    fn default() -> Self {
        WizardStep::Upload
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct WizardSuggestion {
    pub id: String,
    pub field: String,
    pub original: String,
    pub suggestion: String,
    pub accepted: bool,
    pub rejected: bool,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct MutationHistoryEntry {
    pub id: String,
    pub variant_id: String,
    pub mutation_type: MutationType,
    pub description: String,
    pub diff: Vec<DiffOp>,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub created_at: DateTime<Utc>,
    pub tokens_used: u32,
    pub model: String,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum MutationType {
    Tailor,
    KeywordInject,
    BulletRewrite,
    SummaryRewrite,
    SkillAdd,
    SkillRemove,
    FormatAdjust,
    Custom,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct JobTarget {
    pub id: String,
    pub job_title: String,
    pub company_name: Option<String>,
    pub job_description: String,
    pub required_skills: Vec<String>,
    pub preferred_skills: Vec<String>,
    pub salary_range: Option<SalaryRange>,
    pub location: Option<String>,
    pub remote_option: Option<String>,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub created_at: DateTime<Utc>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct ComparisonSession {
    pub id: String,
    pub variant_ids: Vec<String>,
    pub job_target_id: String,
    pub scores: IndexMap<String, f32>, // variant_id -> match_score
    pub winner_id: Option<String>,
    pub notes: String,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub created_at: DateTime<Utc>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct WizardSession {
    pub id: String,
    pub mode: WizardMode,
    pub target: WizardTarget,
    pub progress: f32,
    pub is_complete: bool,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub expires_at: DateTime<Utc>,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum WizardMode {
    JobDescription,
    JobTitle,
}

impl Default for WizardMode {
    fn default() -> Self {
        WizardMode::JobDescription
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct WizardTarget {
    pub job_title: String,
    pub company_name: Option<String>,
    pub job_description: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct DiffOp {
    pub op: String, // "add", "remove", "replace", "move"
    pub path: String,
    pub value: Option<serde_json::Value>,
    pub old_value: Option<serde_json::Value>,
}

// ============================================================================
// PROSPER (Career Growth / Performance Tracking)
// ============================================================================

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct ProsperData {
    pub salary_history: Option<SalaryHistory>,
    pub check_ins: Vec<QuarterlyCheckIn>,
    pub accomplishments: Vec<AccomplishmentEntry>,
    pub employment_state: EmploymentState,
    pub review_cycles: Vec<ReviewCycle>,
    pub self_reviews: Vec<SelfReview>,
    pub external_feedback: Vec<ExternalFeedback>,
    pub accolades: Vec<AccoladeEntry>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct SalaryHistory {
    pub user_id: String,
    pub entries: Vec<SalaryEntry>,
    pub current_annual: Option<u64>,
    pub currency: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SalaryEntry {
    pub id: String,
    pub amount: u64,
    pub currency: String,
    pub period: String, // "annual", "monthly", "hourly"
    pub source: String,  // "base", "bonus", "equity", "total"
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub effective_date: DateTime<Utc>,
    pub notes: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct QuarterlyCheckIn {
    pub id: String,
    pub quarter: String, // "2026-Q1"
    pub goals: Vec<String>,
    pub achievements: Vec<String>,
    pub challenges: Vec<String>,
    pub next_quarter_goals: Vec<String>,
    pub rating: Option<u8>, // 1-5
    #[serde(with = "chrono::serde::ts_milliseconds_option")]
    pub completed_at: Option<DateTime<Utc>>,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub created_at: DateTime<Utc>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AccomplishmentEntry {
    pub id: String,
    pub title: String,
    pub description: String,
    pub impact: String,
    pub metrics: Vec<String>,
    pub tags: Vec<String>,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub date: DateTime<Utc>,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub created_at: DateTime<Utc>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct EmploymentState {
    pub status: EmploymentStatus,
    pub current_company: Option<String>,
    pub current_title: Option<String>,
    pub start_date: Option<String>, // ISO date "2026-01-15"
    pub notice_period_days: Option<u16>,
    pub is_open_to_work: bool,
    pub preferred_start_date: Option<String>,
}

#[derive(Serialize, Deserialize, Clone, Copy, Debug, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum EmploymentStatus {
    Employed,
    OpenToWork,
    InTransition,
    Freelance,
    Sabbatical,
}

impl Default for EmploymentStatus {
    fn default() -> Self {
        EmploymentStatus::Employed
    }
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct ReviewCycle {
    pub id: String,
    pub period: String, // "2026-H1"
    pub reviewer_name: Option<String>,
    pub reviewer_role: Option<String>,
    pub goals: Vec<String>,
    pub feedback: Vec<String>,
    pub rating: Option<u8>,
    pub is_completed: bool,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub created_at: DateTime<Utc>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct SelfReview {
    pub id: String,
    pub period: String,
    pub achievements: Vec<String>,
    pub growth_areas: Vec<String>,
    pub goals: Vec<String>,
    pub rating: Option<u8>,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub created_at: DateTime<Utc>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct ExternalFeedback {
    pub id: String,
    pub request_token: String,
    pub reviewer_name: Option<String>,
    pub reviewer_email: Option<String>,
    pub relationship: String, // "peer", "manager", "report", "client"
    pub strengths: Vec<String>,
    pub growth_areas: Vec<String>,
    pub overall_rating: Option<u8>,
    pub is_anonymous: bool,
    pub is_submitted: bool,
    #[serde(with = "chrono::serde::ts_milliseconds_option")]
    pub submitted_at: Option<DateTime<Utc>>,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub created_at: DateTime<Utc>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AccoladeEntry {
    pub id: String,
    pub title: String,
    pub issuer: String,
    pub description: String,
    pub year: u16,
    pub url: Option<String>,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub created_at: DateTime<Utc>,
}

// ============================================================================
// DISCOVER (Career Assessment / RIASEC / OCEAN)
// ============================================================================

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct DiscoverData {
    pub riasec_answers: Option<RiasecAnswers>,
    pub assessments: Option<AssessmentResults>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct RiasecAnswers {
    pub realistic: u8,
    pub investigative: u8,
    pub artistic: u8,
    pub social: u8,
    pub enterprising: u8,
    pub conventional: u8,
    pub answers: IndexMap<String, u8>, // question_id -> score
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub completed_at: DateTime<Utc>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct AssessmentResults {
    pub riasec: Option<RiasecProfile>,
    pub ocean: Option<OceanProfile>,
    pub jungian: Option<JungianProfile>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct RiasecProfile {
    pub dominant: String,
    pub secondary: String,
    pub scores: IndexMap<String, f32>,
    pub careers: Vec<String>,
    pub traits: Vec<String>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct OceanProfile {
    pub openness: f32,
    pub conscientiousness: f32,
    pub extraversion: f32,
    pub agreeableness: f32,
    pub neuroticism: f32,
    pub interpretation: String,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct JungianProfile {
    pub mbti_type: String, // "INTJ", "ENFP", etc.
    pub cognitive_functions: Vec<String>,
    pub description: String,
}

// ============================================================================
// APPLY (Job Search / Agentic Applications)
// ============================================================================

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct ApplyData {
    pub search_history: Vec<SearchHistoryEntry>,
    pub favorite_searches: Vec<FavoriteSearch>,
    pub applied_jobs: Vec<AppliedJob>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SearchHistoryEntry {
    pub id: String,
    pub query: String,
    pub location: Option<String>,
    pub filters: SearchFilters,
    pub result_count: u32,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub searched_at: DateTime<Utc>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Default)]
#[serde(rename_all = "camelCase")]
pub struct SearchFilters {
    pub remote_only: bool,
    pub min_salary: Option<u64>,
    pub max_salary: Option<u64>,
    pub job_type: Option<String>, // "full-time", "contract", "part-time"
    pub experience_level: Option<String>, // "entry", "mid", "senior"
    pub posted_within_days: Option<u16>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct FavoriteSearch {
    pub id: String,
    pub name: String,
    pub query: String,
    pub location: Option<String>,
    pub filters: SearchFilters,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub created_at: DateTime<Utc>,
}

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct AppliedJob {
    pub id: String,
    pub job_id: String,
    pub company_name: String,
    pub position_title: String,
    pub application_url: String,
    pub status: ApplicationStatus,
    pub resume_variant_id: Option<String>,
    pub cover_letter: Option<String>,
    pub notes: Option<String>,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub applied_at: DateTime<Utc>,
    #[serde(with = "chrono::serde::ts_milliseconds")]
    pub updated_at: DateTime<Utc>,
}
