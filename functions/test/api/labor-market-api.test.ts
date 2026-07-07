/**
 * Labor Market API Tests
 *
 * Tests for the Labor Market API endpoints:
 * - GET /api/labor-market/snapshot - Fetch cached D1 snapshot
 *
 * These tests verify the D1-cached labor market data system.
 *
 * UAT Reference: docs/tenure/testing/LABOR_MARKET_TESTING.md
 *
 * Copyright (c) 2025 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createD1Mock, type D1Mock } from '../mocks/d1';
import { onRequestGet } from '../../api/labor-market/snapshot';

// ============================================================================
// RESPONSE TYPES
// ============================================================================

interface SnapshotResponse {
  success: boolean;
  error?: string;
  data?: {
    period: string;
    nationalUnemploymentRate: number;
    unemploymentRateChange: number;
    totalEmployment: number;
    monthlyJobChange: number;
    laborForceParticipationRate: number;
    jobOpenings: number;
    quitsRate: number;
    inflation: number;
    marketCondition: 'strong' | 'moderate' | 'weak' | 'uncertain';
    highlights: string[];
  };
  meta?: {
    blsDataPeriod: string;
    fetchedAt: string;
    ageHours: number;
    cached: boolean;
  };
}

// ============================================================================
// TEST FIXTURES
// ============================================================================

function createSnapshotRow(overrides: Record<string, unknown> = {}) {
  const now = Date.now();
  return {
    id: 'snapshot-test-001',
    period: 'January 2026',
    national_unemployment_rate: 3.7,
    unemployment_rate_change: -0.1,
    total_employment: 159_000_000,
    monthly_job_change: 200_000,
    labor_force_participation_rate: 62.5,
    job_openings: 9_500,
    quits_rate: 2.3,
    inflation: 3.2,
    market_condition: 'strong',
    highlights: JSON.stringify([
      'Low unemployment indicates tight labor market',
      'High job openings suggest employer demand exceeds supply',
    ]),
    bls_data_period: 'M01 2026',
    fetched_at: now - 3600_000, // 1 hour ago
    created_at: now - 3600_000,
    is_current: 1,
    ...overrides,
  };
}

function createMockRequest(): Request {
  return new Request('https://www.thoughtfulapp.co/api/labor-market/snapshot', {
    method: 'GET',
  });
}

async function getBody(response: Response): Promise<SnapshotResponse> {
  return (await response.json()) as SnapshotResponse;
}

// ============================================================================
// SNAPSHOT ENDPOINT TESTS
// ============================================================================

describe('GET /api/labor-market/snapshot', () => {
  let db: D1Mock;

  beforeEach(() => {
    db = createD1Mock();
    vi.clearAllMocks();
  });

  describe('Success Cases', () => {
    it('should return current snapshot when available', async () => {
      // Arrange
      const snapshotRow = createSnapshotRow();
      db._insertRow('labor_market_snapshots', snapshotRow);

      // Act
      const response = await onRequestGet({
        request: createMockRequest(),
        env: { BILLING_DB: db as unknown as D1Database },
      });

      // Assert
      expect(response.status).toBe(200);

      const body = await getBody(response);
      expect(body.success).toBe(true);
      expect(body.data).toBeDefined();

      // Verify snapshot fields are mapped correctly (snake_case -> camelCase)
      expect(body.data!.period).toBe('January 2026');
      expect(body.data!.nationalUnemploymentRate).toBe(3.7);
      expect(body.data!.unemploymentRateChange).toBe(-0.1);
      expect(body.data!.totalEmployment).toBe(159_000_000);
      expect(body.data!.monthlyJobChange).toBe(200_000);
      expect(body.data!.laborForceParticipationRate).toBe(62.5);
      expect(body.data!.jobOpenings).toBe(9_500);
      expect(body.data!.quitsRate).toBe(2.3);
      expect(body.data!.inflation).toBe(3.2);
      expect(body.data!.marketCondition).toBe('strong');
      expect(body.data!.highlights).toEqual([
        'Low unemployment indicates tight labor market',
        'High job openings suggest employer demand exceeds supply',
      ]);

      // Verify metadata
      expect(body.meta).toBeDefined();
      expect(body.meta!.blsDataPeriod).toBe('M01 2026');
      expect(body.meta!.cached).toBe(true);
      expect(typeof body.meta!.ageHours).toBe('number');
    });

    it('should return correct cache control headers', async () => {
      // Arrange
      db._insertRow('labor_market_snapshots', createSnapshotRow());

      // Act
      const response = await onRequestGet({
        request: createMockRequest(),
        env: { BILLING_DB: db as unknown as D1Database },
      });

      // Assert
      expect(response.headers.get('Cache-Control')).toBe('public, max-age=3600');
      expect(response.headers.get('Content-Type')).toBe('application/json');
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
    });

    it('should handle moderate market condition', async () => {
      // Arrange
      const snapshotRow = createSnapshotRow({
        market_condition: 'moderate',
        national_unemployment_rate: 4.5,
        highlights: JSON.stringify(['Labor market conditions are balanced']),
      });
      db._insertRow('labor_market_snapshots', snapshotRow);

      // Act
      const response = await onRequestGet({
        request: createMockRequest(),
        env: { BILLING_DB: db as unknown as D1Database },
      });

      // Assert
      const body = await getBody(response);
      expect(body.data!.marketCondition).toBe('moderate');
      expect(body.data!.highlights).toContain('Labor market conditions are balanced');
    });

    it('should handle weak market condition', async () => {
      // Arrange
      const snapshotRow = createSnapshotRow({
        market_condition: 'weak',
        national_unemployment_rate: 7.2,
        highlights: JSON.stringify(['Elevated unemployment signals economic challenges']),
      });
      db._insertRow('labor_market_snapshots', snapshotRow);

      // Act
      const response = await onRequestGet({
        request: createMockRequest(),
        env: { BILLING_DB: db as unknown as D1Database },
      });

      // Assert
      const body = await getBody(response);
      expect(body.data!.marketCondition).toBe('weak');
      expect(body.data!.nationalUnemploymentRate).toBe(7.2);
    });

    it('should handle uncertain market condition', async () => {
      // Arrange
      const snapshotRow = createSnapshotRow({
        market_condition: 'uncertain',
        highlights: JSON.stringify(['Economic indicators are mixed']),
      });
      db._insertRow('labor_market_snapshots', snapshotRow);

      // Act
      const response = await onRequestGet({
        request: createMockRequest(),
        env: { BILLING_DB: db as unknown as D1Database },
      });

      // Assert
      const body = await getBody(response);
      expect(body.data!.marketCondition).toBe('uncertain');
    });
  });

  describe('Error Cases', () => {
    it('should return 404 when no snapshot exists', async () => {
      // Arrange - empty database

      // Act
      const response = await onRequestGet({
        request: createMockRequest(),
        env: { BILLING_DB: db as unknown as D1Database },
      });

      // Assert
      expect(response.status).toBe(404);

      const body = await getBody(response);
      expect(body.success).toBe(false);
      expect(body.error).toContain('No labor market data available');
    });

    it('should only return current snapshot, not historical', async () => {
      // Arrange - insert historical (non-current) snapshot
      db._insertRow(
        'labor_market_snapshots',
        createSnapshotRow({
          id: 'old-snapshot',
          is_current: 0,
          period: 'December 2025',
        })
      );

      // Act
      const response = await onRequestGet({
        request: createMockRequest(),
        env: { BILLING_DB: db as unknown as D1Database },
      });

      // Assert - should not find the non-current snapshot
      expect(response.status).toBe(404);
    });

    it('should handle empty highlights array', async () => {
      // Arrange
      const snapshotRow = createSnapshotRow({
        highlights: '[]',
      });
      db._insertRow('labor_market_snapshots', snapshotRow);

      // Act
      const response = await onRequestGet({
        request: createMockRequest(),
        env: { BILLING_DB: db as unknown as D1Database },
      });

      // Assert
      const body = await getBody(response);
      expect(body.data!.highlights).toEqual([]);
    });
  });

  describe('Data Freshness', () => {
    it('should calculate age correctly for recent data', async () => {
      // Arrange - data fetched 2 hours ago
      const twoHoursAgo = Date.now() - 2 * 60 * 60 * 1000;
      db._insertRow(
        'labor_market_snapshots',
        createSnapshotRow({
          fetched_at: twoHoursAgo,
        })
      );

      // Act
      const response = await onRequestGet({
        request: createMockRequest(),
        env: { BILLING_DB: db as unknown as D1Database },
      });

      // Assert
      const body = await getBody(response);
      expect(body.meta!.ageHours).toBeGreaterThanOrEqual(1);
      expect(body.meta!.ageHours).toBeLessThanOrEqual(3);
    });

    it('should include ISO timestamp in fetchedAt', async () => {
      // Arrange
      db._insertRow('labor_market_snapshots', createSnapshotRow());

      // Act
      const response = await onRequestGet({
        request: createMockRequest(),
        env: { BILLING_DB: db as unknown as D1Database },
      });

      // Assert
      const body = await getBody(response);
      expect(body.meta!.fetchedAt).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/);
    });
  });

  describe('CORS', () => {
    it('should include CORS headers in response', async () => {
      // Arrange
      db._insertRow('labor_market_snapshots', createSnapshotRow());

      // Act
      const response = await onRequestGet({
        request: createMockRequest(),
        env: { BILLING_DB: db as unknown as D1Database },
      });

      // Assert
      expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*');
      expect(response.headers.get('Access-Control-Allow-Methods')).toBe('GET, OPTIONS');
    });
  });
});

// ============================================================================
// BLS DATA VALIDATION TESTS
// ============================================================================

describe('Labor Market Data Validation', () => {
  let db: D1Mock;

  beforeEach(() => {
    db = createD1Mock();
  });

  it('should handle zero values gracefully', async () => {
    // Arrange
    const snapshotRow = createSnapshotRow({
      unemployment_rate_change: 0,
      monthly_job_change: 0,
    });
    db._insertRow('labor_market_snapshots', snapshotRow);

    // Act
    const response = await onRequestGet({
      request: createMockRequest(),
      env: { BILLING_DB: db as unknown as D1Database },
    });

    // Assert
    const body = await getBody(response);
    expect(body.data!.unemploymentRateChange).toBe(0);
    expect(body.data!.monthlyJobChange).toBe(0);
  });

  it('should handle negative values correctly', async () => {
    // Arrange
    const snapshotRow = createSnapshotRow({
      unemployment_rate_change: -0.3,
      monthly_job_change: -50_000,
      inflation: -0.5, // deflation
    });
    db._insertRow('labor_market_snapshots', snapshotRow);

    // Act
    const response = await onRequestGet({
      request: createMockRequest(),
      env: { BILLING_DB: db as unknown as D1Database },
    });

    // Assert
    const body = await getBody(response);
    expect(body.data!.unemploymentRateChange).toBe(-0.3);
    expect(body.data!.monthlyJobChange).toBe(-50_000);
    expect(body.data!.inflation).toBe(-0.5);
  });

  it('should handle large employment numbers', async () => {
    // Arrange
    const snapshotRow = createSnapshotRow({
      total_employment: 165_000_000, // 165 million
      job_openings: 11_000, // 11 million (in thousands)
    });
    db._insertRow('labor_market_snapshots', snapshotRow);

    // Act
    const response = await onRequestGet({
      request: createMockRequest(),
      env: { BILLING_DB: db as unknown as D1Database },
    });

    // Assert
    const body = await getBody(response);
    expect(body.data!.totalEmployment).toBe(165_000_000);
    expect(body.data!.jobOpenings).toBe(11_000);
  });
});

// ============================================================================
// MARKET CONDITION LOGIC TESTS
// ============================================================================

describe('Market Condition Analysis', () => {
  let db: D1Mock;

  beforeEach(() => {
    db = createD1Mock();
  });

  it('should identify strong market conditions', async () => {
    // Arrange - low unemployment (<4%) + high job openings (>8000)
    const snapshotRow = createSnapshotRow({
      national_unemployment_rate: 3.5,
      job_openings: 10_000,
      market_condition: 'strong',
      highlights: JSON.stringify([
        'Low unemployment indicates tight labor market',
        'High job openings suggest employer demand exceeds supply',
      ]),
    });
    db._insertRow('labor_market_snapshots', snapshotRow);

    // Act
    const response = await onRequestGet({
      request: createMockRequest(),
      env: { BILLING_DB: db as unknown as D1Database },
    });

    // Assert
    const body = await getBody(response);
    expect(body.data!.marketCondition).toBe('strong');
    expect(body.data!.highlights.length).toBeGreaterThan(0);
  });

  it('should track high inflation impact', async () => {
    // Arrange - inflation > 3%
    const snapshotRow = createSnapshotRow({
      inflation: 5.2,
      highlights: JSON.stringify([
        'Low unemployment indicates tight labor market',
        'Inflation at 5.2% may impact real wages',
      ]),
    });
    db._insertRow('labor_market_snapshots', snapshotRow);

    // Act
    const response = await onRequestGet({
      request: createMockRequest(),
      env: { BILLING_DB: db as unknown as D1Database },
    });

    // Assert
    const body = await getBody(response);
    expect(body.data!.inflation).toBe(5.2);
    expect(body.data!.highlights.some((h: string) => h.includes('Inflation'))).toBe(true);
  });

  it('should track high quits rate', async () => {
    // Arrange - quits rate > 2.5%
    const snapshotRow = createSnapshotRow({
      quits_rate: 2.8,
      highlights: JSON.stringify([
        'Labor market conditions are balanced',
        'High quit rate suggests worker confidence in job prospects',
      ]),
    });
    db._insertRow('labor_market_snapshots', snapshotRow);

    // Act
    const response = await onRequestGet({
      request: createMockRequest(),
      env: { BILLING_DB: db as unknown as D1Database },
    });

    // Assert
    const body = await getBody(response);
    expect(body.data!.quitsRate).toBe(2.8);
    expect(body.data!.highlights.some((h: string) => h.includes('quit rate'))).toBe(true);
  });
});
