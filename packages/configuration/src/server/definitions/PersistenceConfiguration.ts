import type { LocalPersistenceOptions } from '@jitar/persistence';

export type PersistenceProviderType = 'local' | 'custom';

export type PersistenceConfiguration = {
    /** The type of persistence provider to use */
    provider: 'local';
    
    /** Options for the local provider */
    options?: LocalPersistenceOptions;
} | {
    /** The type of persistence provider to use */
    provider: 'custom';
    
    /** Path to custom provider module */
    modulePath: string;
    
    /** Options for the custom provider */
    options?: Record<string, unknown>;
};

export default PersistenceConfiguration;
