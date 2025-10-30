
import type { ServiceDiscovery } from '@jitar/service-discovery';
import type { ServiceInstance, ServiceHealth } from '@jitar/service-discovery';
import { HealthChecker } from '@jitar/service-discovery';

export type WorkerDiscoveryOptions = {
    discovery: ServiceDiscovery;
    serviceName?: string;
    version?: string;
    url: string;
    segments: string[];
    procedures: string[];
    heartbeatInterval?: number;
    healthCheckInterval?: number;
};

export class WorkerDiscoveryClient
{
    readonly #discovery: ServiceDiscovery;
    readonly #healthChecker: HealthChecker;
    readonly #serviceName: string;
    readonly #version?: string;
    readonly #url: string;
    readonly #segments: string[];
    readonly #procedures: string[];
    readonly #heartbeatInterval: number;
    #instance?: ServiceInstance;
    #heartbeatTimer?: ReturnType<typeof setInterval>;

    constructor(options: WorkerDiscoveryOptions)
    {
        this.#discovery = options.discovery;
        this.#serviceName = options.serviceName ?? 'jitar-worker';
        this.#version = options.version;
        this.#url = options.url;
        this.#segments = options.segments;
        this.#procedures = options.procedures;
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
            metadata: {
                segments: this.#segments.join(','),
                procedures: this.#procedures.join(','),
                procedureCount: this.#procedures.length
            },
            tags: ['jitar', 'worker', ...this.#segments],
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

    async discoverGateways(serviceName?: string): Promise<ServiceInstance[]>
    {
        const name = serviceName ?? 'jitar-gateway';
        return await this.#discovery.discover(name);
    }

    async discoverGateway(serviceName?: string): Promise<ServiceInstance | undefined>
    {
        const name = serviceName ?? 'jitar-gateway';
        return await this.#discovery.discoverOne(name);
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
