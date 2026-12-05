/**
 * Main types barrel export
 * Re-exports all types from subdirectories for backward compatibility
 */

// Domain types (backward compatible)
export * from './domain/poker';
export * from './domain/training';
export * from './domain/stats';
export * from './domain/auth';

// API types
export * from './api/responses';
export * from './api/requests';
export * from './api/errors';

// UI types
export * from './ui/components';
export * from './ui/coloring';

// Re-export everything from domain for convenience
export * from './domain';
