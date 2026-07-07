/**
 * Skills Categorization API - Cloudflare Worker
 *
 * Categorizes and prioritizes user skills using Fireworks AI.
 * Organizes skills into technical, soft, tools, and domain categories,
 * detects duplicates, and suggests priority skills for resume highlighting.
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { z } from 'zod';
import { authorizeSubscriptionFeature } from '../../lib/auth-middleware';
import { resumeLog } from '../../lib/logger';
import { generateCompletion } from '../../lib/ai/provider';
import { resolveModelForFeature } from '../../lib/ai/model-registry';

interface Env {
  TACO_ENV?: 'production' | 'staging' | 'preview';
  FIREWORKS_API_KEY?: string;
  JWT_SECRET: string;
  AUTH_DB: D1Database;
  BILLING_DB: D1Database;
}

// ============================================================================
// REQUEST/RESPONSE SCHEMAS
// ============================================================================

const CategorizeSkillsRequestSchema = z.object({
  skills: z.array(z.string()).min(1, 'At least one skill is required'),
  targetRoles: z.array(z.string()).optional(),
  proficiencies: z
    .record(z.enum(['expert', 'advanced', 'intermediate', 'beginner']))
    .optional(),
});

type CategorizeSkillsRequest = z.infer<typeof CategorizeSkillsRequestSchema>;

interface CategorizedSkills {
  technical: string[]; // Languages, frameworks, concepts
  soft: string[]; // Leadership, communication
  tools: string[]; // Software, platforms
  domain: string[]; // Industry knowledge
}

interface CategorizeSkillsResponse {
  success: boolean;
  categorized: CategorizedSkills;
  priority: string[]; // Top 10 skills to highlight
  duplicates: [string, string][]; // Pairs of detected duplicates (JS/JavaScript)
  suggestions: string[]; // Missing skills to consider adding
  processingTime: number;
  aiTokensUsed: number;
}

// ============================================================================
// AI PROMPTS
// ============================================================================

const SYSTEM_PROMPT = `You are a senior technical recruiter and career strategist with 15+ years of experience in resume optimization and ATS (Applicant Tracking System) strategies. Your expertise includes:

- Understanding which skills recruiters prioritize for different roles
- Organizing skills into clear, scannable categories
- Identifying duplicate skills with different naming (JS vs JavaScript)
- Suggesting missing skills based on target roles and current skill sets
- Knowledge of current job market trends and in-demand technologies

SKILL CATEGORIZATION BEST PRACTICES:
1. Technical: Programming languages, frameworks, libraries, technical concepts, methodologies
2. Soft: Leadership, communication, collaboration, problem-solving, management
3. Tools: Software applications, platforms, IDEs, project management tools, design tools
4. Domain: Industry-specific knowledge, regulations, standards, business domains

DUPLICATE DETECTION:
- Identify variations of the same skill (JS/JavaScript, React.js/React, VS Code/Visual Studio Code)
- Flag similar technologies that might be redundant (Python/Django could be separate, but JS/Node overlap)
- Note soft skills that are essentially the same (Teamwork/Collaboration)

PRIORITIZATION STRATEGY:
- Lead with skills most relevant to target roles
- Prioritize expert/advanced level skills
- Balance breadth with recency (recent high-demand skills rank higher)
- Include both technical depth and complementary soft skills
- Maximum 10 priority skills for resume header

SUGGESTIONS LOGIC:
- Suggest missing complementary skills (if React, suggest TypeScript)
- Include modern alternatives to outdated skills
- Add skills commonly requested with target roles
- Recommend 3-5 specific, actionable additions`;

// ============================================================================
// MAIN HANDLER
// ============================================================================

export async function onRequestPost(context: { request: Request; env: Env }) {
  const { request, env } = context;
  const startTime = Date.now();

  // SECURITY: Validate authentication and check subscription
  const authResult = await authorizeSubscriptionFeature(request, env, {
    requiredProducts: ['tenure_extras', 'taco_club'],
  });

  if (!authResult.success) {
    return authResult.response;
  }

  const { auth } = authResult;

  // Check Fireworks API key
  const apiKey = env.FIREWORKS_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({
        error: 'API key not configured',
        code: 'MISSING_API_KEY',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    // Parse and validate request
    const body = await request.json().catch(() => ({}));
    const validation = CategorizeSkillsRequestSchema.safeParse(body);

    if (!validation.success) {
      return new Response(
        JSON.stringify({
          error: 'Invalid request',
          code: 'VALIDATION_ERROR',
          details: validation.error.errors,
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const requestData = validation.data;

    resumeLog.info('Categorizing skills for user:', auth.userId, {
      skillCount: requestData.skills.length,
      targetRoles: requestData.targetRoles,
    });

    // Categorize skills using Fireworks
    const result = await categorizeSkills(requestData, env);

    const processingTime = Date.now() - startTime;

    const response: CategorizeSkillsResponse = {
      success: true,
      categorized: result.categorized,
      priority: result.priority,
      duplicates: result.duplicates,
      suggestions: result.suggestions,
      processingTime,
      aiTokensUsed: result.tokensUsed,
    };

    resumeLog.info('Skills categorization complete:', {
      userId: auth.userId,
      technicalCount: result.categorized.technical.length,
      softCount: result.categorized.soft.length,
      toolsCount: result.categorized.tools.length,
      domainCount: result.categorized.domain.length,
      priorityCount: result.priority.length,
      processingTime,
      tokensUsed: result.tokensUsed,
    });

    return new Response(
      JSON.stringify(response),
      {
        headers: { 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    resumeLog.error('Skills categorization error:', error);

    // Handle specific error types
    if (error instanceof Error) {
      if (error.message.includes('rate limit') || error.message.includes('429')) {
        return new Response(
          JSON.stringify({
            error: 'Rate limited',
            code: 'RATE_LIMITED',
            message: 'AI service is currently experiencing high demand. Please try again in a moment.',
          }),
          { status: 429, headers: { 'Content-Type': 'application/json' } }
        );
      }
    }

    return new Response(
      JSON.stringify({
        error: 'Failed to categorize skills',
        code: 'CATEGORIZATION_FAILED',
        details: error instanceof Error ? error.message : 'Unknown error',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } }
    );
  }
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * Categorize skills using Fireworks AI
 */
