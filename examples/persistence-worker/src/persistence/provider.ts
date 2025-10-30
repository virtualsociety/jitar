import { LocalPersistenceProvider } from '@jitar/persistence';

// Global persistence provider instance
let persistenceProvider: LocalPersistenceProvider | null = null;

/**
 * Initialize persistence provider (called on worker startup)
 */
export async function initPersistence(filePath: string = './data/carts.json'): Promise<void>
{
    if (persistenceProvider)
    {
        return; // Already initialized
    }

    persistenceProvider = new LocalPersistenceProvider({
        filePath,
        autoSaveInterval: 5000, // Save every 5 seconds
        prettyPrint: true
    });

    await persistenceProvider.start();
    console.log(`[Persistence] Initialized with file: ${filePath}`);
}

/**
 * Get the persistence provider instance
 */
export function getPersistence(): LocalPersistenceProvider
{
    if (!persistenceProvider)
    {
        throw new Error('Persistence provider not initialized. Call initPersistence() first.');
    }
    return persistenceProvider;
}

/**
 * Shutdown persistence provider
 */
export async function shutdownPersistence(): Promise<void>
{
    if (persistenceProvider)
    {
        await persistenceProvider.stop();
        persistenceProvider = null;
        console.log('[Persistence] Shutdown complete');
    }
}
