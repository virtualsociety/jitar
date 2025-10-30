# Migration Guide: Adopting Service Discovery in Jitar

## Overview

This guide helps you migrate from manual gateway configuration to automatic service discovery in Jitar. Service discovery enables automatic worker registration and gateway discovery without pre-configured URLs.

## Important: No Breaking Changes

**Your existing configurations will continue to work unchanged.** Service discovery is entirely opt-in. You can:
- Continue using manual `gateway` URLs indefinitely
- Gradually migrate to service discovery
- Use both approaches simultaneously during transition
- Rollback at any time without issues

## Current State (Before Migration)

### Typical Configuration

**Gateway (services/gateway.json):**
```json
{
    "url": "http://127.0.0.1:3000"
}
```

**Worker (services/worker.json):**
```json
{
    "url": "http://127.0.0.1:3001",
    "worker": {
        "gateway": "http://127.0.0.1:3000",
        "segments": ["calculator"]
    }
}
```

### Challenges
- Workers must know gateway URL in advance
- Configuration changes required for URL updates
- Manual coordination needed for deployment
- No automatic failover or discovery

## Target State (After Migration)

### With Service Discovery

**Gateway (services/gateway.json):**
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

**Worker (services/worker.json):**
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

### Benefits
- ✅ No manual gateway URL needed
- ✅ Automatic service registration
- ✅ Dynamic worker discovery
- ✅ Health-based availability
- ✅ Simpler deployment

## Migration Strategy

### Phase 1: Enable Service Discovery (Gateway)

1. **Update gateway configuration** to enable service discovery:

```json
{
    "url": "http://127.0.0.1:3000",
    "gateway": {
        "serviceDiscovery": {
            "enabled": true,
            "provider": "local",
            "healthCheckInterval": 30000,
            "ttl": 60000
        }
    }
}
```

2. **Restart gateway** - It will now register itself and listen for workers

3. **Verify** - Gateway should start successfully (no functional changes yet)

### Phase 2: Enable Service Discovery (Workers - One at a Time)

**Recommended: Migrate workers gradually**

1. **Update one worker** configuration:

```json
{
    "url": "http://127.0.0.1:3001",
    "worker": {
        "gateway": "http://127.0.0.1:3000",  // Keep this temporarily
        "segments": ["calculator"],
        "serviceDiscovery": {
            "enabled": true,
            "provider": "local"
        }
    }
}
```

2. **Restart worker** - It will use discovery but fall back to manual gateway

3. **Test** - Ensure requests work correctly

4. **Remove manual gateway URL** once confident:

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

5. **Repeat for each worker**

### Phase 3: Production Deployment

For production environments with distributed services:

1. **Use Consul provider** (recommended for production):

```json
{
    "url": "http://127.0.0.1:3000",
    "gateway": {
        "serviceDiscovery": {
            "enabled": true,
            "provider": "consul",
            "consulHost": "consul.example.com",
            "consulPort": 8500,
            "consulDatacenter": "dc1"
        }
    }
}
```

2. **Or use etcd provider**:

```json
{
    "url": "http://127.0.0.1:3000",
    "gateway": {
        "serviceDiscovery": {
            "enabled": true,
            "provider": "etcd",
            "etcdEndpoints": ["http://etcd1:2379", "http://etcd2:2379"],
            "etcdNamespace": "/jitar/services"
        }
    }
}
```

## Configuration Priority

When both `gateway` URL and `serviceDiscovery` are present:

**Priority (highest first):**
1. **Manual `gateway` URL** (if specified) → Uses manual configuration
2. **Service discovery enabled** (if `enabled: true`) → Uses discovery
3. **Default** → Standalone mode (no discovery)

**Examples:**

```json
// Uses manual gateway (priority 1)
{
    "worker": {
        "gateway": "http://127.0.0.1:3000",
        "serviceDiscovery": { "enabled": true }
    }
}

// Uses service discovery (priority 2)
{
    "worker": {
        "serviceDiscovery": { "enabled": true }
    }
}

// Standalone mode (priority 3)
{
    "worker": {
        "segments": ["default"]
    }
}
```

## Configuration Options

### Common Settings

```json
{
    "serviceDiscovery": {
        "enabled": true,
        "provider": "local",
        "serviceName": "my-custom-name",
        "registrationInterval": 10000,    // Heartbeat every 10s
        "healthCheckInterval": 30000,     // Health check every 30s
        "ttl": 60000                      // Service expires after 60s
    }
}
```

### Local Provider (Development)

```json
{
    "serviceDiscovery": {
        "enabled": true,
        "provider": "local",
        "localCleanupInterval": 30000,
        "autoLocalDiscovery": true
    }
}
```

### Consul Provider (Production)

```json
{
    "serviceDiscovery": {
        "enabled": true,
        "provider": "consul",
        "consulHost": "consul.example.com",
        "consulPort": 8500,
        "consulDatacenter": "dc1"
    }
}
```

### etcd Provider (Kubernetes)

