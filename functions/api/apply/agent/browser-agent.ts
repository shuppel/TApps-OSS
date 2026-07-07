/**
 * Browser Agent — Agentic Job Application Engine
 *
 * Uses @cloudflare/puppeteer (Cloudflare Browser Rendering) to:
 *   1. Navigate to the job application URL
 *   2. Extract all form fields via DOM analysis
 *   3. Use AI to generate values for each field
 *   4. Fill the form (text, select, radio, checkbox, file upload)
 *   5. Handle multi-step forms (click Next, repeat analysis)
 *   6. Detect CAPTCHAs and pause for human review
 *   7. Submit and confirm
 *   8. Return application result
 *
 * Anti-detection measures:
 *   - Randomized typing delays (human-like)
 *   - Realistic User-Agent
 *   - Viewport set to common desktop resolution
 *   - Mouse movement simulation before clicks
 *   - Scroll before interacting with fields
 *
 * CAPTCHA handling:
 *   - Detected via DOM patterns (reCAPTCHA, hCaptcha, Turnstile)
 *   - Does NOT attempt to solve CAPTCHAs
 *   - Returns status 'captcha_required' so user can complete manually
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import puppeteer from '@cloudflare/puppeteer';
import { createLogger } from '../../../lib/logger';
import type { ApplicationProfile } from './profile-mapper';
import {
  DOM_EXTRACTION_SCRIPT,
  generateFieldValues,
  mapFieldsToInstructions,
  type DetectedField,
  type FieldFillInstruction,
} from './form-analyzer';

interface AgentEnv {
  FIREWORKS_API_KEY?: string;
}

const log = createLogger('Apply:BrowserAgent');

// ============================================================================
// TYPES
// ============================================================================

export type AgentStatus =
  | 'submitted'
  | 'captcha_required'
  | 'bot_detected'
  | 'form_error'
  | 'manual_required'
  | 'timeout'
  | 'invalid_url'
  | 'failed';

export interface AgentResult {
  status: AgentStatus;
  fieldsDetected: number;
  fieldsFilled: number;
  stepsCompleted: number;
  stepsTotal: number;
  confirmationUrl?: string;
  confirmationText?: string;
  screenshotBase64?: string; // final screenshot (success or error)
  errorMessage?: string;
  answers?: { question: string; answer: string }[]; // custom Q&A
}

export interface AgentOptions {
  maxSteps?: number; // max form pages to process (default 8)
  maxFillAttempts?: number; // retries per field (default 3)
  typingDelayMs?: number; // base typing delay (default 40ms)
  uploadResumeBuffer?: ArrayBuffer; // resume PDF bytes
  uploadCoverLetterBuffer?: ArrayBuffer; // cover letter PDF bytes (optional)
  debugScreenshots?: boolean; // capture screenshot at each step
}

// ============================================================================
// BROWSER ENVIRONMENT TYPE
// ============================================================================

interface BrowserEnv extends AgentEnv {
  BROWSER: Parameters<typeof puppeteer.launch>[0];
}

// ============================================================================
// MAIN AGENT
// ============================================================================

export async function runApplyAgent(
  url: string,
  profile: ApplicationProfile,
  env: BrowserEnv,
  browserEnv: BrowserEnv,
  options: AgentOptions = {}
): Promise<AgentResult> {
  const { maxSteps = 8, typingDelayMs = 40, uploadResumeBuffer, uploadCoverLetterBuffer } = options;

  const allAnswers: { question: string; answer: string }[] = [];
  let fieldsDetected = 0;
  let fieldsFilled = 0;
  let stepsCompleted = 0;
  const stepsTotal = maxSteps;

  let browser: Awaited<ReturnType<typeof puppeteer.launch>> | null = null;

  try {
    browser = await puppeteer.launch(browserEnv.BROWSER);
    const page = await browser.newPage();

    // Human-like setup
    await page.setViewport({ width: 1440, height: 900 });
    await page.setUserAgent(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36'
    );
    await page.setExtraHTTPHeaders({
      'Accept-Language': 'en-US,en;q=0.9',
      'Accept-Encoding': 'gzip, deflate, br',
    });

    // Navigate to application URL
    log.info('Navigating to application URL', { url });
    let navResponse;
    try {
      navResponse = await page.goto(url, {
        waitUntil: 'networkidle2',
        timeout: 30_000,
      });
    } catch (navErr) {
      return fail('Navigation timeout or invalid URL', 'invalid_url');
    }

    if (!navResponse || navResponse.status() >= 400) {
      return fail(`Page returned ${navResponse?.status()}`, 'invalid_url');
    }

    // Wait for React/Angular/Vue to hydrate
    await sleep(1500);

    // -------------------------------------------------------------------------
    // MULTI-STEP FORM LOOP
    // -------------------------------------------------------------------------

    for (let step = 0; step < maxSteps; step++) {
      log.info('Processing form step', { step, url: page.url() });

      // Check for CAPTCHA
      const captchaDetected = await detectCaptcha(page);
      if (captchaDetected) {
        const screenshot = await captureScreenshot(page);
        return {
          status: 'captcha_required',
          fieldsDetected,
          fieldsFilled,
          stepsCompleted: step,
          stepsTotal,
          screenshotBase64: screenshot,
          errorMessage: 'CAPTCHA detected — manual completion required',
          answers: allAnswers,
        };
      }

      // Check for bot detection page
      if (await detectBotBlock(page)) {
        return fail('Bot detection triggered', 'bot_detected');
      }

      // Check if we've already landed on a confirmation/success page
      const confirmation = await detectConfirmationPage(page);
      if (confirmation.isConfirmed) {
        const screenshot = await captureScreenshot(page);
        return {
          status: 'submitted',
          fieldsDetected,
          fieldsFilled,
          stepsCompleted: step,
          stepsTotal,
          confirmationUrl: page.url(),
          confirmationText: confirmation.message,
          screenshotBase64: screenshot,
          answers: allAnswers,
        };
      }

      // Extract form fields via DOM
      let domResult: {
        fields: DetectedField[];
        submitSelector: string;
        nextSelector?: string;
        pageTitle: string;
        url: string;
      };

      try {
        domResult = (await page.evaluate(DOM_EXTRACTION_SCRIPT)) as typeof domResult;
      } catch (domErr) {
        log.warn('DOM extraction failed, trying screenshot approach', domErr);
        domResult = {
          fields: [],
          submitSelector: 'button[type="submit"]',
          pageTitle: '',
          url: page.url(),
        };
      }

      fieldsDetected += domResult.fields.length;

      // Generate fill instructions
      let instructions: FieldFillInstruction[] = [];

      if (domResult.fields.length > 0) {
        // Try heuristic mapping first (fast, no tokens)
        const heuristic = mapFieldsToInstructions(domResult.fields, profile);
        const unmapped = domResult.fields.filter(
          (f) => !heuristic.find((h) => h.selector === f.selector)
        );

        instructions = [...heuristic];

        // For unmapped fields (custom questions, unusual labels) — use AI
        if (unmapped.length > 0) {
          log.info('Using AI for custom field mapping', { count: unmapped.length });
          let screenshot: string | undefined;
          try {
            screenshot = await captureScreenshot(page);
          } catch {
            /* non-fatal */
          }

          const aiInstructions = await generateFieldValues(env, unmapped, profile, screenshot);
          instructions.push(...aiInstructions);

          // Record Q&A for custom text fields
          for (const inst of aiInstructions) {
            if (inst.type === 'textarea' || (inst.type === 'text' && inst.label.includes('?'))) {
              allAnswers.push({ question: inst.label, answer: inst.value });
            }
          }
        }
      } else {
        // No fields detected via DOM — use AI with screenshot context
        log.info('No DOM fields found, using AI with page context');
        const screenshot = await captureScreenshot(page);
        const aiInstructions = await generateFieldValues(env, [], profile, screenshot);
        instructions = aiInstructions;
        fieldsDetected += aiInstructions.length;
      }

      // Fill all fields
      let stepFilled = 0;
      for (const instruction of instructions) {
        if (instruction.isFileUpload) {
          const buffer = instruction.label.toLowerCase().includes('cover')
            ? uploadCoverLetterBuffer
            : uploadResumeBuffer;

          if (buffer) {
            const filled = await uploadFile(page, instruction.selector, buffer, instruction.label);
            if (filled) stepFilled++;
          }
          continue;
        }

        const filled = await fillField(page, instruction, typingDelayMs);
        if (filled) stepFilled++;
      }

      fieldsFilled += stepFilled;
      stepsCompleted = step + 1;

      // Human pause before action
      await sleep(randomBetween(800, 1500));

      // Determine next action: submit or next-page
      const hasNextButton = !!domResult.nextSelector;
      const isLastStep = !hasNextButton;

      if (isLastStep) {
        // Submit the form
        log.info('Submitting application', { step });

        const submitted = await submitForm(page, domResult.submitSelector);

        if (!submitted) {
          return fail('Could not click submit button', 'form_error');
        }

        // Wait for post-submit navigation/response
        try {
          await page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 15_000 });
        } catch {
          // Single-page forms don't navigate — check for confirmation in-page
          await sleep(2000);
        }

        // Check confirmation
        const finalConfirmation = await detectConfirmationPage(page);
        const screenshot = await captureScreenshot(page);

        return {
          status: finalConfirmation.isConfirmed ? 'submitted' : 'manual_required',
          fieldsDetected,
          fieldsFilled,
          stepsCompleted,
          stepsTotal,
          confirmationUrl: page.url(),
          confirmationText: finalConfirmation.message || undefined,
          screenshotBase64: screenshot,
          answers: allAnswers,
          errorMessage: finalConfirmation.isConfirmed
            ? undefined
            : 'Could not confirm submission — please verify manually',
        };
      } else {
        // Click "Next" to proceed to next step
        log.info('Clicking next button', { step, selector: domResult.nextSelector });
        try {
          await humanClick(page, domResult.nextSelector!);
          await page.waitForNetworkIdle({ timeout: 10_000 }).catch(() => sleep(2000));
        } catch (nextErr) {
          log.warn('Next button click failed', nextErr);
          return fail('Could not advance to next form step', 'form_error');
        }
      }
    }

    // Exceeded max steps without submitting
    return fail(`Exceeded ${maxSteps} form steps`, 'manual_required');
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    log.error('Browser agent fatal error', err);
    return fail(message, 'failed');
  } finally {
    try {
      await browser?.close();
    } catch {
      /* ignore */
    }
  }
}

