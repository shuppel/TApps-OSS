/**
 * ExperienceEditor - Modal for adding/editing work experiences
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal, createEffect, Show } from 'solid-js';
import { Modal, ThemeType } from './Modal';
import { WorkExperience } from '../../../../schemas/tenure/common.schema';
import { Grid, Col, Column } from '@shared/ui'
import { prepareStoreV2 as prepareStore } from '../store-idb';
import { mobileTokens } from '../../../../theme/mobile-tokens';

interface ExperienceEditorProps {
  isOpen: boolean;
  onClose: () => void;
  currentTheme: () => ThemeType;
  experience?: WorkExperience; // If provided, edit mode. If undefined, add mode.
  onSave: (experience: Omit<WorkExperience, 'id'>) => void;
}

/**
 * Format a Date object to YYYY-MM-DD string for input[type="date"]
 */
const formatDateForInput = (date: Date | string | undefined): string => {
  if (!date) return '';
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '';
  return d.toISOString().split('T')[0];
};

/**
 * Parse a YYYY-MM-DD string back to a Date object
 */
const parseDateFromInput = (value: string): Date | undefined => {
  if (!value) return undefined;
  const d = new Date(value);
  return isNaN(d.getTime()) ? undefined : d;
};

export const ExperienceEditor: Component<ExperienceEditorProps> = (props) => {
  const theme = () => props.currentTheme();

  // Form state
  const [company, setCompany] = createSignal('');
  const [title, setTitle] = createSignal('');
  const [location, setLocation] = createSignal('');
  const [locationType, setLocationType] = createSignal<'remote' | 'hybrid' | 'onsite' | ''>('');
  const [startDate, setStartDate] = createSignal('');
  const [endDate, setEndDate] = createSignal('');
  const [isCurrentJob, setIsCurrentJob] = createSignal(false);
  const [description, setDescription] = createSignal('');
  const [skillsInput, setSkillsInput] = createSignal('');
  const [achievementsInput, setAchievementsInput] = createSignal('');
  const [bulletPointsInput, setBulletPointsInput] = createSignal('');

  // Validation state
  const [errors, setErrors] = createSignal<Record<string, string>>({});

  // Track whether we've already populated from this experience
  // This prevents overwriting user edits if the modal stays open and data updates
  const [lastPopulatedExperienceId, setLastPopulatedExperienceId] = createSignal<string | null>(
    null
  );

  // Reset form when modal opens/closes or experience changes
  createEffect(() => {
    // Explicitly track both dependencies at top level for Solid reactivity
    const isOpen = props.isOpen;
    const exp = props.experience;
    const expId = exp?.id;

    if (!isOpen) {
      // Modal closed - reset tracking state
      setLastPopulatedExperienceId(null);
      return;
    }

    // Modal is open
    if (exp) {
      // Edit mode - check if this is a different experience than we last populated
      if (lastPopulatedExperienceId() !== expId) {
        // Populate fields with defensive fallbacks for all properties
        setCompany(exp.company ?? '');
        setTitle(exp.title ?? '');
        setLocation(exp.location ?? '');
        setLocationType(exp.locationType ?? '');

        // Defensive date handling — accept Date instances, ISO strings, or undefined
        const startDateVal = exp.startDate;
        const endDateVal = exp.endDate;
        const hasValidEndDate = !!endDateVal && !isNaN(new Date(endDateVal).getTime());
        setStartDate(formatDateForInput(startDateVal as Date | string | undefined));
        setEndDate(formatDateForInput(endDateVal as Date | string | undefined));
        setIsCurrentJob(!hasValidEndDate);

        setDescription(exp.description ?? '');
        setSkillsInput((exp.skills ?? []).join(', '));
        setAchievementsInput((exp.achievements ?? []).join('\n'));
        setBulletPointsInput((exp.bulletPoints ?? []).join('\n'));

        // Mark this experience as populated
        setLastPopulatedExperienceId(expId ?? null);
      }
      // If same experience, preserve user edits (don't repopulate)
    } else {
      // Add mode - always reset for new entries
      resetForm();
      setLastPopulatedExperienceId(null);
    }
    setErrors({});
  });

  const resetForm = () => {
    setCompany('');
    setTitle('');
    setLocation('');
    setLocationType('');
    setStartDate('');
    setEndDate('');
    setIsCurrentJob(false);
    setDescription('');
    setSkillsInput('');
    setAchievementsInput('');
    setBulletPointsInput('');
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!company().trim()) {
      newErrors.company = 'Company name is required';
    }
    if (!title().trim()) {
      newErrors.title = 'Job title is required';
    }
    if (!startDate()) {
      newErrors.startDate = 'Start date is required';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = () => {
    if (!validate()) return;

    // Parse skills from comma-separated string
    const skills = skillsInput()
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    // Propagate new experience skills to the global skills list (deduplicated)
    const globalSkills = prepareStore.state.masterResume?.parsedSections.skills ?? [];
    const newSkills = skills.filter(
      (s) => !globalSkills.some((gs) => gs.toLowerCase() === s.toLowerCase())
    );
    for (const skill of newSkills) {
      prepareStore.addSkill(skill);
    }

    // Parse achievements from newline-separated string
    const achievements = achievementsInput()
      .split('\n')
      .map((a) => a.trim())
      .filter((a) => a.length > 0);

    // Parse bullet points from newline-separated string
    const bulletPoints = bulletPointsInput()
      .split('\n')
      .map((b) => b.trim().replace(/^[•\-*]\s*/, '')) // Strip any leading bullet chars
      .filter((b) => b.length > 0);

    const experience: Omit<WorkExperience, 'id'> = {
      company: company().trim(),
      title: title().trim(),
      startDate: parseDateFromInput(startDate())!,
      endDate: isCurrentJob() ? undefined : parseDateFromInput(endDate()),
      location: location().trim() || undefined,
      locationType: locationType() || undefined,
      description: description().trim(),
      skills,
      achievements,
      bulletPoints,
    };

    props.onSave(experience);
    props.onClose();
  };

  const handleCancel = () => {
    props.onClose();
  };

  // Styles matching AddJobModal patterns
  const inputStyle = (): Record<string, string> => ({
    width: '100%',
    padding: '12px 16px',
    background: theme().colors.background,
    border: `1px solid ${theme().colors.border}`,
    'border-radius': '10px',
    color: theme().colors.text,
    'font-size': '14px',
    'font-family': theme().fonts.body,
    outline: 'none',
    transition: 'border-color 0.15s ease',
    'box-sizing': 'border-box',
  });

  const labelStyle = (): Record<string, string> => ({
    display: 'block',
    'margin-bottom': '6px',
    'font-size': '13px',
    'font-weight': '500',
    'font-family': theme().fonts.body,
    color: theme().colors.textMuted,
  });

  const errorStyle = (): Record<string, string> => ({
    margin: '4px 0 0',
    'font-size': '12px',
    color: '#EF4444',
    'font-family': theme().fonts.body,
  });

  const buttonPrimary = (): Record<string, string> => ({
    padding: '12px 24px',
    background: theme().colors.primary,
    border: 'none',
    'border-radius': '10px',
    color: theme().colors.background,
    'font-size': '14px',
    'font-family': theme().fonts.body,
    'font-weight': '600',
    cursor: 'pointer',
    display: 'flex',
    'align-items': 'center',
    'justify-content': 'center',
    gap: '8px',
    transition: 'all 0.15s ease',
  });

  const buttonSecondary = (): Record<string, string> => ({
    padding: '12px 24px',
    background: 'transparent',
    border: `1px solid ${theme().colors.border}`,
    'border-radius': '10px',
    color: theme().colors.text,
    'font-size': '14px',
    'font-family': theme().fonts.body,
    'font-weight': '500',
    cursor: 'pointer',
    display: 'flex',
    'align-items': 'center',
    'justify-content': 'center',
    gap: '8px',
    transition: 'all 0.15s ease',
  });

  const modalTitle = () => (props.experience ? 'Edit Experience' : 'Add Experience');

  return (
    <Modal
      isOpen={props.isOpen}
      onClose={props.onClose}
      title={modalTitle()}
      currentTheme={props.currentTheme}
      maxWidth="600px"
    >
      <Column gap="md">
        {/* Company & Title - Two column grid */}
        <Grid columns={1} columnsMd={2} gap="md">
          <Col>
            <label style={labelStyle()}>Company Name *</label>
            <input
              type="text"
              value={company()}
              onInput={(e) => setCompany(e.currentTarget.value)}
              placeholder="e.g., Acme Corp"
              style={inputStyle()}
            />
            <Show when={errors().company}>
              <p style={errorStyle()}>{errors().company}</p>
            </Show>
          </Col>
          <Col>
            <label style={labelStyle()}>Job Title *</label>
            <input
              type="text"
              value={title()}
              onInput={(e) => setTitle(e.currentTarget.value)}
              placeholder="e.g., Senior Software Engineer"
              style={inputStyle()}
            />
            <Show when={errors().title}>
              <p style={errorStyle()}>{errors().title}</p>
            </Show>
          </Col>
        </Grid>

        {/* Location & Type - Two column grid */}
        <Grid columns={1} columnsMd={2} gap="md">
          <Col>
            <label style={labelStyle()}>Location</label>
            <input
              type="text"
              value={location()}
              onInput={(e) => setLocation(e.currentTarget.value)}
              placeholder="e.g., San Francisco, CA"
              style={inputStyle()}
            />
          </Col>
          <Col>
            <label style={labelStyle()}>Type</label>
            <select
              value={locationType()}
              onChange={(e) =>
                setLocationType(e.currentTarget.value as 'remote' | 'hybrid' | 'onsite' | '')
              }
              style={{
                ...inputStyle(),
                cursor: 'pointer',
              }}
            >
              <option value="">Not specified</option>
              <option value="remote">Remote</option>
              <option value="hybrid">Hybrid</option>
              <option value="onsite">On-site</option>
            </select>
          </Col>
        </Grid>

        {/* Start & End Date - Two column grid */}
        <Grid columns={1} columnsMd={2} gap="md">
          <Col>
            <label style={labelStyle()}>Start Date *</label>
            <input
              type="date"
              value={startDate()}
              onInput={(e) => setStartDate(e.currentTarget.value)}
              style={inputStyle()}
            />
            <Show when={errors().startDate}>
              <p style={errorStyle()}>{errors().startDate}</p>
            </Show>
          </Col>
          <Col>
            <label style={labelStyle()}>End Date</label>
            <input
              type="date"
              value={endDate()}
              onInput={(e) => setEndDate(e.currentTarget.value)}
              disabled={isCurrentJob()}
              style={{
                ...inputStyle(),
                opacity: isCurrentJob() ? '0.5' : '1',
                cursor: isCurrentJob() ? 'not-allowed' : 'text',
              }}
            />
          </Col>
        </Grid>

        {/* Currently working here checkbox */}
        <div>
          <label
            style={{
              display: 'flex',
              'align-items': 'center',
              gap: '8px',
              cursor: 'pointer',
              'font-size': '13px',
              'font-family': theme().fonts.body,
              color: theme().colors.text,
            }}
          >
            <input
              type="checkbox"
              checked={isCurrentJob()}
              onChange={(e) => {
                setIsCurrentJob(e.currentTarget.checked);
                if (e.currentTarget.checked) {
                  setEndDate('');
                }
              }}
              style={{ cursor: 'pointer' }}
            />
            Currently working here
          </label>
        </div>

        {/* Role Overview */}
        <div>
          <label style={labelStyle()}>Role Overview</label>
          <textarea
            value={description()}
            onInput={(e) => setDescription(e.currentTarget.value)}
            placeholder="A short paragraph summarizing your role, team, and scope. This renders as a paragraph above your bullets."
            rows={4}
            style={{
              ...inputStyle(),
              resize: 'vertical',
              'line-height': '1.5',
            }}
          />
        </div>

        {/* Skills - Comma separated */}
        <div>
          <label style={labelStyle()}>Skills</label>
          <input
            type="text"
            value={skillsInput()}
            onInput={(e) => setSkillsInput(e.currentTarget.value)}
            placeholder="e.g., React, TypeScript, Node.js (comma-separated)"
            style={inputStyle()}
          />
          <p
            style={{
              margin: '4px 0 0',
              'font-size': mobileTokens.fontSize.sm,
              color: theme().colors.textMuted,
              'font-family': theme().fonts.body,
            }}
          >
            Separate skills with commas
          </p>
        </div>

        {/* Resume Bullets */}
        <div>
          <label style={labelStyle()}>Resume Bullets</label>
          <textarea
            value={bulletPointsInput()}
            onInput={(e) => setBulletPointsInput(e.currentTarget.value)}
            placeholder="Led cross-functional team of 8 engineers...&#10;Increased revenue by 34% through...&#10;Redesigned core architecture reducing latency by..."
            rows={4}
            style={{
              ...inputStyle(),
              resize: 'vertical',
              'line-height': '1.5',
            }}
          />
          <p
            style={{
              margin: '4px 0 0',
              'font-size': mobileTokens.fontSize.sm,
              color: theme().colors.textMuted,
              'font-family': theme().fonts.body,
            }}
          >
            Short, action-oriented statements that appear on your resume. One per line. Start with a
            strong verb.
          </p>
        </div>

        {/* Key Achievements */}
        <div>
          <label style={labelStyle()}>Key Achievements</label>
          <textarea
            value={achievementsInput()}
            onInput={(e) => setAchievementsInput(e.currentTarget.value)}
            placeholder="Won Engineer of the Year 2024...&#10;Shipped feature generating $2M ARR...&#10;Reduced infrastructure costs by 60%..."
            rows={4}
            style={{
              ...inputStyle(),
              resize: 'vertical',
              'line-height': '1.5',
            }}
          />
          <p
            style={{
              margin: '4px 0 0',
              'font-size': mobileTokens.fontSize.sm,
              color: theme().colors.textMuted,
              'font-family': theme().fonts.body,
            }}
          >
            Standout wins, awards, and quantifiable results. These render separately from bullets.
            One per line.
          </p>
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: '12px', 'margin-top': '8px' }}>
          <button onClick={handleCancel} style={{ ...buttonSecondary(), flex: 1 }}>
            Cancel
          </button>
          <button onClick={handleSave} style={{ ...buttonPrimary(), flex: 2 }}>
            Save
          </button>
        </div>
      </Column>
    </Modal>
  );
};

export default ExperienceEditor;
