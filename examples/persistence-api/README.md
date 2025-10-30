# Jitar Persistence API Example

This example demonstrates the core functionality of the Jitar persistence system.

## Features Demonstrated

- Creating a LocalPersistenceProvider with file backup
- Writing and reading state with automatic versioning
- Optimistic concurrency control with version checking
- Detecting and handling version conflicts
- Key-value operations (exists, list keys, delete)
- File persistence across restarts

## Running the Example

```bash
npm install
node demo.js
```

The demo will:
1. Create an in-memory persistence provider
2. Perform various CRUD operations
3. Demonstrate version conflict detection
4. Save state to `./data/state.json`
5. Restart and verify state was persisted

## Output

You'll see a step-by-step walkthrough of:
- State creation and updates
- Version management
- Optimistic concurrency control
- File persistence

After running, check `./data/state.json` to see the persisted state in JSON format.
