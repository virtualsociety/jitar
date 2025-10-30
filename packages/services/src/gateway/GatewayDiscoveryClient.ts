
import type { ServiceDiscovery } from '@jitar/service-discovery';
import type { ServiceInstance, ServiceHealth } from '@jitar/service-discovery';
import type { DiscoveryListener } from '@jitar/service-discovery';
import { HealthChecker } from '@jitar/service-discovery';

export type GatewayDiscoveryOptions = {
    discovery: ServiceDiscovery;
    serviceName?: string;
    version?: string;
    url: string;
    heartbeatInterval?: number;
    healthCheckInterval?: number;
};

export class GatewayDiscoveryClient implements DiscoveryListener
{
    readonly #discovery: ServiceDiscovery;
    readonly #healthChecker: HealthChecker;
    readonly #serviceName: string;
    readonly #version?: string;
    readonly #url: string;
    readonly #heartbeatInterval: number;
    readonly #onWorkerDiscovered?: (worker: ServiceInstance) => void;
    readonly #onWorkerRemoved?: (worker: ServiceInstance) => void;
    #instance?: ServiceInstance;
    #heartbeatTimer?: ReturnType<typeof setInterval>;

    constructor(options: GatewayDiscoveryOptions)
    {
        this.#discovery = options.discovery;
        this.#serviceName = options.serviceName ?? 'jitar-gateway';
        this.#version = options.version;
        this.#url = options.url;
        this.#heartbeatInterval = options.heartbeatInterval ?? 10000; // 10 seconds

        this.#healthChecker = new HealthChecker(this.#discovery, {
            interval: options.healthCheckInterval ?? 30000, // 30 seconds
            enabled: true
        });
    }

    async register(): Promise<ServiceInstance>
    {
        const serviceId = this.#generateServiceId();
        const url = new URL(this.#url);

        const instance: ServiceInstance = {
            serviceId,
            serviceName: this.#serviceName,
            url: this.#url,
            version: this.#version,
            metadata: {},
            tags: ['jitar', 'gateway'],
            port: parseInt(url.port) || 80,
            host: url.hostname,
            health: {
                status: 'UP',
                lastCheckTime: Date.now()
            },
            registrationTime: Date.now(),
            lastHeartbeat: Date.now()
        };

        await this.#discovery.register(instance);
        this.#instance = instance;

        // Register as listener for worker discovery
        this.#discovery.addListener(this);

        // Start heartbeat
        this.#startHeartbeat();

        return instance;
    }

    async deregister(): Promise<void>
    {
        if (this.#instance === undefined)
        {
            return;
        }

        // Stop heartbeat
        this.#stopHeartbeat();

        // Remove listener
        this.#discovery.removeListener(this);

        // Deregister from discovery
        await this.#discovery.deregister(this.#instance.serviceId);
        this.#instance = undefined;
    }

    async updateHealth(health: ServiceHealth): Promise<void>
    {
        if (this.#instance === undefined)
        {
            return;
        }

        await this.#discovery.updateHealth(this.#instance.serviceId, health);
    }

    async discoverWorkers(serviceName?: string): Promise<ServiceInstance[]>
    {
        const name = serviceName ?? 'jitar-worker';
        return await this.#discovery.discover(name);
    }

    async discoverWorker(serviceName?: string): Promise<ServiceInstance | undefined>
    {
        const name = serviceName ?? 'jitar-worker';
        return await this.#discovery.discoverOne(name);
    }

    setWorkerCallbacks(
        onDiscovered: (worker: ServiceInstance) => void,
        onRemoved: (worker: ServiceInstance) => void
    ): void
    {
        (this as any).#onWorkerDiscovered = onDiscovered;
        (this as any).#onWorkerRemoved = onRemoved;
    }

    // DiscoveryListener implementation
    onServiceRegistered(instance: ServiceInstance): void
    {
        // Only interested in workers
        if (instance.serviceName === 'jitar-worker' || instance.tags?.includes('worker'))
        {
            if (this.#onWorkerDiscovered)
            {
                this.#onWorkerDiscovered(instance);
            }
        }
    }

    onServiceDeregistered(instance: ServiceInstance): void
    {
        // Only interested in workers
        if (instance.serviceName === 'jitar-worker' || instance.tags?.includes('worker'))
        {
            if (this.#onWorkerRemoved)
            {
                this.#onWorkerRemoved(instance);
            }
        }
    }

    onServiceHealthChanged(instance: ServiceInstance): void
    {
        // If a worker goes down, treat it as removed
        if (instance.health.status === 'DOWN')
        {
            if (instance.serviceName === 'jitar-worker' || instance.tags?.includes('worker'))
            {
                if (this.#onWorkerRemoved)
                {
                    this.#onWorkerRemoved(instance);
                }
            }
        }
    }

    get instance(): ServiceInstance | undefined
    {
        return this.#instance;
    }

    #generateServiceId(): string
    {
        return `${this.#serviceName}-${Date.now()}-${Math.random().toString(36).substring(7)}`;
    }

    #startHeartbeat(): void
    {
        this.#heartbeatTimer = setInterval(async () => {
            await this.#sendHeartbeat();
        }, this.#heartbeatInterval);
    }

    #stopHeartbeat(): void
    {
        if (this.#heartbeatTimer !== undefined)
        {
            clearInterval(this.#heartbeatTimer);
            this.#heartbeatTimer = undefined;
        }
    }

    async #sendHeartbeat(): Promise<void>
    {
        if (this.#instance === undefined)
        {
            return;
        }

        try
        {
            await this.#healthChecker.sendHeartbeat(this.#instance.serviceId);
        }
        catch (error)
        {
            console.error('Failed to send heartbeat:', error);
        }
    }
}
