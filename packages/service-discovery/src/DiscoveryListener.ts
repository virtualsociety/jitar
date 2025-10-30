
import type { ServiceInstance } from './ServiceInstance.js';

export interface DiscoveryListener
{
    onServiceRegistered(instance: ServiceInstance): void;
    onServiceDeregistered(instance: ServiceInstance): void;
    onServiceHealthChanged(instance: ServiceInstance): void;
}
