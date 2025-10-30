# Service Discovery Implementation Plan for Jitar

## Overview

This document outlines a comprehensive plan to add service discovery capabilities to Jitar, enabling dynamic node registration, discovery, and management without requiring pre-configured URLs.

## Current State

- Workers must be manually configured with gateway URLs: `"gateway": "http://127.0.0.1:3000"`
- Gateways are hardcoded and not discoverable
- No automatic service registration or deregistration
- No central service registry
- Static configuration requires manual deployment coordination

## Goals

1. **Automatic Service Registration**: Services (gateways, workers) automatically register themselves
2. **Dynamic Service Discovery**: Services discover peers without pre-configuration
3. **Health-Based Availability**: Dead nodes are automatically removed from discovery
4. **Multiple Discovery Backends**: Support pluggable discovery mechanisms (local, Consul, etcd, DNS-SD)
5. **Zero-Configuration for Development**: Default local discovery for easy development
6. **Enterprise-Ready for Production**: Support distributed registries for production

## Phase 1: Core Service Discovery Architecture (Months 1-2)

### 1.1 Create Service Discovery Package

**Package**: `@jitar/service-discovery`

```
packages/service-discovery/
├── src/
│   ├── index.ts
│   ├── ServiceDiscovery.ts          # Main interface
│   ├── ServiceInstance.ts           # Service metadata
│   ├── DiscoveryListener.ts         # Event listener interface
│   ├── providers/
│   │   ├── ServiceDiscoveryProvider.ts    # Base interface
│   │   ├── LocalProvider.ts               # In-memory registry (dev)
│   │   └── ConsulProvider.ts              # Consul integration (future)
│   ├── client/
│   │   ├── ServiceClient.ts         # Client for discovery
│   │   └── HealthChecker.ts         # Health check manager
│   └── errors/
│       ├── ServiceNotFound.ts
│       ├── RegistrationFailed.ts
│       └── DiscoveryUnavailable.ts
├── package.json
└── tsconfig.json
```

### 1.2 Define Core Interfaces

**File**: `packages/service-discovery/src/ServiceInstance.ts`

```typescript
interface ServiceInstance {
    serviceId: string;        // Unique instance ID (generated)
    serviceName: string;      // Service name (e.g., 'jitar-gateway', 'jitar-worker')
    url: string;              // Service URL (http://host:port)
    version?: string;         // Service version
    metadata?: Record<string, string | number>;  // Custom metadata
    tags?: string[];          // Service tags
    port: number;             // Port number
    host: string;             // Hostname or IP
    health: ServiceHealth;
    registrationTime: number; // Timestamp
    lastHeartbeat?: number;   // Last health check time
}

interface ServiceHealth {
    status: 'UP' | 'DOWN' | 'UNKNOWN';
    details?: Record<string, unknown>;
    lastCheckTime?: number;
}
```

**File**: `packages/service-discovery/src/ServiceDiscovery.ts`

```typescript
interface ServiceDiscovery {
    // Service Registration
    register(instance: ServiceInstance): Promise<void>;
    deregister(serviceId: string): Promise<void>;
    
    // Service Discovery
    discover(serviceName: string): Promise<ServiceInstance[]>;
    discoverOne(serviceName: string): Promise<ServiceInstance | null>;
    
    // Health & Monitoring
    updateHealth(serviceId: string, health: ServiceHealth): Promise<void>;
    getHealth(serviceId: string): Promise<ServiceHealth>;
    
    // Event Listening
    addListener(listener: DiscoveryListener): void;
    removeListener(listener: DiscoveryListener): void;
    
    // Lifecycle
    start(): Promise<void>;
    stop(): Promise<void>;
}

interface DiscoveryListener {
    onServiceRegistered(instance: ServiceInstance): void;
    onServiceDeregistered(instance: ServiceInstance): void;
    onServiceHealthChanged(instance: ServiceInstance): void;
}
```

### 1.3 Implement Local Discovery Provider (Development)

**File**: `packages/service-discovery/src/providers/LocalProvider.ts`

