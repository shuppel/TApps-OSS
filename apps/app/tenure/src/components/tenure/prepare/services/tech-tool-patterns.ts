/**
 * Tech Tool Pattern Matching — Curated common SaaS/tech keywords for JD extraction.
 *
 * NOT an exhaustive encyclopedia. If a tool is not here, it falls through to
 * heuristic detection (acronyms, suffix patterns) in the extractor service.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

// Known tool names that appear frequently enough to hard-list.
// Everything else is caught by the heuristic patterns in the service.
// prettier-ignore
export const KNOWN_TOOLS = new Set([
  'aws', 'gcp', 'azure', 'salesforce', 'hubspot', 'marketo', 'tableau',
  'power bi', 'snowflake', 'databricks', 'postgres', 'mysql', 'mongodb',
  'redis', 'elasticsearch', 'kafka', 'docker', 'kubernetes', 'terraform',
  'jenkins', 'github', 'gitlab', 'jira', 'slack', 'notion', 'asana',
  'figma', 'sketch', 'adobe', 'wordpress', 'shopify', 'sap', 'oracle',
  'workday', 'greenhouse', 'lever', 'zoom', 'teams', 'excel',
  'airtable', 'linear', 'react', 'angular', 'vue', 'django', 'flask',
  'rails', 'spring', 'laravel', 'express', 'graphql', 'sql', 'python',
  'javascript', 'typescript', 'go', 'rust', 'java', 'c++', 'c#', 'ruby',
  'php', 'scala', 'swift', 'kotlin', 'flutter', 'tensorflow', 'pytorch',
  'pandas', 'numpy', 'hadoop', 'spark', 'looker', 'amplitude', 'mixpanel',
  'segment', 'stripe', 'twilio', 'sendgrid', 'nginx', 'rabbitmq',
]);

// Regex patterns for tool-like phrases. A phrase matching any of these is
// categorised as a tool even if not in KNOWN_TOOLS.
export const TOOL_PATTERNS = [
  /\b(aws|gcp|azure)\b/i,
  /\b(salesforce|hubspot|marketo|workday|greenhouse|lever)\b/i,
  /\b[A-Z]{2,5}\b/, // Acronyms: CRM, ERP, SQL, ETL, BI, etc.
  /\b\w+\s+(platform|software|framework|tool|suite|engine|cloud|database|db|crm|erp|cms|ehr|emr|system|equipment)\b/i,
];

// Programming / data-science languages
// prettier-ignore
export const LANGS = new Set([
  'python', 'javascript', 'typescript', 'java', 'go', 'rust', 'c++', 'c#',
  'ruby', 'php', 'scala', 'swift', 'kotlin', 'dart', 'r', 'matlab', 'sas',
  'sql', 'nosql', 'html', 'css', 'sass', 'less', 'bash', 'powershell',
]);
