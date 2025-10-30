/**
 * Represents a stored state entry with metadata
 */
export interface StateEntry<T = unknown>
{
    /** The state data */
    state: T;
    
    /** Version/ETag for optimistic concurrency control */
    version?: string;
    
    /** Timestamp when the state was last modified */
    lastModified?: Date;
    
    /** Optional metadata for custom provider implementations */
    metadata?: Record<string, unknown>;
}

export default StateEntry;