- In-memory service registry
- No external dependencies
- Perfect for development and testing
- Auto-cleanup of stale instances
- Suitable for single-machine deployments

**Features**:
- Thread-safe registry using Map
- Periodic health check validation
- TTL (Time-To-Live) for registrations
- Event emission for listeners

## Phase 2: Integration with Jitar Configuration (Months 2-3)

### 2.1 Extend Configuration System

**File**: `packages/configuration/src/server/definitions/ServiceDiscoveryConfiguration.ts`

```typescript
type ServiceDiscoveryConfiguration = {
    enabled: boolean;
    provider: 'local' | 'consul' | 'etcd' | 'dns-sd';
    
    // Common settings
    serviceName?: string;        // Default: 'jitar-gateway' or 'jitar-worker'
    registrationInterval?: number;  // Heartbeat interval (ms)
    healthCheckInterval?: number;   // Health check interval (ms)
    ttl?: number;                   // Instance TTL (ms)
    
    // Local provider settings
    localCleanupInterval?: number;
    
    // Consul-specific settings (future)
    consulHost?: string;
    consulPort?: number;
    consulDatacenter?: string;
    
    // etcd-specific settings (future)
    etcdEndpoints?: string[];
    etcdNamespace?: string;
};
```

### 2.2 Update Server Configurations

**Files to Modify**:
- `packages/configuration/src/server/definitions/GatewayConfiguration.ts`
- `packages/configuration/src/server/definitions/WorkerConfiguration.ts`

```typescript
type GatewayConfiguration = {
    monitorInterval?: number;
    trustKey?: string;
    serviceDiscovery?: ServiceDiscoveryConfiguration;  // NEW
};

type WorkerConfiguration = {
    gateway?: string;                          // DEPRECATED: use discovery
    segments: string[];
    trustKey?: string;
    reportInterval?: number;
    serviceDiscovery?: ServiceDiscoveryConfiguration;  // NEW
};
```

### 2.3 Create Configuration Builder for Discovery

**File**: `packages/configuration/src/server/ServiceDiscoveryConfigurationBuilder.ts`

- Validates discovery configuration
- Creates appropriate provider instances
- Handles provider-specific validation
- Provides defaults for omitted settings

## Phase 3: Worker Registration & Discovery (Months 3-4)

### 3.1 Modify Worker Service Registration

**File**: `packages/services/src/worker/LocalWorker.ts`

Changes to `start()` method:

```typescript
async start(): Promise<void> {
    return this.#stateManager.start(async () => {
        // ... existing code ...
        
        if (this.#discoveryEnabled) {
            // Register with service discovery
            await this.#registerWithDiscovery();
            
            // Start heartbeat task
            this.#heartbeatTask.start();
        } else if (this.#gateway !== undefined) {
            // Fall back to manual gateway registration
            await this.#gateway.start();
            if (this.#registerAtGateway) {
                this.#id = await this.#gateway.addWorker(this);
                this.#reportTask.start();
            }
        }
        
        await this.updateState();
    });
}

async #registerWithDiscovery(): Promise<void> {
    const instance: ServiceInstance = {
        serviceId: generateId(),
        serviceName: 'jitar-worker',
        url: this.#url,
        version: this.#version,
        metadata: {
            segments: this.#segments.join(','),
            procedures: this.getProcedureNames().join(',')
        },
        tags: ['jitar', 'worker', ...this.#segments],
        health: { status: 'UP' }
    };
    
    await this.#discovery.register(instance);
    this.#registeredInstance = instance;
}
```

### 3.2 Create Worker Discovery Client

**File**: `packages/services/src/worker/WorkerDiscoveryClient.ts`

```typescript
class WorkerDiscoveryClient {
    async discoverGateway(serviceName?: string): Promise<ServiceInstance | null>
    async discoverGateways(serviceName?: string): Promise<ServiceInstance[]>
    async discoverWorkers(serviceName?: string): Promise<ServiceInstance[]>
    async findWorkerForProcedure(procedureName: string): Promise<ServiceInstance | null>
}
```

