/**
 * JobInput - Add job postings to track
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { Component, createSignal } from 'solid-js';
import { liquidTenure, pipelineAnimations } from '../theme/liquid-tenure';
import { FluidCard } from '../ui';
import { IconFileText } from '../ui/Icons';
import { Grid, Col, Column } from '@shared/ui'
import { calmTokens } from '@/theme/calm-tokens';

interface JobInputProps {
  currentTheme: () => Partial<typeof liquidTenure> & typeof liquidTenure;
  onJobAdded: () => void;
}

export const JobInput: Component<JobInputProps> = (props) => {
  const theme = () => props.currentTheme();

  // Form state
  const [jobPostingText, setJobPostingText] = createSignal('');
  const [companyName, setCompanyName] = createSignal('');
  const [roleName, setRoleName] = createSignal('');
  const [jobUrl, setJobUrl] = createSignal('');
  const [notes, setNotes] = createSignal('');

  const inputStyle = () => ({
    width: '100%',
    padding: '12px 16px',
    background: theme().colors.background,
    border: `1px solid ${theme().colors.border}`,
    'border-radius': '10px',
    color: theme().colors.text,
    'font-size': '14px',
    'font-family': "'Space Grotesk', system-ui, sans-serif",
    outline: 'none',
    transition: `border-color ${pipelineAnimations.fast}`,
    'box-sizing': 'border-box' as const,
  });

  const labelStyle = () => ({
    display: 'block',
    'margin-bottom': '6px',
    'font-size': '13px',
    'font-weight': '500',
    'font-family': "'Space Grotesk', system-ui, sans-serif",
    color: theme().colors.textMuted,
  });

  return (
    <div style={{ 'max-width': '700px' }}>
      {/* Job Details Form */}
      <FluidCard>
        <h3
          style={{
            margin: '0 0 20px',
            'font-size': '18px',
            'font-family': "'Playfair Display', Georgia, serif",
            'font-weight': '600',
            color: calmTokens.colors.text,
            display: 'flex',
            'align-items': 'center',
            gap: '10px',
          }}
        >
          <IconFileText size={20} color={calmTokens.colors.text} /> Add Job
        </h3>

        <Column gap="md">
          {/* Company & Role */}
          <Grid columns={1} columnsMd={2} gap="md">
            <Col>
              <label style={labelStyle()}>Company Name *</label>
              <input
                type="text"
                value={companyName()}
                onInput={(e) => setCompanyName(e.currentTarget.value)}
                placeholder="e.g., Acme Corp"
                style={inputStyle()}
              />
            </Col>
            <Col>
              <label style={labelStyle()}>Role *</label>
              <input
                type="text"
                value={roleName()}
                onInput={(e) => setRoleName(e.currentTarget.value)}
                placeholder="e.g., Senior Software Engineer"
                style={inputStyle()}
              />
            </Col>
          </Grid>

          {/* Job URL */}
          <div>
            <label style={labelStyle()}>Job URL</label>
            <input
              type="url"
              value={jobUrl()}
              onInput={(e) => setJobUrl(e.currentTarget.value)}
              placeholder="https://..."
              style={inputStyle()}
            />
          </div>

          {/* Job Posting Text */}
          <div>
            <label style={labelStyle()}>Job Posting Text</label>
            <textarea
              value={jobPostingText()}
              onInput={(e) => setJobPostingText(e.currentTarget.value)}
              placeholder="Paste the job description here for reference..."
              rows={6}
              style={{
                ...inputStyle(),
                resize: 'vertical',
                'line-height': '1.5',
              }}
            />
          </div>

          {/* Notes */}
          <div>
            <label style={labelStyle()}>Notes</label>
            <textarea
              value={notes()}
              onInput={(e) => setNotes(e.currentTarget.value)}
              placeholder="Any notes about this opportunity..."
              rows={3}
              style={{
                ...inputStyle(),
                resize: 'vertical',
              }}
            />
          </div>

          {/* Submit Button */}
          {/* TEMPORARY: disabled due to missing handleSubmit and buttonPrimary functions */}
          {/* <button
             onClick={handleSubmit}
             disabled={!companyName() || !roleName()}
             style={{
               ...buttonPrimary(),
               cursor: companyName() && roleName() ? 'pointer' : 'not-allowed',
               opacity: companyName() && roleName() ? 1 : 0.5,
             }}
           >
             Add Job
           </button> */}
        </Column>
      </FluidCard>
    </div>
  );
};

export default JobInput;
