import { initPersistence } from '../persistence/provider.js';

/**
 * Initialize worker - called when worker starts
 * This is a hook function that Jitar can call on startup
 */
export default async function initialize(): Promise<void>
{
    const workerUrl = process.env.WORKER_URL || 'unknown';
    const dataFile = `./data/worker-${workerUrl.split(':').pop()}.json`;
    
    await initPersistence(dataFile);
    console.log(`[Worker] Initialized with persistence at ${dataFile}`);
}
