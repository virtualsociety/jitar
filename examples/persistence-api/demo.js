import { LocalPersistenceProvider } from '@jitar/persistence';

console.log('=== Jitar Persistence Demo ===\n');

// 1. Create provider with file backup
console.log('1. Creating persistence provider...');
const provider = new LocalPersistenceProvider({
    filePath: './data/state.json',
    autoSaveInterval: 0, // Disable auto-save for demo
    prettyPrint: true
});

await provider.start();
console.log('   ✓ Provider started\n');

// 2. Write some state
console.log('2. Writing user state...');

const userState = {
    name: 'Alice',
    email: 'alice@example.com',
    loginCount: 1
};

const entry1 = await provider.write('user:alice', userState);
console.log(`   ✓ Written with version: ${entry1.version}\n`);

// 3. Read the state
console.log('3. Reading user state...');
const readEntry = await provider.read('user:alice');
if (readEntry) {
    console.log(`   ✓ Read state:`, readEntry.state);
    console.log(`   ✓ Version: ${readEntry.version}`);
    console.log(`   ✓ Last modified: ${readEntry.lastModified}\n`);
}

// 4. Update with optimistic concurrency
console.log('4. Updating state with version check...');
try {
    const updatedState = {
        ...readEntry.state,
        loginCount: readEntry.state.loginCount + 1
    };
    
    const entry2 = await provider.write('user:alice', updatedState, {
        expectedVersion: readEntry.version
    });
    console.log(`   ✓ Updated successfully`);
    console.log(`   ✓ New version: ${entry2.version}`);
    console.log(`   ✓ Login count: ${entry2.state.loginCount}\n`);
} catch (error) {
    console.error('   ✗ Update failed:', error.message);
}

// 5. Demonstrate version conflict
console.log('5. Attempting update with wrong version (should fail)...');
try {
    await provider.write('user:alice', { ...userState, loginCount: 99 }, {
        expectedVersion: 'wrong-version'
    });
    console.log('   ✗ Should have thrown an error!\n');
} catch (error) {
    console.log(`   ✓ Correctly rejected: ${error.message}\n`);
}

// 6. Write more entries
console.log('6. Writing multiple entries...');
await provider.write('user:bob', { name: 'Bob', email: 'bob@example.com', loginCount: 5 });
await provider.write('user:carol', { name: 'Carol', email: 'carol@example.com', loginCount: 3 });
await provider.write('session:abc123', { userId: 'alice', expiresAt: new Date(Date.now() + 3600000) });
console.log(`   ✓ Written 3 more entries`);
console.log(`   ✓ Total entries: ${provider.size()}\n`);

// 7. List all keys
console.log('7. Listing all keys...');
const keys = provider.keys();
console.log(`   ✓ Found ${keys.length} keys:`, keys.join(', '), '\n');

// 8. Check existence
console.log('8. Checking key existence...');
const exists = await provider.exists('user:alice');
const notExists = await provider.exists('user:nobody');
console.log(`   ✓ 'user:alice' exists: ${exists}`);
console.log(`   ✓ 'user:nobody' exists: ${notExists}\n`);

// 9. Delete entry
console.log('9. Deleting entry...');
await provider.delete('session:abc123');
console.log(`   ✓ Deleted 'session:abc123'`);
console.log(`   ✓ Remaining entries: ${provider.size()}\n`);

// 10. Stop (saves to file)
console.log('10. Stopping provider (saves to file)...');
await provider.stop();
console.log('   ✓ Provider stopped and state saved to ./data/state.json\n');

// 11. Restart and verify persistence
console.log('11. Restarting provider to verify file persistence...');
const provider2 = new LocalPersistenceProvider({
    filePath: './data/state.json',
    prettyPrint: true
});
await provider2.start();
console.log(`   ✓ Loaded ${provider2.size()} entries from file`);

const restoredUser = await provider2.read('user:alice');
console.log(`   ✓ Restored user:`, restoredUser?.state);
console.log(`   ✓ Login count preserved: ${restoredUser?.state.loginCount}\n`);

await provider2.stop();

console.log('=== Demo Complete ===');
console.log('Check ./data/state.json to see the persisted state!');
