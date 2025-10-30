import { LocalProvider } from '@jitar/service-discovery';

console.log('=== Jitar Service Discovery Demo ===\n');

// Create discovery provider
const discovery = new LocalProvider({
    cleanupInterval: 30000,
    defaultTtl: 60000,
    enableAutoCleanup: true
});

console.log('1. Starting service discovery...');
await discovery.start();
console.log('   ✓ Service discovery started\n');

// Register gateway
console.log('2. Registering gateway service...');
const gatewayInstance = {
    serviceId: 'gateway-1',
    serviceName: 'jitar-gateway',
    url: 'http://localhost:3000',
    host: 'localhost',
    port: 3000,
    health: { status: 'UP' },
    registrationTime: Date.now(),
    tags: ['jitar', 'gateway']
};

await discovery.register(gatewayInstance);
console.log('   ✓ Gateway registered:', gatewayInstance.url, '\n');

// Register workers
console.log('3. Registering worker services...');
const worker1Instance = {
    serviceId: 'worker-1',
    serviceName: 'jitar-worker',
    url: 'http://localhost:3001',
    host: 'localhost',
    port: 3001,
    health: { status: 'UP' },
    registrationTime: Date.now(),
    tags: ['jitar', 'worker', 'calculator'],
    metadata: { segments: 'calculator', procedures: 'add,multiply' }
};

await discovery.register(worker1Instance);
console.log('   ✓ Worker 1 registered:', worker1Instance.url);

const worker2Instance = {
    serviceId: 'worker-2',
    serviceName: 'jitar-worker',
    url: 'http://localhost:3002',
    host: 'localhost',
    port: 3002,
    health: { status: 'UP' },
    registrationTime: Date.now(),
    tags: ['jitar', 'worker', 'converter'],
    metadata: { segments: 'converter', procedures: 'celsiusToFahrenheit,kilometersToMiles' }
};

await discovery.register(worker2Instance);
console.log('   ✓ Worker 2 registered:', worker2Instance.url, '\n');

// Discover services
console.log('4. Discovering services...');
const gateways = await discovery.discover('jitar-gateway');
console.log(`   ✓ Found ${gateways.length} gateway(s):`,
    gateways.map(g => g.url).join(', '));

const workers = await discovery.discover('jitar-worker');
console.log(`   ✓ Found ${workers.length} worker(s):`,
    workers.map(w => w.url).join(', '), '\n');

// Discover one worker
console.log('5. Discovering single worker...');
const oneWorker = await discovery.discoverOne('jitar-worker');
console.log('   ✓ Discovered worker:', oneWorker?.url, '\n');

// Update health
console.log('6. Updating health status...');
await discovery.updateHealth('worker-1', {
    status: 'UP',
    lastCheckTime: Date.now(),
    details: { message: 'Healthy and processing requests' }
});
console.log('   ✓ Worker 1 health updated\n');

// Get health
console.log('7. Checking health status...');
const health = await discovery.getHealth('worker-1');
console.log('   ✓ Worker 1 health:', health.status);
console.log('   ✓ Details:', health.details, '\n');

// List all instances
console.log('8. All registered instances:');
const allInstances = discovery.getAllInstances();
allInstances.forEach(instance => {
    console.log(`   - ${instance.serviceName}: ${instance.url} [${instance.health.status}]`);
});
console.log(`   Total: ${discovery.getInstanceCount()} instances\n`);

// Cleanup
console.log('9. Cleaning up...');
await discovery.deregister('worker-2');
console.log('   ✓ Worker 2 deregistered');

await discovery.stop();
console.log('   ✓ Service discovery stopped\n');

console.log('=== Demo Complete ===');
