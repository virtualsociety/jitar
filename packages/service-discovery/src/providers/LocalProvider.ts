
import type { ServiceDiscovery } from '../ServiceDiscovery.js';
import type { ServiceInstance, ServiceHealth } from '../ServiceInstance.js';
import type { DiscoveryListener } from '../DiscoveryListener.js';
import ServiceNotFound from '../errors/ServiceNotFound.js';
import RegistrationFailed from '../errors/RegistrationFailed.js';

export type LocalProviderOptions = {
    cleanupInterval?: number;  // Interval for cleaning up stale instances (ms)
    defaultTtl?: number;       // Default TTL for instances (ms)
    enableAutoCleanup?: boolean; // Enable automatic cleanup of stale instances
};

export class LocalProvider implements ServiceDiscovery
{
    readonly #registry = new Map<string, ServiceInstance>();
    readonly #listeners: DiscoveryListener[] = [];
    readonly #cleanupInterval: number;
    readonly #defaultTtl: number;
    readonly #enableAutoCleanup: boolean;
    #cleanupTimer?: ReturnType<typeof setInterval>;
    #started = false;

    constructor(options: LocalProviderOptions = {})
    {
        this.#cleanupInterval = options.cleanupInterval ?? 30000; // 30 seconds
        this.#defaultTtl = options.defaultTtl ?? 60000; // 60 seconds
        this.#enableAutoCleanup = options.enableAutoCleanup ?? true;
    }

    async start(): Promise<void>
    {
        if (this.#started)
        {
            return;
        }

        this.#started = true;

        if (this.#enableAutoCleanup)
        {
            this.#startCleanupTask();
        }
    }

    async stop(): Promise<void>
    {
        if (!this.#started)
        {
            return;
        }

        this.#started = false;

        if (this.#cleanupTimer !== undefined)
        {
            clearInterval(this.#cleanupTimer);
            this.#cleanupTimer = undefined;
        }

        // Deregister all services
        const serviceIds = Array.from(this.#registry.keys());
        for (const serviceId of serviceIds)
        {
            await this.deregister(serviceId);
        }
    }

    async register(instance: ServiceInstance): Promise<void>
    {
        if (!this.#started)
        {
            throw new RegistrationFailed('Provider is not started');
        }

        // Validate instance
        if (!instance.serviceId || !instance.serviceName || !instance.url)
        {
            throw new RegistrationFailed('Invalid service instance: missing required fields');
        }

        // Set registration time if not provided
        if (!instance.registrationTime)
        {
            instance.registrationTime = Date.now();
        }

        // Set initial heartbeat
        instance.lastHeartbeat = Date.now();

        // Store in registry
        this.#registry.set(instance.serviceId, instance);

        // Notify listeners
        this.#notifyListeners(listener => listener.onServiceRegistered(instance));
    }

    async deregister(serviceId: string): Promise<void>
    {
        const instance = this.#registry.get(serviceId);
        
        if (instance === undefined)
        {
            return; // Already deregistered or never existed
        }

        this.#registry.delete(serviceId);

        // Notify listeners
        this.#notifyListeners(listener => listener.onServiceDeregistered(instance));
    }

    async discover(serviceName: string): Promise<ServiceInstance[]>
    {
        const instances: ServiceInstance[] = [];

        for (const instance of this.#registry.values())
        {
            if (instance.serviceName === serviceName && instance.health.status === 'UP')
            {
                instances.push(instance);
            }
        }

        return instances;
    }

    async discoverOne(serviceName: string): Promise<ServiceInstance | undefined>
    {
        const instances = await this.discover(serviceName);
        
        if (instances.length === 0)
        {
            return undefined;
        }

        // Return a random instance for simple load balancing
        const randomIndex = Math.floor(Math.random() * instances.length);
        return instances[randomIndex];
    }

    async updateHealth(serviceId: string, health: ServiceHealth): Promise<void>
    {
        const instance = this.#registry.get(serviceId);
        
        if (instance === undefined)
        {
            throw new ServiceNotFound(`Service with ID ${serviceId} not found`);
        }

        const oldHealth = instance.health;
        instance.health = health;
        instance.health.lastCheckTime = Date.now();
        instance.lastHeartbeat = Date.now();

        // Notify if health status changed
        if (oldHealth.status !== health.status)
        {
            this.#notifyListeners(listener => listener.onServiceHealthChanged(instance));
        }
    }

    async getHealth(serviceId: string): Promise<ServiceHealth | undefined>
    {
        const instance = this.#registry.get(serviceId);
        return instance?.health;
    }

    addListener(listener: DiscoveryListener): void
    {
        this.#listeners.push(listener);
    }

    removeListener(listener: DiscoveryListener): void
    {
        const index = this.#listeners.indexOf(listener);
        if (index !== -1)
        {
            this.#listeners.splice(index, 1);
        }
    }

    #startCleanupTask(): void
    {
        this.#cleanupTimer = setInterval(() => {
            this.#cleanupStaleInstances();
        }, this.#cleanupInterval);
    }

    #cleanupStaleInstances(): void
    {
        const now = Date.now();

        for (const [serviceId, instance] of this.#registry.entries())
        {
            const lastSeen = instance.lastHeartbeat ?? instance.registrationTime;
            const timeSinceLastSeen = now - lastSeen;

            if (timeSinceLastSeen > this.#defaultTtl)
            {
                // Mark as down first
                if (instance.health.status !== 'DOWN')
                {
                    instance.health.status = 'DOWN';
                    instance.health.details = { reason: 'TTL expired' };
                    this.#notifyListeners(listener => listener.onServiceHealthChanged(instance));
                }

                // Deregister after additional grace period
                if (timeSinceLastSeen > this.#defaultTtl * 2)
                {
                    this.deregister(serviceId);
                }
            }
        }
    }

    #notifyListeners(callback: (listener: DiscoveryListener) => void): void
    {
        for (const listener of this.#listeners)
        {
            try
            {
                callback(listener);
            }
            catch (error)
            {
                // Log error but don't stop notification process
                console.error('Error notifying discovery listener:', error);
            }
        }
    }

    // Helper method for testing/debugging
    getAllInstances(): ServiceInstance[]
    {
        return Array.from(this.#registry.values());
    }

    // Helper method to get instance count
    getInstanceCount(): number
    {
        return this.#registry.size;
    }
}
