
import type { ValidationScheme } from '@jitar/validation';

type ServiceDiscoveryProvider = 'local' | 'consul' | 'etcd' | 'dns-sd';

type ServiceDiscoveryConfiguration =
{
    enabled?: boolean;
    provider?: ServiceDiscoveryProvider;
    
    // Common settings
    serviceName?: string;              // Default: 'jitar-gateway' or 'jitar-worker'
    registrationInterval?: number;     // Heartbeat interval (ms)
    healthCheckInterval?: number;      // Health check interval (ms)
    ttl?: number;                      // Instance TTL (ms)
    
    // Local provider settings
    localCleanupInterval?: number;
    autoLocalDiscovery?: boolean;      // Enable auto-discovery in local mode
    
    // Consul-specific settings (future)
    consulHost?: string;
    consulPort?: number;
    consulDatacenter?: string;
    
    // etcd-specific settings (future)
    etcdEndpoints?: string[];
    etcdNamespace?: string;
};

export default ServiceDiscoveryConfiguration;

const validationScheme: ValidationScheme =
{
    enabled: { type: 'boolean', required: false },
    provider: { type: 'string', required: false },
    serviceName: { type: 'string', required: false },
    registrationInterval: { type: 'integer', required: false },
    healthCheckInterval: { type: 'integer', required: false },
    ttl: { type: 'integer', required: false },
    localCleanupInterval: { type: 'integer', required: false },
    autoLocalDiscovery: { type: 'boolean', required: false },
    consulHost: { type: 'string', required: false },
    consulPort: { type: 'integer', required: false },
    consulDatacenter: { type: 'string', required: false },
    etcdEndpoints: { type: 'list', required: false, items: { type: 'string' } },
    etcdNamespace: { type: 'string', required: false }
} as const;

export { validationScheme, ServiceDiscoveryProvider };
