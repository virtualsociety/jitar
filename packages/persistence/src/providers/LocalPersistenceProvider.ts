import { randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import { dirname } from 'path';
import PersistenceProvider, { ReadOptions, WriteOptions } from '../PersistenceProvider.js';
import StateEntry from '../StateEntry.js';
import PersistenceError from '../errors/PersistenceError.js';
import VersionMismatch from '../errors/VersionMismatch.js';

export interface LocalPersistenceOptions
{
    /** Optional file path for persistence across restarts */
    filePath?: string;
    
    /** Auto-save interval in milliseconds (default: 5000, 0 to disable) */
    autoSaveInterval?: number;
    
    /** Pretty print JSON (useful for debugging) */
    prettyPrint?: boolean;
}

/**
 * In-memory persistence provider for development and testing.
 * Optionally persists to a file for durability across restarts.
 */
export class LocalPersistenceProvider implements PersistenceProvider
{
    private store = new Map<string, StateEntry>();
    private saveTimer?: NodeJS.Timeout;
    private readonly options: Required<LocalPersistenceOptions>;
    private isDirty = false;
    private isStarted = false;

    constructor(options: LocalPersistenceOptions = {})
    {
        this.options = {
            filePath: options.filePath ?? '',
            autoSaveInterval: options.autoSaveInterval ?? 5000,
            prettyPrint: options.prettyPrint ?? false
        };
    }

    async start(): Promise<void>
    {
        if (this.isStarted)
        {
            return;
        }

        if (this.options.filePath)
        {
            await this.loadFromFile();
            
            if (this.options.autoSaveInterval > 0)
            {
                this.saveTimer = setInterval(
                    () => this.saveToFile(),
                    this.options.autoSaveInterval
                );
            }
        }

        this.isStarted = true;
    }

    async stop(): Promise<void>
    {
        if (!this.isStarted)
        {
            return;
        }

        if (this.saveTimer)
        {
            clearInterval(this.saveTimer);
            this.saveTimer = undefined;
        }

        if (this.options.filePath && this.isDirty)
        {
            await this.saveToFile();
        }

        this.isStarted = false;
    }

    async read<T = unknown>(key: string, options?: ReadOptions): Promise<StateEntry<T> | undefined>
    {
        const entry = this.store.get(key) as StateEntry<T> | undefined;

        if (entry && options?.expectedVersion && entry.version !== options.expectedVersion)
        {
            throw new VersionMismatch(key, options.expectedVersion, entry.version ?? 'undefined');
        }

        return entry;
    }

    async write<T = unknown>(key: string, state: T, options?: WriteOptions): Promise<StateEntry<T>>
    {
        const existing = this.store.get(key);

        if (options?.expectedVersion && existing?.version !== options.expectedVersion)
        {
            throw new VersionMismatch(
                key,
                options.expectedVersion,
                existing?.version ?? 'undefined'
            );
        }

        const entry: StateEntry<T> = {
            state,
            version: randomUUID(),
            lastModified: new Date(),
            metadata: options?.metadata
        };

        this.store.set(key, entry);
        this.isDirty = true;

        return entry;
    }

    async delete(key: string, options?: { expectedVersion?: string }): Promise<void>
    {
        const existing = this.store.get(key);

        if (options?.expectedVersion && existing?.version !== options.expectedVersion)
        {
            throw new VersionMismatch(
                key,
                options.expectedVersion,
                existing?.version ?? 'undefined'
            );
        }

        this.store.delete(key);
        this.isDirty = true;
    }

    async exists(key: string): Promise<boolean>
    {
        return this.store.has(key);
    }

    async clear(): Promise<void>
    {
        this.store.clear();
        this.isDirty = true;
    }

    /**
     * Get all keys in the store
     */
    keys(): string[]
    {
        return Array.from(this.store.keys());
    }

    /**
     * Get the number of entries in the store
     */
    size(): number
    {
        return this.store.size;
    }

    private async loadFromFile(): Promise<void>
    {
        if (!this.options.filePath)
        {
            return;
        }

        try
        {
            const data = await fs.readFile(this.options.filePath, 'utf-8');
            const parsed = JSON.parse(data);

            this.store.clear();
            
            for (const [key, entry] of Object.entries(parsed))
            {
                const stateEntry = entry as StateEntry;
                if (stateEntry.lastModified)
                {
                    stateEntry.lastModified = new Date(stateEntry.lastModified);
                }
                this.store.set(key, stateEntry);
            }

            this.isDirty = false;
        }
        catch (error)
        {
            if ((error as NodeJS.ErrnoException).code === 'ENOENT')
            {
                // File doesn't exist yet, that's okay
                return;
            }
            throw new PersistenceError(
                `Failed to load state from file: ${this.options.filePath}`,
                error as Error
            );
        }
    }

    private async saveToFile(): Promise<void>
    {
        if (!this.options.filePath || !this.isDirty)
        {
            return;
        }

        try
        {
            const data: Record<string, StateEntry> = {};
            for (const [key, entry] of this.store.entries())
            {
                data[key] = entry;
            }

            const json = this.options.prettyPrint
                ? JSON.stringify(data, null, 2)
                : JSON.stringify(data);

            // Ensure directory exists
            await fs.mkdir(dirname(this.options.filePath), { recursive: true });
            await fs.writeFile(this.options.filePath, json, 'utf-8');

            this.isDirty = false;
        }
        catch (error)
        {
            throw new PersistenceError(
                `Failed to save state to file: ${this.options.filePath}`,
                error as Error
            );
        }
    }
}

export default LocalPersistenceProvider;
