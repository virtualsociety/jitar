# Service Discovery - Next Steps

## Build and Integration Tasks

### 1. Build the Service Discovery Package

```bash
cd packages/service-discovery
npm install
npm run build
```

**Expected Output:**
- `dist/` directory with compiled TypeScript
- Type definitions (.d.ts files)

### 2. Update Dependencies

Add `@jitar/service-discovery` dependency to packages that need it:

#### packages/services/package.json
```json
{
  "dependencies": {
    "@jitar/service-discovery": "*"
  }
}
```

### 3. Integrate with LocalWorker

**File**: `packages/services/src/worker/LocalWorker.ts`

Add to Configuration type:
```typescript
type Configuration = {
    // ... existing fields ...
    serviceDiscovery?: {
        config: ServiceDiscoveryConfiguration;
        discovery: ServiceDiscovery;
    };
};
```

Add to constructor:
```typescript
readonly #discoveryClient?: WorkerDiscoveryClient;

constructor(configuration: Configuration) {
    // ... existing code ...
    
    if (configuration.serviceDiscovery) {
        this.#discoveryClient = new WorkerDiscoveryClient({
            discovery: configuration.serviceDiscovery.discovery,
            url: this.#url,
            segments: [], // Will be populated from execution manager
            procedures: [],
            serviceName: configuration.serviceDiscovery.config.serviceName,
            heartbeatInterval: configuration.serviceDiscovery.config.registrationInterval,
            healthCheckInterval: configuration.serviceDiscovery.config.healthCheckInterval
        });
    }
}
```

Modify start() method:
```typescript
async start(): Promise<void> {
    return this.#stateManager.start(async () => {
        await Promise.all([
            this.#executionManager.start(),
            this.#healthManager.start()
        ]);

        // Service discovery path
        if (this.#discoveryClient !== undefined) {
            await this.#discoveryClient.register();
            // Discover gateway if needed
            const gateway = await this.#discoveryClient.discoverGateway();
            // Configure gateway connection based on discovered instance
        }
        // Legacy path
        else if (this.#gateway !== undefined) {
            await this.#gateway.start();
            if (this.#registerAtGateway) {
                this.#id = await this.#gateway.addWorker(this);
                this.#reportTask.start();
            }
        }

        await this.updateState();
    });
}
```

Modify stop() method:
```typescript
async stop(): Promise<void> {
    return this.#stateManager.stop(async () => {
        if (this.#discoveryClient !== undefined) {
            await this.#discoveryClient.deregister();
        }
        else if (this.#gateway !== undefined) {
            // ... existing gateway cleanup ...
        }
        
        // ... existing cleanup ...
    });
}
```

### 4. Integrate with Gateway

**File**: `packages/services/src/gateway/LocalGateway.ts` or similar

Add to Configuration type:
```typescript
type Configuration = {
    // ... existing fields ...
    serviceDiscovery?: {
        config: ServiceDiscoveryConfiguration;
        discovery: ServiceDiscovery;
    };
};
```

Add to class:
```typescript
readonly #discoveryClient?: GatewayDiscoveryClient;
readonly #discoveredWorkers = new Map<string, RemoteWorker>();

constructor(configuration: Configuration) {
    // ... existing code ...
    
    if (configuration.serviceDiscovery) {
        this.#discoveryClient = new GatewayDiscoveryClient({
            discovery: configuration.serviceDiscovery.discovery,
            url: this.#url,
            serviceName: configuration.serviceDiscovery.config.serviceName,
            heartbeatInterval: configuration.serviceDiscovery.config.registrationInterval,
            healthCheckInterval: configuration.serviceDiscovery.config.healthCheckInterval
        });
        
        // Set up worker callbacks
        this.#discoveryClient.setWorkerCallbacks(
            (worker) => this.#onWorkerDiscovered(worker),
            (worker) => this.#onWorkerRemoved(worker)
        );
    }
}

async #onWorkerDiscovered(worker: ServiceInstance): Promise<void> {
    // Create RemoteWorker from discovered instance
    // Add to worker manager
}

async #onWorkerRemoved(worker: ServiceInstance): Promise<void> {
    // Remove worker from manager
}
```

### 5. Create Service Discovery Factory

