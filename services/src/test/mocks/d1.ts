/**
 * D1 Database Mock for API Tests
 *
 * Provides an in-memory mock of Cloudflare D1 that tracks table state.
 * Supports basic SQL operations needed for feedback request tests.
 *
 * Usage:
 *   const db = createD1Mock();
 *   const env = { BILLING_DB: db };
 *   // ... call API handler
 *   expect(db._getTable('feedback_requests')).toHaveLength(1);
 *
 * Copyright (c) 2026 Thoughtful App Co. and Erikk Shupp. All rights reserved.
 */

export interface D1Row {
  [key: string]: unknown;
}

export interface D1MockState {
  tables: Record<string, D1Row[]>;
  queries: Array<{ sql: string; params: unknown[] }>;
}

export interface D1Mock {
  prepare: (sql: string) => D1PreparedStatement;
  _getTable: (name: string) => D1Row[];
  _setTable: (name: string, rows: D1Row[]) => void;
  _insertRow: (name: string, row: D1Row) => void;
  _updateRow: (name: string, match: Record<string, unknown>, updates: Record<string, unknown>) => number;
  _getQueries: () => Array<{ sql: string; params: unknown[] }>;
  _reset: () => void;
  _state: D1MockState;
}

interface D1BoundStatement {
  first: <T = D1Row>() => Promise<T | null>;
  all: <T = D1Row>() => Promise<{ results: T[] }>;
  run: () => Promise<{ success: boolean; meta: { changes: number } }>;
}

// D1PreparedStatement can be used both with and without bind()
// - With bind(): prepare(sql).bind(params).first()
// - Without bind(): prepare(sql).first() (for queries with no params)
interface D1PreparedStatement extends D1BoundStatement {
  bind: (...params: unknown[]) => D1BoundStatement;
}

/**
 * Creates a mock D1 database with in-memory storage.
 * Supports common SQL patterns used in feedback API.
 */