## Phase 4: Gateway Worker Discovery (Months 4-5)

### 4.1 Modify Gateway to Discover Workers

**File**: `packages/services/src/gateway/Gateway.ts` or new `DiscoveryAwareGateway.ts`

```typescript
class DiscoveryAwareGateway extends LocalGateway {
    readonly #discovery: ServiceDiscovery;
    readonly #discoveryListener: DiscoveryListener;
    readonly #discoveredWorkers = new Map<string, RemoteWorker>();
    
    async start(): Promise<void> {
        // Discover existing workers
        await this.#discoverWorkers();
        
        // Listen for new worker registrations
        this.#discovery.addListener(this.#discoveryListener);
        
        await super.start();
    }
    
    async #discoverWorkers(): Promise<void>
    async onServiceRegistered(instance: ServiceInstance): void
    async onServiceDeregistered(instance: ServiceInstance): void
}
```

### 4.2 Update WorkerManager for Discovery Events

**File**: `packages/services/src/gateway/WorkerManager.ts`

- Listen to discovery events
- Automatically add discovered workers
- Remove workers when deregistered
- Update worker state on health changes

## Phase 5: Configuration Backward Compatibility (Months 5-6)

### 5.1 Maintain Legacy Configuration Support

**Strategy** (Priority order - highest priority wins):
1. **If `gateway` URL is explicitly provided** → use manual gateway (EXISTING BEHAVIOR - No breaking change)
2. **If service discovery is explicitly enabled** → use discovery (NEW BEHAVIOR - Opt-in)
3. **If neither is configured** → use auto-local discovery (NEW BEHAVIOR - Opt-in default)

**Priority ensures existing configs work unchanged:**
```
Current config: { "gateway": "http://..." } 
Result: ✅ Works exactly as before (manual gateway)

New config: { "serviceDiscovery": { "enabled": true } }
Result: ✅ Uses discovery (explicit opt-in)

No config:
Old behavior (pre-discovery): Uses local gateway only
New behavior (post-discovery): Attempts local discovery, falls back to local gateway
```

**File**: `packages/services/src/worker/LocalWorker.ts`

```typescript
private determineConnectionMode(): ConnectionMode {
    // Priority 1: Explicit gateway URL takes precedence (backward compatibility)
    if (this.#gateway !== undefined && this.#gatewayUrl) {
        console.info('Using explicit gateway URL (backward compatible mode)');
        return ConnectionMode.MANUAL_GATEWAY;
    }
    
    // Priority 2: Explicit service discovery enable
    if (this.#discoveryConfig?.enabled === true) {
        console.info('Using service discovery (explicitly enabled)');
        return ConnectionMode.SERVICE_DISCOVERY;
    }
    
    // Priority 3: Opt-in auto-local discovery (disabled by default for safety)
    if (this.#discoveryConfig?.autoLocalDiscovery === true) {
        console.info('Using auto-local discovery (explicitly enabled)');
        return ConnectionMode.AUTO_LOCAL_DISCOVERY;
    }
    
    // Priority 4: Legacy behavior (no discovery)
    console.info('No discovery configured, using standalone mode');
    return ConnectionMode.STANDALONE;
}
```

**Explicit Configuration Examples**:

```json
// Existing config - STILL WORKS (100% backward compatible)
{
    "url": "http://127.0.0.1:3002",
    "worker": {
        "gateway": "http://127.0.0.1:3000",
        "segments": ["calculator"]
    }
}

// New explicit discovery config
{
    "url": "http://127.0.0.1:3002",
    "worker": {
        "segments": ["calculator"],
        "serviceDiscovery": {
            "enabled": true,
            "provider": "local"
        }
    }
}

// Mixed (discovery takes precedence over nothing, but gateway takes precedence over discovery)
{
    "url": "http://127.0.0.1:3002",
    "worker": {
        "gateway": "http://127.0.0.1:3000",  // This takes priority!
        "segments": ["calculator"],
        "serviceDiscovery": {
            "enabled": true   // This is ignored when gateway is present
        }
    }
}
```