**File**: `packages/services/src/discovery/ServiceDiscoveryFactory.ts`

```typescript
import { ServiceDiscovery, LocalProvider } from '@jitar/service-discovery';
import type ServiceDiscoveryConfiguration from '@jitar/configuration';

export class ServiceDiscoveryFactory {
    static create(config: ServiceDiscoveryConfiguration): ServiceDiscovery {
        if (!config.enabled) {
            throw new Error('Service discovery is not enabled');
        }
        
        switch (config.provider) {
            case 'local':
                return new LocalProvider({
                    cleanupInterval: config.localCleanupInterval,
                    defaultTtl: config.ttl,
                    enableAutoCleanup: true
                });
            
            case 'consul':
                throw new Error('Consul provider not yet implemented');
            
            case 'etcd':
                throw new Error('etcd provider not yet implemented');
            
            case 'dns-sd':
                throw new Error('DNS-SD provider not yet implemented');
            
            default:
                throw new Error(`Unknown provider: ${config.provider}`);
        }
    }
}
```

### 6. Update Server Builders

Modify the server configuration builders to:
1. Parse serviceDiscovery configuration
2. Create ServiceDiscovery instance using factory
3. Pass to worker/gateway constructors

Example in standalone server builder:
```typescript
if (config.worker?.serviceDiscovery?.enabled) {
    const discovery = ServiceDiscoveryFactory.create(config.worker.serviceDiscovery);
    await discovery.start();
    
    workerConfig.serviceDiscovery = {
        config: config.worker.serviceDiscovery,
        discovery
    };
}
```

### 7. Testing Checklist

- [ ] Build service-discovery package successfully
- [ ] Build services package with discovery integration
- [ ] Build configuration package with new types
- [ ] Run example: `cd examples/service-discovery-local && npm run build`
- [ ] Start gateway: `npm run gateway`
- [ ] Start worker1: `npm run worker1`
- [ ] Start worker2: `npm run worker2`
- [ ] Test requests via requests.http
- [ ] Verify workers are discovered by gateway
- [ ] Stop a worker and verify it's removed
- [ ] Restart worker and verify re-registration

### 8. Common Issues and Solutions

**Issue**: Module not found @jitar/service-discovery
**Solution**: Run `npm install` in root to link workspaces

**Issue**: Type errors in LocalWorker
**Solution**: Ensure ServiceDiscovery types are exported correctly

**Issue**: Workers not discovered
**Solution**: Verify both gateway and workers use same provider ('local')

**Issue**: Health checks failing
**Solution**: Ensure /health endpoint exists or configure custom endpoint

### 9. Development Workflow

1. **Make changes** to service-discovery package
2. **Rebuild**: `npm run build` in service-discovery directory
3. **Rebuild dependents**: `npm run build` in services directory
4. **Test**: Run example application
5. **Iterate**: Repeat as needed

### 10. Production Readiness Checklist

Before using in production:
- [ ] Add comprehensive unit tests
- [ ] Add integration tests
- [ ] Performance benchmarking
- [ ] Implement Consul or etcd provider
- [ ] Add monitoring and metrics
- [ ] Document operational procedures
- [ ] Test failure scenarios
- [ ] Security review
- [ ] Load testing

## Quick Start (After Integration)

```bash
# From root directory
npm install
npm run build:all

# In terminal 1
cd examples/service-discovery-local
npm run build
npm run gateway

# In terminal 2
npm run worker1

# In terminal 3
npm run worker2

# Test
curl -X POST http://127.0.0.1:3000/api/calculator/add \
  -H "Content-Type: application/json" \
  -d '{"a": 5, "b": 3}'
```

## Support

If you encounter issues:
1. Check build logs for errors
2. Verify all dependencies are installed
3. Ensure TypeScript compilation succeeds
4. Review integration checklist above
5. Consult SERVICE_DISCOVERY_PLAN.md for architecture details
6. Reference migrate-to-service-discovery.md for configuration help

## Summary

The core service discovery implementation is complete. The remaining work is:
1. Integration into existing Jitar components (LocalWorker, Gateway)
2. Building and testing
3. Refinement based on real-world usage

The foundation is solid and ready for integration!
