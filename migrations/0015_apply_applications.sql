-- Apply Applications Table
-- Tracks every agentic job application attempt.
-- One row per application attempt (retries create new rows).
--
-- status flow:
--   queued → in_progress → submitted        (success)
--                        → captcha_required  (needs human)
--                        → failed            (error / max retries)
--                        → manual_required   (complex form, hand off to user)
--
-- Migration: 0015_apply_applications.sql

CREATE TABLE IF NOT EXISTS apply_applications (
  id                    TEXT    NOT NULL PRIMARY KEY,
  user_id               TEXT    NOT NULL,
  job_id                TEXT    NOT NULL,  -- FK → apply_jobs.id
  batch_id              TEXT,             -- FK → apply_batches.id (null if single)

  -- Job context (snapshot at time of apply)
  job_title             TEXT    NOT NULL,
  company               TEXT    NOT NULL,
  application_url       TEXT    NOT NULL,

  -- Status
  status                TEXT    NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued','in_progress','submitted','captcha_required','failed','manual_required','skipped')),
  attempt_number        INTEGER NOT NULL DEFAULT 1,
  error_message         TEXT,
  fail_reason           TEXT    CHECK (fail_reason IN ('captcha','bot_detected','form_error','timeout','invalid_url','max_retries',NULL)),

  -- Documents used (JSON snapshots so we know exactly what was submitted)
  resume_content        TEXT,   -- JSON: ResumeContentForApply
  cover_letter          TEXT,   -- Plain text cover letter
  answers               TEXT,   -- JSON: array of {question, answer} for custom questions

  -- Form analysis results
  form_fields_detected  INTEGER NOT NULL DEFAULT 0,
  form_fields_filled    INTEGER NOT NULL DEFAULT 0,
  steps_total           INTEGER NOT NULL DEFAULT 1,
  steps_completed       INTEGER NOT NULL DEFAULT 0,

  -- Confirmation
  confirmation_url      TEXT,
  confirmation_text     TEXT,   -- "Application submitted" text extracted
  confirmation_snapshot TEXT,   -- R2 key for screenshot

  -- Timing
  queued_at             INTEGER NOT NULL,
  started_at            INTEGER,
  completed_at          INTEGER,
  created_at            INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_apply_apps_user     ON apply_applications (user_id);
CREATE INDEX IF NOT EXISTS idx_apply_apps_job      ON apply_applications (job_id);
CREATE INDEX IF NOT EXISTS idx_apply_apps_batch    ON apply_applications (batch_id);
CREATE INDEX IF NOT EXISTS idx_apply_apps_status   ON apply_applications (user_id, status);
CREATE INDEX IF NOT EXISTS idx_apply_apps_created  ON apply_applications (user_id, created_at DESC);