### 5.2 Safe Default Strategy

**NO BREAKING CHANGES approach**:
1. Service discovery is **disabled by default**
2. Existing configs with `gateway` URL continue to work unchanged
3. Users explicitly opt-in to service discovery
4. Warnings logged if conflicting settings detected
5. Test suite verifies 100% backward compatibility

### 5.3 Migration Guide

Create: `migrations/migrate-to-service-discovery.md`

Document:
- Current state: manual gateway configuration working
- Recommended transition: enable local discovery
- Full transition: remove gateway URL, use discovery
- Rollback: revert to gateway URL if issues occur
- Troubleshooting discovery issues
- Performance comparison: gateway vs discovery

## Phase 6: Health Check & TTL Management (Months 6-7)

### 6.1 Enhanced Health Checking

**File**: `packages/service-discovery/src/client/HealthChecker.ts`

```typescript
class HealthChecker {
    async startHealthChecks(
        instance: ServiceInstance, 
        interval: number
    ): Promise<void>
    
    async performHealthCheck(instance: ServiceInstance): Promise<ServiceHealth>
    
    // Handle health status changes
    private onHealthStatusChanged(
        instance: ServiceInstance,
        oldHealth: ServiceHealth,
        newHealth: ServiceHealth
    ): void
}
```

### 6.2 Automatic TTL Refresh

- Workers/Gateways send heartbeats to discovery system
- Discovery marks unhealthy instances automatically
- Gateways stop routing to unhealthy workers
- Workers deregister on shutdown

## Phase 7: Production-Ready Providers (Months 7-9)

### 7.1 Consul Integration

**File**: `packages/service-discovery/src/providers/ConsulProvider.ts`

**Features**:
- HTTP-based service registration
- Distributed health checking
- Multi-datacenter support
- Watches for service changes
- Configuration via environment variables

### 7.2 etcd Integration

**File**: `packages/service-discovery/src/providers/EtcdProvider.ts`

**Features**:
- Key-value based registry
- Watch API for change notifications
- Lease-based TTL (automatic cleanup)
- Kubernetes-compatible

### 7.3 DNS Service Discovery

**File**: `packages/service-discovery/src/providers/DnsSdProvider.ts`

**Features**:
- DNS-SD (mDNS) for local networks
- Standard DNS for distributed environments
- No external dependencies for mDNS
- Container-friendly

## Phase 8: Testing & Examples (Months 9-10)

### 8.1 Create New Examples

```
examples/
├── service-discovery-local/         # Single machine with discovery
│   ├── jitar.json
│   ├── package.json
│   ├── services/
│   │   ├── gateway.json (discovery enabled)
│   │   ├── worker1.json (discovery enabled)
│   │   └── worker2.json (discovery enabled)
│   └── src/
│
├── service-discovery-consul/        # Distributed with Consul
│   ├── docker-compose.yml
│   ├── services/
│   └── src/
│
└── service-discovery-kubernetes/    # K8s with DNS-SD
    ├── deployment.yaml
    └── src/
```

### 8.2 Unit Tests

**Coverage**:
- Service registration/deregistration
- Service discovery (single, multiple)
- Health check state transitions
- Event listener notifications
- TTL expiration
- Provider-specific functionality

### 8.3 Integration Tests

**Coverage**:
- Worker auto-discovery by gateway
- Multiple workers load balancing
- Health-based worker removal
- Dynamic worker addition
- Provider switching without downtime

## Phase 9: Documentation (Months 10-11)

### 9.1 API Documentation

- Service discovery interfaces
- Configuration options
- Provider capabilities and setup
- Event lifecycle

### 9.2 User Guide

- Quick start with local discovery
- Setting up Consul
- Kubernetes deployment
- Troubleshooting guide
- Performance tuning

### 9.3 Architecture Documentation

- Service discovery architecture diagram
- Event flow diagrams
- Provider comparison matrix
- Failure scenario handling

## Phase 10: Performance & Observability (Month 11-12)

### 10.1 Performance Optimizations