```json
{
    "serviceDiscovery": {
        "enabled": true,
        "provider": "etcd",
        "etcdEndpoints": [
            "http://etcd-0:2379",
            "http://etcd-1:2379",
            "http://etcd-2:2379"
        ],
        "etcdNamespace": "/jitar/services"
    }
}
```

## Testing Your Migration

### 1. Local Development Test

```bash
# Terminal 1: Start gateway
npm run gateway

# Terminal 2: Start worker 1
npm run worker1

# Terminal 3: Start worker 2
npm run worker2

# Terminal 4: Test requests
curl -X POST http://127.0.0.1:3000/api/calculator/add \
  -H "Content-Type: application/json" \
  -d '{"a": 5, "b": 3}'
```

### 2. Verify Service Registration

Check that services are registered correctly:
- Workers should log successful registration
- Gateway should discover workers automatically
- Health checks should report UP status

### 3. Test Failover

1. Stop one worker
2. Verify requests still work (if multiple workers)
3. Start worker again
4. Verify it re-registers automatically

## Rollback Plan

If you encounter issues, rollback is simple:

### Option 1: Disable Service Discovery

```json
{
    "worker": {
        "gateway": "http://127.0.0.1:3000",
        "segments": ["calculator"],
        "serviceDiscovery": {
            "enabled": false  // Disable discovery
        }
    }
}
```

### Option 2: Remove Service Discovery Configuration

```json
{
    "worker": {
        "gateway": "http://127.0.0.1:3000",
        "segments": ["calculator"]
    }
}
```

Both options immediately restore manual gateway behavior.

## Troubleshooting

### Workers Not Discovered

**Symptoms:** Gateway doesn't see workers

**Solutions:**
1. Verify `serviceDiscovery.enabled: true` on both gateway and workers
2. Check same provider is used (`local` vs `consul` vs `etcd`)
3. Ensure services are on same network (for local provider)
4. Check logs for registration errors

### Health Checks Failing

**Symptoms:** Services marked as DOWN

**Solutions:**
1. Verify health check endpoint is accessible
2. Increase `healthCheckInterval` if network is slow
3. Check firewall rules
4. Review health check logs

### Services Expiring

**Symptoms:** Services disappear from registry

**Solutions:**
1. Increase `ttl` value
2. Decrease `registrationInterval` (more frequent heartbeats)
3. Check network stability
4. Review service logs for errors

### Mixed Configuration Issues

**Symptoms:** Unexpected behavior with both gateway URL and discovery

**Solutions:**
1. Remove `gateway` URL to use discovery exclusively
2. Or disable `serviceDiscovery` to use manual gateway
3. Don't mix both unless intentionally testing

## Performance Considerations

### Local Provider
- **Best for:** Single-machine, development
- **Latency:** < 1ms
- **Scalability:** Limited to single process

### Consul Provider
- **Best for:** Multi-machine, production
- **Latency:** 5-10ms (local network)
- **Scalability:** Thousands of services

### etcd Provider
- **Best for:** Kubernetes, cloud-native
- **Latency:** 5-15ms
- **Scalability:** Excellent with proper cluster

## Best Practices

### Development
1. Use `local` provider for simplicity
2. Enable verbose logging during migration
3. Test with small number of workers first

### Staging
1. Use production provider (Consul/etcd)
2. Test failover scenarios
3. Monitor health check performance
4. Verify service discovery latency

### Production
1. Use distributed provider (Consul/etcd)
2. Set appropriate TTL and health check intervals
3. Monitor service registry size
4. Plan for network partitions
5. Have rollback plan ready

## Migration Checklist

- [ ] Backup existing configurations
- [ ] Update gateway to enable service discovery
- [ ] Test gateway starts successfully
- [ ] Update one worker with discovery enabled
- [ ] Verify worker registers with gateway
- [ ] Test requests through gateway
- [ ] Remove manual gateway URL from worker
- [ ] Verify discovery-only mode works
- [ ] Repeat for remaining workers
- [ ] Update production environments
- [ ] Monitor for 24-48 hours
- [ ] Document any issues encountered
- [ ] Train team on new configuration

## Support and Resources

### Documentation
- Service Discovery Architecture
- API Reference
- Provider Comparison Guide

### Examples
- `examples/service-discovery-local/` - Local development
- `examples/service-discovery-consul/` - Consul integration
- `examples/service-discovery-kubernetes/` - Kubernetes deployment

### Community
- GitHub Issues: Report problems
- Discussions: Ask questions
- Wiki: Shared knowledge

## Summary

Service discovery in Jitar provides:
- ✅ **Zero-configuration** for development
- ✅ **Automatic discovery** for production
- ✅ **100% backward compatible** - no breaking changes
- ✅ **Gradual migration** - migrate at your own pace
- ✅ **Simple rollback** - revert anytime if needed

Start with local provider in development, then adopt Consul or etcd for production when ready. Your existing configurations continue to work unchanged.