// ============================================================================
// FORM INTERACTION HELPERS
// ============================================================================

async function fillField(
  page: any,
  instruction: FieldFillInstruction,
  typingDelayMs: number
): Promise<boolean> {
  try {
    const el = await page.$(instruction.selector);
    if (!el) {
      log.warn('Field not found', { selector: instruction.selector, label: instruction.label });
      return false;
    }

    // Scroll field into view
    await el.evaluate((node: Element) =>
      node.scrollIntoView({ behavior: 'smooth', block: 'center' })
    );
    await sleep(randomBetween(100, 300));

    switch (instruction.type) {
      case 'text':
      case 'email':
      case 'tel':
      case 'url':
      case 'number': {
        await el.click({ clickCount: 3 }); // select all
        await el.type(instruction.value, { delay: typingDelayMs + randomBetween(0, 30) });
        break;
      }

      case 'textarea': {
        await el.click();
        await page.keyboard.down('Control');
        await page.keyboard.press('a');
        await page.keyboard.up('Control');
        await el.type(instruction.value, { delay: typingDelayMs + randomBetween(0, 20) });
        break;
      }

      case 'select': {
        // Try to select by visible text
        const valueToSelect = instruction.value;
        const optionValues = await page.evaluate(
          (sel: string, text: string) => {
            const select = (document.querySelector(sel) as unknown) as HTMLSelectElement;
            if (!select) return null;
            // Try matching by text content
            for (const opt of Array.from(select.options)) {
              if (
                opt.text.toLowerCase().includes(text.toLowerCase()) ||
                text.toLowerCase().includes(opt.text.toLowerCase())
              ) {
                return opt.value;
              }
            }
            return null;
          },
          instruction.selector,
          valueToSelect
        );

        if (optionValues) {
          await page.select(instruction.selector, optionValues);
        } else {
          // Fallback: try selecting by partial text
          await el.evaluate((sel: HTMLSelectElement, val: string) => {
            for (const opt of Array.from(sel.options)) {
              if (opt.text.toLowerCase().includes(val.toLowerCase())) {
                sel.value = opt.value;
                sel.dispatchEvent(new Event('change', { bubbles: true }));
                return;
              }
            }
          }, valueToSelect);
        }
        break;
      }

      case 'radio': {
        // Find the radio with matching value/label
        const radioFilled = await page.evaluate(
          (groupName: string, target: string) => {
            const radios = document.querySelectorAll<HTMLInputElement>(
              `input[type="radio"][name="${groupName}"], input[type="radio"][value="${target}"]`
            );
            for (const radio of Array.from(radios)) {
              const label = document.querySelector(`label[for="${radio.id}"]`);
              const text = label?.textContent || radio.value;
              if (text.toLowerCase().includes(target.toLowerCase())) {
                radio.click();
                return true;
              }
            }
            return false;
          },
          instruction.selector.replace('[name="', '').replace('"]', ''),
          instruction.value
        );
        if (!radioFilled) await humanClick(page, instruction.selector);
        break;
      }

      case 'checkbox': {
        const shouldCheck = ['true', 'yes', '1'].includes(instruction.value.toLowerCase());
        const isChecked = await page.$eval(
          instruction.selector,
          (el: HTMLInputElement) => el.checked
        );
        if (shouldCheck !== isChecked) {
          await humanClick(page, instruction.selector);
        }
        break;
      }

      default:
        return false;
    }

    return true;
  } catch (err) {
    log.warn('Field fill failed', {
      selector: instruction.selector,
      label: instruction.label,
      err,
    });
    return false;
  }
}

