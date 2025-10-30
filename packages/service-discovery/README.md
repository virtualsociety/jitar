# @jitar/service-discovery

Service discovery library for the Jitar runtime, enabling automatic service registration, discovery, and health management.

## Features

- **Automatic Service Registration**: Services register themselves automatically
- **Dynamic Service Discovery**: Discover services without pre-configuration
- **Health Monitoring**: Continuous health checks with TTL management
- **Multiple Providers**: Pluggable backends (Local, Consul, etcd, DNS-SD)
- **Event-Driven**: React to service registration, deregistration, and health changes
- **Zero-Configuration**: Works out-of-the-box for development

## Installation

```bash
npm install @jitar/service-discovery
```

## Usage

### Basic Example (Local Provider)

```typescript
import { LocalProvider, ServiceInstance } from '@jitar/service-discovery';

// Create discovery instance
const discovery = new LocalProvider({
    cleanupInterval: 30000,
    defaultTtl: 60000,
    enableAutoCleanup: true
});

// Start discovery
await discovery.start();

// Register a service
const instance: ServiceInstance = {
    serviceId: 'worker-1',
    serviceName: 'jitar-worker',
    url: 'http://localhost:3001',
    host: 'localhost',
    port: 3001,
    health: { status: 'UP' },
    registrationTime: Date.now(),
    tags: ['worker', 'calculator']
};

await discovery.register(instance);

// Discover services
const workers = await discovery.discover('jitar-worker');
console.log('Found workers:', workers);

// Clean up
await discovery.deregister('worker-1');
await discovery.stop();
```

### With Health Checks

```typescript
import { LocalProvider, HealthChecker } from '@jitar/service-discovery';

const discovery = new LocalProvider();
await discovery.start();

// Create health checker
const healthChecker = new HealthChecker(discovery, {
    interval: 10000,      // Check every 10 seconds
    timeout: 5000,        // Request timeout
    enabled: true
});

// Register and monitor service
await discovery.register(instance);
healthChecker.startHealthChecks(instance);
```

### Event Listening

```typescript
import { DiscoveryListener } from '@jitar/service-discovery';

const listener: DiscoveryListener = {
    onServiceRegistered(instance) {
        console.log('Service registered:', instance.serviceName);
    },
    
    onServiceDeregistered(instance) {
        console.log('Service removed:', instance.serviceName);
    },
    
    onServiceHealthChanged(instance) {
        console.log('Health changed:', instance.health.status);
    }
};

discovery.addListener(listener);
```

## API Reference

### ServiceDiscovery Interface

```typescript
interface ServiceDiscovery {
    // Registration
    register(instance: ServiceInstance): Promise<void>;
    deregister(serviceId: string): Promise<void>;
    
    // Discovery
    discover(serviceName: string): Promise<ServiceInstance[]>;
    discoverOne(serviceName: string): Promise<ServiceInstance | undefined>;
    
    // Health
    updateHealth(serviceId: string, health: ServiceHealth): Promise<void>;
    getHealth(serviceId: string): Promise<ServiceHealth | undefined>;
    
    // Events
    addListener(listener: DiscoveryListener): void;
    removeListener(listener: DiscoveryListener): void;
    
    // Lifecycle
    start(): Promise<void>;
    stop(): Promise<void>;
}
```

### ServiceInstance Type

```typescript
type ServiceInstance = {
    serviceId: string;
    serviceName: string;
    url: string;
    version?: string;
    metadata?: Record<string, string | number>;
    tags?: string[];
    port: number;
    host: string;
    health: ServiceHealth;
    registrationTime: number;
    lastHeartbeat?: number;
};
```

### ServiceHealth Type

```typescript
type ServiceHealth = {
    status: 'UP' | 'DOWN' | 'UNKNOWN';
    details?: Record<string, unknown>;
    lastCheckTime?: number;
};
```

## Providers

### LocalProvider

In-memory registry for single-machine deployments.

**Best for:**
- Development
- Single-machine deployments
- Testing

**Options:**
```typescript
{
    cleanupInterval?: number;    // Cleanup frequency (ms)
    defaultTtl?: number;         // Service TTL (ms)
    enableAutoCleanup?: boolean; // Auto-remove stale services
}
```

### ConsulProvider (Future)

Distributed registry using HashiCorp Consul.

**Best for:**
- Multi-datacenter deployments
- Production environments
- Service mesh integration

### etcdProvider (Future)

Distributed key-value store for Kubernetes environments.

**Best for:**
- Kubernetes deployments
- Cloud-native applications
- High availability

### DnsSdProvider (Future)

DNS-based service discovery.

**Best for:**
- Standard DNS infrastructure
- mDNS for local networks
- Container orchestration

## Integration with Jitar

Service discovery is integrated into Jitar's configuration system:

### Gateway Configuration

```json
{
    "url": "http://127.0.0.1:3000",
    "gateway": {
        "serviceDiscovery": {
            "enabled": true,
            "provider": "local"
        }
    }
}
```

### Worker Configuration

```json
{
    "url": "http://127.0.0.1:3001",
    "worker": {
        "segments": ["calculator"],
        "serviceDiscovery": {
            "enabled": true,
            "provider": "local"
        }
    }
}
```

## Examples

See the `examples/service-discovery-local/` directory for a complete working example.

## Architecture

```
┌─────────────────────────────────────────┐
│     Service Discovery Layer             │
│                                          │
│  ┌──────────────────────────────────┐   │
│  │   ServiceDiscovery Interface     │   │
│  └──────────────┬───────────────────┘   │
│                 │                        │
│     ┌───────────┴──────────┐            │
│     │                      │            │
│  ┌──▼─────┐    ┌──────▼──────┐         │
│  │ Local  │    │   Consul    │ (future)│
│  │Provider│    │   Provider  │         │
│  └────────┘    └─────────────┘         │
│                                          │
│  ┌──────────────────────────────────┐   │
│  │      HealthChecker               │   │
│  └──────────────────────────────────┘   │
│                                          │
│  ┌──────────────────────────────────┐   │
│  │    DiscoveryListener Events      │   │
│  └──────────────────────────────────┘   │
└─────────────────────────────────────────┘
```

## Development

### Build

```bash
npm run build
```

### Test

```bash
npm test
```

### Lint

```bash
npm run lint
```

## Contributing

Contributions are welcome! See [CONTRIBUTING.md](../../CONTRIBUTING.md) for guidelines.

## License

MIT - See [LICENSE](../../LICENSE) for details.

## Resources

- [Migration Guide](../../migrations/migrate-to-service-discovery.md)
- [Service Discovery Plan](../../SERVICE_DISCOVERY_PLAN.md)
- [Examples](../../examples/service-discovery-local/)
- [API Documentation](../../documentation/docs/)