export function createD1Mock(initialState: Record<string, D1Row[]> = {}): D1Mock {
  const state: D1MockState = {
    tables: { ...initialState },
    queries: [],
  };

  const ensureTable = (name: string): D1Row[] => {
    if (!state.tables[name]) {
      state.tables[name] = [];
    }
    return state.tables[name];
  };

  const parseTableName = (sql: string): string | null => {
    // Match FROM table_name or INTO table_name or UPDATE table_name
    const match = sql.match(/(?:FROM|INTO|UPDATE)\s+(\w+)/i);
    return match ? match[1] : null;
  };

  const parseWhereConditions = (
    sql: string,
    params: unknown[]
  ): Array<{ column: string; value: unknown }> => {
    const conditions: Array<{ column: string; value: unknown }> = [];
    const whereMatch = sql.match(/WHERE\s+(.+?)(?:ORDER|LIMIT|$)/is);
    if (!whereMatch) return conditions;

    const whereClause = whereMatch[1];

    // Count params before WHERE for INSERT statements
    const beforeWhere = sql.substring(0, sql.indexOf('WHERE'));
    const questionMarksBefore = (beforeWhere.match(/\?/g) || []).length;
    let paramIndex = questionMarksBefore;

    // Match column = ? patterns (parameterized)
    const paramMatches = whereClause.matchAll(/(\w+)\s*=\s*\?/g);
    for (const match of paramMatches) {
      conditions.push({
        column: match[1],
        value: params[paramIndex++],
      });
    }

    // Match column = literal patterns (e.g., is_current = 1, status = 'active')
    // This handles cases where the value is hardcoded in SQL rather than parameterized
    const literalMatches = whereClause.matchAll(/(\w+)\s*=\s*(\d+|'[^']*'|"[^"]*")/g);
    for (const match of literalMatches) {
      const column = match[1];
      const rawValue = match[2];
      let value: unknown;

      // Parse the literal value
      if (rawValue.startsWith("'") || rawValue.startsWith('"')) {
        // String literal - remove quotes
        value = rawValue.slice(1, -1);
      } else {
        // Numeric literal
        value = parseInt(rawValue, 10);
      }

      conditions.push({ column, value });
    }

    // Match column IS NULL / IS NOT NULL
    const nullMatches = whereClause.matchAll(/(\w+)\s+IS\s+(NOT\s+)?NULL/gi);
    for (const match of nullMatches) {
      const column = match[1];
      const isNotNull = !!match[2];
      conditions.push({
        column,
        value: isNotNull ? '__IS_NOT_NULL__' : '__IS_NULL__',
      });
    }

    return conditions;
  };

  const matchesConditions = (
    row: D1Row,
    conditions: Array<{ column: string; value: unknown }>
  ): boolean => {
    return conditions.every((cond) => {
      if (cond.value === '__IS_NULL__') {
        return row[cond.column] === null || row[cond.column] === undefined;
      }
      if (cond.value === '__IS_NOT_NULL__') {
        return row[cond.column] !== null && row[cond.column] !== undefined;
      }
      return row[cond.column] === cond.value;
    });
  };

  const parseInsertColumns = (sql: string): string[] => {
    const match = sql.match(/INSERT\s+INTO\s+\w+\s*\(([^)]+)\)/i);
    if (!match) return [];
    return match[1].split(',').map((col) => col.trim());
  };

  const parseUpdateSets = (
    sql: string,
    params: unknown[]
  ): Array<{ column: string; value: unknown }> => {
    const setMatch = sql.match(/SET\s+(.+?)(?:WHERE|$)/is);
    if (!setMatch) return [];

    const setClause = setMatch[1];
    const updates: Array<{ column: string; value: unknown }> = [];
    const columnMatches = setClause.matchAll(
      /(\w+)\s*=\s*(?:\?|(\w+)\s*\+\s*\d+|COALESCE\(\?,\s*\w+\))/gi
    );
    let paramIndex = 0;

    for (const match of columnMatches) {
      const column = match[1];
      // Handle special cases like resend_count = resend_count + 1
      if (match[2]) {
        // It's an increment expression, skip param
        updates.push({ column, value: '__INCREMENT__' });
      } else {
        updates.push({ column, value: params[paramIndex++] });
      }
    }

    return updates;
  };

  /**
   * Creates a bound statement executor for a given SQL and params.
   * This is reused by both prepare().bind() and prepare() directly.
   */
  const createBoundStatement = (sql: string, params: unknown[]): D1BoundStatement => {
    state.queries.push({ sql, params });

    return {
      first: async <T = D1Row>(): Promise<T | null> => {
        const tableName = parseTableName(sql);
        if (!tableName) return null;

        const table = ensureTable(tableName);
        const conditions = parseWhereConditions(sql, params);

        for (const row of table) {
          if (matchesConditions(row, conditions)) {
            return row as T;
          }
        }
        return null;
      },

      all: async <T = D1Row>(): Promise<{ results: T[] }> => {
        const tableName = parseTableName(sql);
        if (!tableName) return { results: [] };

        const table = ensureTable(tableName);
        const conditions = parseWhereConditions(sql, params);

        const results = table.filter((row) => matchesConditions(row, conditions));
        return { results: results as T[] };
      },

      run: async (): Promise<{ success: boolean; meta: { changes: number } }> => {
        const tableName = parseTableName(sql);
        if (!tableName) return { success: false, meta: { changes: 0 } };

        const table = ensureTable(tableName);

        if (sql.trim().toUpperCase().startsWith('INSERT')) {
          const columns = parseInsertColumns(sql);
          const row: D1Row = {};
          columns.forEach((col, i) => {
            row[col] = params[i];
          });

          // Handle ON CONFLICT (upsert) by replacing existing row
          if (sql.toUpperCase().includes('ON CONFLICT')) {
            const conflictMatch = sql.match(/ON CONFLICT\s*\(([^)]+)\)/i);
            if (conflictMatch) {
              const conflictCols = conflictMatch[1].split(',').map((c) => c.trim());
              const existingIndex = table.findIndex((r) =>
                conflictCols.every((col) => r[col] === row[col])
              );
              if (existingIndex >= 0) {
                // Upsert: replace all values on the existing row
                columns.forEach((col, i) => {
                  table[existingIndex][col] = params[i];
                });
                return { success: true, meta: { changes: 1 } };
              }
            }
          }

          table.push(row);
          return { success: true, meta: { changes: 1 } };
        }

        if (sql.trim().toUpperCase().startsWith('UPDATE')) {
          const updates = parseUpdateSets(sql, params);
          const conditions = parseWhereConditions(sql, params);
          let changes = 0;

          for (const row of table) {
            if (matchesConditions(row, conditions)) {
              for (const update of updates) {
                if (update.value === '__INCREMENT__') {
                  // Handle increment expressions
                  const currentVal = (row[update.column] as number) || 0;
                  row[update.column] = currentVal + 1;
                } else if (update.value !== null || !sql.includes('COALESCE')) {
                  // Don't overwrite with null if using COALESCE
                  row[update.column] = update.value;
                }
              }
              changes++;
            }
          }
          return { success: true, meta: { changes } };
        }

        if (sql.trim().toUpperCase().startsWith('DELETE')) {
          const conditions = parseWhereConditions(sql, params);
          const initialLength = table.length;
          state.tables[tableName] = table.filter((row) => !matchesConditions(row, conditions));
          return {
            success: true,
            meta: { changes: initialLength - state.tables[tableName].length },
          };
        }

        return { success: true, meta: { changes: 0 } };
      },
    };
  };

  const prepare = (sql: string): D1PreparedStatement => {
    // Create a statement that can be used both with and without bind()
    // Without bind: prepare(sql).first() - for queries with no params
    // With bind: prepare(sql).bind(params).first() - for parameterized queries
    const unboundStatement = createBoundStatement(sql, []);

    return {
      // Methods for direct use (no bind)
      first: unboundStatement.first,
      all: unboundStatement.all,
      run: unboundStatement.run,

      // Method for parameterized queries
      bind: (...params: unknown[]): D1BoundStatement => {
        return createBoundStatement(sql, params);
      },
    };
  };

  const _updateRow = (
    name: string,
    match: Record<string, unknown>,
    updates: Record<string, unknown>
  ): number => {
    const table = ensureTable(name);
    let changes = 0;
    for (const row of table) {
      const matches = Object.entries(match).every(([key, value]) => row[key] === value);
      if (matches) {
        Object.entries(updates).forEach(([key, value]) => {
          if (value === '__INCREMENT__') {
            row[key] = ((row[key] as number) || 0) + 1;
          } else {
            row[key] = value;
          }
        });
        changes++;
      }
    }
    return changes;
  };

  return {
    prepare,
    _getTable: (name: string) => state.tables[name] || [],
    _setTable: (name: string, rows: D1Row[]) => {
      state.tables[name] = rows;
    },
    _insertRow: (name: string, row: D1Row) => {
      ensureTable(name).push(row);
    },
    _updateRow,
    _getQueries: () => state.queries,
    _reset: () => {
      state.tables = {};
      state.queries = [];
    },
    _state: state,
  };
}

/**
 * Creates a pre-populated D1 mock with common test data.
 */
export function createD1MockWithSubscriptions(userId: string, products: string[]): D1Mock {
  const db = createD1Mock();

  // Add subscription rows
  for (const product of products) {
    db._insertRow('subscriptions', {
      id: `sub-${product}-${userId}`,
      user_id: userId,
      product,
      status: 'active',
      created_at: new Date().toISOString(),
    });
  }

  return db;
}