async function uploadFile(
  page: any,
  selector: string,
  buffer: ArrayBuffer,
  label: string
): Promise<boolean> {
  try {
    const fileInput = await page.$(selector);
    if (!fileInput) {
      // Try to find a file input near the label
      const found = await page.$('input[type="file"]');
      if (!found) return false;

      const byteArray = new Uint8Array(buffer);
      await found.uploadFile({
        name: label.toLowerCase().includes('cover') ? 'cover_letter.pdf' : 'resume.pdf',
        mimeType: 'application/pdf',
        data: byteArray,
      });
      return true;
    }

    const byteArray = new Uint8Array(buffer);
    await fileInput.uploadFile({
      name: label.toLowerCase().includes('cover') ? 'cover_letter.pdf' : 'resume.pdf',
      mimeType: 'application/pdf',
      data: byteArray,
    });

    log.info('File uploaded', { label });
    return true;
  } catch (err) {
    log.warn('File upload failed', { selector, label, err });
    return false;
  }
}

async function submitForm(page: any, submitSelector: string): Promise<boolean> {
  try {
    // Try selector-based click
    const btn = await page.$(submitSelector);
    if (btn) {
      await humanClick(page, submitSelector);
      return true;
    }

    // Fallback: find any visible submit-like button
    const clicked = await page.evaluate(() => {
      const candidates = [
        ...document.querySelectorAll('button[type="submit"]'),
        ...document.querySelectorAll('input[type="submit"]'),
        ...[...document.querySelectorAll('button')].filter((b) =>
          /submit|apply|send/i.test(b.textContent || '')
        ),
      ];
      for (const btn of Array.from(candidates)) {
        const rect = (btn as HTMLElement).getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          (btn as HTMLElement).click();
          return true;
        }
      }
      return false;
    });

    return clicked;
  } catch (err) {
    log.warn('Submit failed', err);
    return false;
  }
}

