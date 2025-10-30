# @jitar/persistence

Pluggable persistence abstraction for Jitar applications, inspired by Microsoft Orleans grain persistence. Provides a flexible key-value storage system with built-in support for optimistic concurrency control, versioning, and multiple provider backends.

## Features

- **Simple Key-Value API** - Store and retrieve state with straightforward read/write/delete operations
- **Optimistic Concurrency Control** - Built-in version checking to prevent conflicting updates
- **Pluggable Providers** - Swap storage backends without changing application code
- **LocalProvider** - In-memory storage with optional file persistence for development
- **Type-Safe** - Full TypeScript support with generic state types
- **Extensible** - Easy to create custom providers for your specific needs

## Installation

```bash
npm install @jitar/persistence
```

## Quick Start

```typescript
import { LocalPersistenceProvider } from '@jitar/persistence';

// Create provider
const provider = new LocalPersistenceProvider({
    filePath: './data/state.json',
    prettyPrint: true
});

await provider.start();

// Write state
const entry = await provider.write('user:123', {
    name: 'Alice',
    email: 'alice@example.com'
});

// Read state
const stored = await provider.read('user:123');
console.log(stored.state); // { name: 'Alice', email: 'alice@example.com' }

// Update with version check
await provider.write('user:123', 
    { name: 'Alice Smith', email: 'alice@example.com' },
    { expectedVersion: entry.version }
);

// Clean up
await provider.stop();
```

## Core Concepts

### State Entry

Every stored value is wrapped in a `StateEntry` with metadata:

```typescript
interface StateEntry<T> {
    state: T;                           // Your data
    version?: string;                   // Auto-generated UUID for concurrency control
    lastModified?: Date;                // Timestamp of last update
    metadata?: Record<string, unknown>; // Custom metadata
}
```

### Optimistic Concurrency

Use version checking to prevent conflicting updates:

```typescript
const entry = await provider.read('counter');

await provider.write('counter', { count: entry.state.count + 1 }, {
    expectedVersion: entry.version  // Fails if version changed
});
```

## LocalPersistenceProvider

In-memory storage with optional file backup.

### Options

```typescript
interface LocalPersistenceOptions {
    filePath?: string;        // File path for persistence
    autoSaveInterval?: number; // Auto-save interval in ms (default: 5000, 0 to disable)
    prettyPrint?: boolean;    // Pretty-print JSON (default: false)
}
```

### Example

```typescript
const provider = new LocalPersistenceProvider({
    filePath: './data/state.json',
    autoSaveInterval: 10000,  // Save every 10 seconds
    prettyPrint: true         // Human-readable JSON
});

await provider.start();

// State automatically saved to file
await provider.write('key', { value: 'data' });

// Load persisted state on restart
await provider.stop();
await provider.start();  // Loads from file
```

## API Reference

### PersistenceProvider Interface

```typescript
interface PersistenceProvider {
    // Read state for a key
    read<T>(key: string, options?: ReadOptions): Promise<StateEntry<T> | undefined>;
    
    // Write state for a key
    write<T>(key: string, state: T, options?: WriteOptions): Promise<StateEntry<T>>;
    
    // Delete state for a key
    delete(key: string, options?: { expectedVersion?: string }): Promise<void>;
    
    // Check if key exists
    exists(key: string): Promise<boolean>;
    
    // Clear all state
    clear(): Promise<void>;
    
    // Start the provider
    start(): Promise<void>;
    
    // Stop the provider
    stop(): Promise<void>;
}
```

### LocalPersistenceProvider Additional Methods

```typescript
class LocalPersistenceProvider {
    // Get all keys
    keys(): string[];
    
    // Get entry count
    size(): number;
}
```

## Creating Custom Providers

Implement the `PersistenceProvider` interface:

```typescript
import { PersistenceProvider, StateEntry } from '@jitar/persistence';

export class RedisPersistenceProvider implements PersistenceProvider {
    constructor(private redisClient: RedisClient) {}
    
    async start(): Promise<void> {
        await this.redisClient.connect();
    }
    
    async read<T>(key: string): Promise<StateEntry<T> | undefined> {
        const data = await this.redisClient.get(key);
        return data ? JSON.parse(data) : undefined;
    }
    
    async write<T>(key: string, state: T): Promise<StateEntry<T>> {
        const entry: StateEntry<T> = {
            state,
            version: randomUUID(),
            lastModified: new Date()
        };
        await this.redisClient.set(key, JSON.stringify(entry));
        return entry;
    }
    
    // ... implement other methods
}
```

## Error Handling

```typescript
import { StateNotFound, VersionMismatch, PersistenceError } from '@jitar/persistence';

try {
    await provider.write('key', data, { expectedVersion: 'old-version' });
} catch (error) {
    if (error instanceof VersionMismatch) {
        // Handle concurrent modification
    } else if (error instanceof StateNotFound) {
        // Handle missing state
    } else if (error instanceof PersistenceError) {
        // Handle general persistence errors
    }
}
```

## Examples

See the `examples/persistence-api` directory for a complete working example demonstrating:
- Basic CRUD operations
- Version conflict handling
- File persistence
- Key enumeration

## Architecture

The persistence system follows Orleans' design principles:

1. **Provider Pattern** - Swap implementations without code changes
2. **Optimistic Concurrency** - Version-based conflict detection
3. **Simple Key-Value** - Minimal API surface, maximum flexibility
4. **Extensible** - Easy to add new providers (Redis, MongoDB, SQL, etc.)

## Future Providers

Planned provider implementations:
- Redis
- MongoDB  
- PostgreSQL
- Azure Cosmos DB
- AWS DynamoDB

## License

MIT
