/**
 * Generate a unique ID using crypto.randomUUID()
 * Centralized to avoid duplicate exports across schemas
 */
export function generateId(): string {
  return crypto.randomUUID();
}