// ============================================================================
// DETECTION HELPERS
// ============================================================================

async function detectCaptcha(page: any): Promise<boolean> {
  return page.evaluate(() => {
    const captchaPatterns = [
      '[class*="recaptcha"]',
      '[class*="hcaptcha"]',
      '[class*="captcha"]',
      'iframe[src*="recaptcha"]',
      'iframe[src*="hcaptcha"]',
      'iframe[src*="turnstile"]',
      '[class*="cf-turnstile"]',
      '#captcha',
    ];
    return captchaPatterns.some((sel) => !!document.querySelector(sel));
  });
}

async function detectBotBlock(page: any): Promise<boolean> {
  const title = await page.title();
  const blockedTitles = ['access denied', 'forbidden', '403', 'blocked', 'security check'];
  return blockedTitles.some((t) => title.toLowerCase().includes(t));
}

async function detectConfirmationPage(
  page: any
): Promise<{ isConfirmed: boolean; message: string }> {
  return page.evaluate(() => {
    const bodyText = document.body.innerText.toLowerCase();
    const confirmationPhrases = [
      'application submitted',
      'application received',
      'thank you for applying',
      'thank you for your application',
      'successfully submitted',
      'successfully applied',
      'we have received your application',
      'your application has been',
      'application complete',
    ];

    for (const phrase of confirmationPhrases) {
      if (bodyText.includes(phrase)) {
        // Try to get the exact confirmation message
        const headings = document.querySelectorAll('h1, h2, h3, .confirmation, [class*="success"]');
        for (const h of Array.from(headings)) {
          const text = (h as HTMLElement).innerText.trim();
          if (text.length > 10 && text.length < 300) {
            return { isConfirmed: true, message: text };
          }
        }
        return { isConfirmed: true, message: phrase };
      }
    }
    return { isConfirmed: false, message: '' };
  });
}

// ============================================================================
// BROWSER UTILITIES
// ============================================================================

async function humanClick(page: any, selector: string): Promise<void> {
  const el = await page.$(selector);
  if (!el) throw new Error(`Element not found: ${selector}`);

  const box = await el.boundingBox();
  if (!box) {
    await el.click();
    return;
  }

  // Move mouse to element center with small random offset
  await page.mouse.move(
    box.x + box.width / 2 + randomBetween(-3, 3),
    box.y + box.height / 2 + randomBetween(-3, 3),
    { steps: randomBetween(3, 8) }
  );
  await sleep(randomBetween(50, 150));
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

async function captureScreenshot(page: any): Promise<string> {
  try {
    const buffer = await page.screenshot({ encoding: 'base64', type: 'png', fullPage: false });
    return buffer as string;
  } catch {
    return '';
  }
}

function fail(message: string, status: AgentStatus): AgentResult {
  return {
    status,
    fieldsDetected: 0,
    fieldsFilled: 0,
    stepsCompleted: 0,
    stepsTotal: 0,
    errorMessage: message,
    answers: [],
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randomBetween(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