async function categorizeSkills(
  data: CategorizeSkillsRequest,
  env: Env
): Promise<{
  categorized: CategorizedSkills;
  priority: string[];
  duplicates: [string, string][];
  suggestions: string[];
  tokensUsed: number;
}> {
  const userPrompt = buildPrompt(data);

  // Resolve model for skills categorization
  const modelConfig = resolveModelForFeature('skills_categorize');
  if (!modelConfig) {
    throw new Error('No model configured for skills_categorize feature');
  }

  try {
    const response = await generateCompletion(
      {
        model: modelConfig.model,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.3, // Lower temperature for consistent categorization
        maxTokens: 2000,
        jsonMode: true,
      },
      env
    );

    // Parse JSON response
    const parsed = parseAIResponse(response.content);

    const tokensUsed = response.usage
      ? response.usage.inputTokens + response.usage.outputTokens
      : 0;

    return {
      categorized: parsed.categorized,
      priority: parsed.priority,
      duplicates: parsed.duplicates,
      suggestions: parsed.suggestions,
      tokensUsed,
    };
  } catch (error) {
    resumeLog.error('AI categorization error:', error);
    throw error;
  }
}

/**
 * Build the user prompt with skill data
 */
function buildPrompt(data: CategorizeSkillsRequest): string {
  const sections: string[] = [];

  // Skills list
  sections.push(`SKILLS TO CATEGORIZE:\n${data.skills.join('\n')}`);

  // Target roles for context
  if (data.targetRoles && data.targetRoles.length > 0) {
    sections.push(`TARGET ROLES:\n${data.targetRoles.join(', ')}`);
  }

  // Proficiency levels if provided
  if (data.proficiencies && Object.keys(data.proficiencies).length > 0) {
    const profText = Object.entries(data.proficiencies)
      .map(([skill, level]) => `${skill}: ${level}`)
      .join('\n');
    sections.push(`PROFICIENCY LEVELS:\n${profText}`);
  }

  return `Categorize and prioritize these skills for a professional resume:

${sections.join('\n\n')}

INSTRUCTIONS:
1. Categorize each skill into exactly one category:
   - technical: Programming languages, frameworks, technical concepts, methodologies
   - soft: Leadership, communication, collaboration, problem-solving
   - tools: Software, platforms, IDEs, project management tools
   - domain: Industry knowledge, regulations, business domains

2. Identify and flag duplicate skills (different names for same skill):
   - Include pairs like ["JS", "JavaScript"] or ["React.js", "React"]
   - Include soft skill duplicates like ["Teamwork", "Collaboration"]

3. Create a priority list of exactly 10 skills to highlight:
   - Most relevant to target roles (if provided)
   - Balance of technical and complementary soft skills
   - Lead with highest proficiency or most in-demand skills

4. Suggest 3-5 missing skills to consider adding:
   - Complementary skills to existing ones
   - Modern alternatives to potentially outdated skills
   - Skills commonly requested for the target roles

Return ONLY valid JSON in this exact format:
{
  "categorized": {
    "technical": ["skill1", "skill2"],
    "soft": ["skill1", "skill2"],
    "tools": ["skill1", "skill2"],
    "domain": ["skill1", "skill2"]
  },
  "priority": ["top skill", "second skill", ...], // Exactly 10 skills max
  "duplicates": [["JS", "JavaScript"], ["VS Code", "Visual Studio Code"]],
  "suggestions": ["TypeScript", "AWS Lambda", "GraphQL"]
}`;
}

