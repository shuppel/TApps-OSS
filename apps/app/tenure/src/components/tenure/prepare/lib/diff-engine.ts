/**
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

/**
 * A segment in a word-level diff result.
 */
export interface DiffSegment {
  /** The type of change for this segment. */
  type: 'equal' | 'delete' | 'insert';
  /** The text content of this segment. */
  text: string;
}

/**
 * Tokenize text into words and whitespace tokens.
 *
 * Non-whitespace sequences and whitespace sequences are captured as separate
 * tokens so the original text can be reconstructed exactly by concatenating
 * them in order.
 */
function tokenize(text: string): string[] {
  return text.match(/\S+|\s+/g) || [];
}

/**
 * Compute the Longest Common Subsequence (LCS) of two token arrays using
 * dynamic programming, then backtrack to collect aligned token pairs.
 *
 * @param oldTokens - Tokens from the original text.
 * @param newTokens - Tokens from the revised text.
 * @returns Array of `[oldIndex, newIndex]` pairs that form the LCS.
 */
function computeLcsPairs(oldTokens: string[], newTokens: string[]): [number, number][] {
  const m = oldTokens.length;
  const n = newTokens.length;

  // dp[i][j] = length of LCS of oldTokens[0..i-1] and newTokens[0..j-1]
  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (oldTokens[i - 1] === newTokens[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }

  // Backtrack to collect aligned pairs
  const pairs: [number, number][] = [];
  let i = m;
  let j = n;

  while (i > 0 && j > 0) {
    if (oldTokens[i - 1] === newTokens[j - 1] && dp[i][j] === dp[i - 1][j - 1] + 1) {
      pairs.push([i - 1, j - 1]);
      i--;
      j--;
    } else if (dp[i - 1][j] >= dp[i][j - 1]) {
      i--;
    } else {
      j--;
    }
  }

  pairs.reverse();
  return pairs;
}

/**
 * Append a token to the segments array, merging with the previous segment
 * when the change type is the same.
 */
function pushSegment(segments: DiffSegment[], type: DiffSegment['type'], text: string): void {
  if (segments.length > 0 && segments[segments.length - 1].type === type) {
    segments[segments.length - 1].text += text;
  } else {
    segments.push({ type, text });
  }
}

/**
 * Compute a word-level diff between two strings using a longest-common-
 * subsequence (LCS) algorithm on word tokens.
 *
 * Whitespace is preserved as separate tokens so punctuation and spacing are
 * maintained exactly in the reconstructed output. Consecutive tokens of the
 * same change type are merged into a single segment.
 *
 * @param oldText - The original text.
 * @param newText - The revised text.
 * @returns An array of diff segments.
 */
export function computeWordDiff(oldText: string, newText: string): DiffSegment[] {
  const oldTokens = tokenize(oldText);
  const newTokens = tokenize(newText);
  const pairs = computeLcsPairs(oldTokens, newTokens);

  const segments: DiffSegment[] = [];
  let oldIdx = 0;
  let newIdx = 0;

  for (const [oldPos, newPos] of pairs) {
    // Emit deletes for old tokens that appear before this aligned pair
    while (oldIdx < oldPos) {
      pushSegment(segments, 'delete', oldTokens[oldIdx]);
      oldIdx++;
    }

    // Emit inserts for new tokens that appear before this aligned pair
    while (newIdx < newPos) {
      pushSegment(segments, 'insert', newTokens[newIdx]);
      newIdx++;
    }

    // Emit equal for the matched pair itself
    pushSegment(segments, 'equal', oldTokens[oldIdx]);
    oldIdx++;
    newIdx++;
  }

  // Emit any trailing deleted tokens
  while (oldIdx < oldTokens.length) {
    pushSegment(segments, 'delete', oldTokens[oldIdx]);
    oldIdx++;
  }

  // Emit any trailing inserted tokens
  while (newIdx < newTokens.length) {
    pushSegment(segments, 'insert', newTokens[newIdx]);
    newIdx++;
  }

  return segments;
}

/**
 * Escape HTML special characters in a string.
 */
function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * Generate HTML with `<del>` and `<ins>` tags from diff segments.
 *
 * @param segments - Diff segments produced by {@link computeWordDiff}.
 * @returns HTML string suitable for testing or export.
 */
export function generateRedlineHtml(segments: DiffSegment[]): string {
  return segments
    .map((seg) => {
      const escaped = escapeHtml(seg.text);
      if (seg.type === 'delete') return `<del>${escaped}</del>`;
      if (seg.type === 'insert') return `<ins>${escaped}</ins>`;
      return escaped;
    })
    .join('');
}
