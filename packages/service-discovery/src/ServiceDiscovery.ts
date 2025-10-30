
import type { ServiceInstance, ServiceHealth } from './ServiceInstance.js';
import type { DiscoveryListener } from './DiscoveryListener.js';

export interface ServiceDiscovery
{
    // Service Registration
    register(instance: ServiceInstance): Promise<void>;
    deregister(serviceId: string): Promise<void>;
    
    // Service Discovery
    discover(serviceName: string): Promise<ServiceInstance[]>;
    discoverOne(serviceName: string): Promise<ServiceInstance | undefined>;
    
    // Health & Monitoring
    updateHealth(serviceId: string, health: ServiceHealth): Promise<void>;
    getHealth(serviceId: string): Promise<ServiceHealth | undefined>;
    
    // Event Listening
    addListener(listener: DiscoveryListener): void;
    removeListener(listener: DiscoveryListener): void;
    
    // Lifecycle
    start(): Promise<void>;
    stop(): Promise<void>;
}