/**
 * Parse and validate AI response JSON
 */
function parseAIResponse(text: string): {
  categorized: CategorizedSkills;
  priority: string[];
  duplicates: [string, string][];
  suggestions: string[];
} {
  // Extract JSON from response (handle markdown code blocks)
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('No JSON found in AI response');
  }

  try {
    const parsed = JSON.parse(jsonMatch[0]);

    // Validate structure
    if (!parsed.categorized || typeof parsed.categorized !== 'object') {
      throw new Error('Invalid categorized object in response');
    }

    // Ensure all categories exist
    const categorized: CategorizedSkills = {
      technical: Array.isArray(parsed.categorized.technical) ? parsed.categorized.technical : [],
      soft: Array.isArray(parsed.categorized.soft) ? parsed.categorized.soft : [],
      tools: Array.isArray(parsed.categorized.tools) ? parsed.categorized.tools : [],
      domain: Array.isArray(parsed.categorized.domain) ? parsed.categorized.domain : [],
    };

    // Validate priority array
    const priority = Array.isArray(parsed.priority) ? parsed.priority.slice(0, 10) : [];

    // Validate duplicates array
    const duplicates: [string, string][] = Array.isArray(parsed.duplicates)
      ? parsed.duplicates.filter(
          (d: unknown): d is [string, string] =>
            Array.isArray(d) && d.length === 2 && typeof d[0] === 'string' && typeof d[1] === 'string'
        )
      : [];

    // Validate suggestions array
    const suggestions = Array.isArray(parsed.suggestions) ? parsed.suggestions.slice(0, 5) : [];

    return {
      categorized,
      priority,
      duplicates,
      suggestions,
    };
  } catch (error) {
    resumeLog.error('Failed to parse AI response:', error, { text: text.slice(0, 200) });
    throw new Error(
      `Failed to parse AI response: ${error instanceof Error ? error.message : 'Unknown error'}`
    );
  }
}

// Handle CORS preflight
export async function onRequestOptions() {
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    },
  });
}