**Areas**:
- Registry lookup optimization
- Health check batching
- Discovery cache strategies
- Network bandwidth reduction

### 10.2 Monitoring & Metrics

**Metrics to track**:
- Service registration/deregistration events
- Discovery lookup latency
- Health check pass/fail rates
- Provider-specific metrics

**File**: `packages/logging/src/` - enhance logging for discovery events

## Rollout Plan

### Development Release (Alpha)
- Local provider only
- Backward compatible configuration
- Example with local discovery

### Beta Release
- Consul provider
- Enhanced documentation
- Community feedback period

### v1.0 Release
- All three providers (Local, Consul, etcd)
- Comprehensive tests
- Production-ready documentation
- Performance benchmarks

### Post v1.0
- DNS-SD provider
- Kubernetes operator
- Service mesh integration (Istio, Linkerd)

## Breaking Changes & Deprecations

### NO BREAKING CHANGES in v1.0
- ✅ Manual `gateway` URL configuration remains fully supported
- ✅ All existing configurations continue to work unchanged
- ✅ Service discovery is opt-in only
- ✅ Default behavior is unchanged (if no discovery config, acts like pre-discovery version)

### Deprecation Timeline (FUTURE)
- **v1.x** (Current & next releases): Manual gateway fully supported, service discovery added as opt-in feature
- **v2.0** (Future - 2+ years away): Consider deprecating manual gateway (with 6+ month warning)
- **v3.0** (Future - 3+ years away): Consider removing manual gateway completely (if ever)

**Rationale**: 
- Users who invested in manual gateway configs should never face breaking changes
- Gradual migration path gives 2-3 years notice before any removal
- Some use cases may always prefer manual gateways (edge cases, specific topologies)

## Risks & Mitigation

| Risk | Mitigation |
|------|-----------|
| Backward compatibility breakage | Keep legacy config support for 2+ releases |
| Performance regression | Benchmark before/after; lazy-load discovery |
| Complex debugging | Detailed logging; discovery status endpoint |
| Provider vendor lock-in | Abstraction layer; multi-provider examples |
| Network partition handling | Health checks detect partitions; graceful degradation |

## Success Criteria

1. ✅ Workers register automatically without manual gateway URL
2. ✅ Gateways discover workers without pre-configuration
3. ✅ Unhealthy services removed automatically
4. ✅ Zero-configuration local discovery for development
5. ✅ Multiple providers (Local, Consul, etcd) supported
6. ✅ **ZERO breaking changes** - All existing configurations work unchanged
7. ✅ Service discovery is opt-in only (disabled by default)
8. ✅ < 50ms discovery lookup latency
9. ✅ 99.9% uptime in production environments
10. ✅ Comprehensive test coverage (>90%) including backward compatibility tests
11. ✅ Clear migration path documented with no forced upgrades

## Dependencies to Add

```json
{
  "dependencies": {
    "node-consul": "^1.1.0",        // For Consul provider
    "etcd3": "^1.1.0",              // For etcd provider
    "mdns": "^2.3.0"                // For DNS-SD provider
  },
  "devDependencies": {
    "consul": "^1.1.0",             // For testing
    "etcd": "^6.3.0"                // For testing
  }
}
```

## Timeline Summary

| Phase | Duration | Focus |
|-------|----------|-------|
| 1-2 | 2 months | Core architecture & local provider |
| 2-3 | 1 month | Configuration integration |
| 3-4 | 1 month | Worker registration |
| 4-5 | 1 month | Gateway discovery |
| 5-6 | 1 month | Backward compatibility |
| 6-7 | 1 month | Health management |
| 7-9 | 3 months | Production providers |
| 8-10 | 2 months | Testing & examples (parallel) |
| 9-11 | 2 months | Documentation (parallel) |
| 10-12 | 1 month | Performance & observability |
| **Total** | **12 months** | **Production ready** |

## Next Steps

1. Review and approve this plan
2. Set up service discovery package structure
3. Implement ServiceDiscovery interfaces
4. Build LocalProvider
5. Create first example
6. Begin integration with configuration system

