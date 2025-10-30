import StateEntry from './StateEntry.js';

/**
 * Options for reading state
 */
export interface ReadOptions
{
    /** Expected version for consistency check */
    expectedVersion?: string;
}

/**
 * Options for writing state
 */
export interface WriteOptions
{
    /** Expected version for optimistic concurrency control */
    expectedVersion?: string;
    
    /** Time-to-live in seconds (for providers that support it) */
    ttl?: number;
    
    /** Additional metadata to store with the state */
    metadata?: Record<string, unknown>;
}

/**
 * Core persistence provider interface for key-value state storage.
 * Inspired by Microsoft Orleans grain persistence.
 */
export interface PersistenceProvider
{
    /**
     * Read state for a given key
     * @param key The unique identifier for the state
     * @param options Optional read options
     * @returns The state entry or undefined if not found
     */
    read<T = unknown>(key: string, options?: ReadOptions): Promise<StateEntry<T> | undefined>;

    /**
     * Write state for a given key
     * @param key The unique identifier for the state
     * @param state The state data to persist
     * @param options Optional write options
     * @returns The updated state entry with version information
     */
    write<T = unknown>(key: string, state: T, options?: WriteOptions): Promise<StateEntry<T>>;

    /**
     * Delete state for a given key
     * @param key The unique identifier for the state
     * @param options Optional delete options with version check
     */
    delete(key: string, options?: { expectedVersion?: string }): Promise<void>;

    /**
     * Check if state exists for a given key
     * @param key The unique identifier for the state
     */
    exists(key: string): Promise<boolean>;

    /**
     * Clear all state (useful for testing)
     */
    clear(): Promise<void>;

    /**
     * Start the provider (initialize connections, etc.)
     */
    start(): Promise<void>;

    /**
     * Stop the provider (close connections, cleanup, etc.)
     */
    stop(): Promise<void>;
}

export default PersistenceProvider;
