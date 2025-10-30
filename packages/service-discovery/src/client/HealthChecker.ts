
import type { ServiceInstance, ServiceHealth } from '../ServiceInstance.js';
import type { ServiceDiscovery } from '../ServiceDiscovery.js';

export type HealthCheckOptions = {
    interval?: number;           // Health check interval (ms)
    timeout?: number;            // Request timeout (ms)
    enabled?: boolean;           // Enable/disable health checks
    endpoint?: string;           // Health check endpoint path
};

export class HealthChecker
{
    readonly #discovery: ServiceDiscovery;
    readonly #interval: number;
    readonly #timeout: number;
    readonly #enabled: boolean;
    readonly #endpoint: string;
    readonly #checkTimers = new Map<string, ReturnType<typeof setInterval>>();

    constructor(discovery: ServiceDiscovery, options: HealthCheckOptions = {})
    {
        this.#discovery = discovery;
        this.#interval = options.interval ?? 10000; // 10 seconds
        this.#timeout = options.timeout ?? 5000;    // 5 seconds
        this.#enabled = options.enabled ?? true;
        this.#endpoint = options.endpoint ?? '/health';
    }

    startHealthChecks(instance: ServiceInstance): void
    {
        if (!this.#enabled)
        {
            return;
        }

        // Stop existing health checks if any
        this.stopHealthChecks(instance.serviceId);

        // Start periodic health checks
        const timer = setInterval(async () => {
            await this.performHealthCheck(instance);
        }, this.#interval);

        this.#checkTimers.set(instance.serviceId, timer);

        // Perform initial health check
        this.performHealthCheck(instance);
    }

    stopHealthChecks(serviceId: string): void
    {
        const timer = this.#checkTimers.get(serviceId);
        
        if (timer !== undefined)
        {
            clearInterval(timer);
            this.#checkTimers.delete(serviceId);
        }
    }

    stopAll(): void
    {
        for (const [serviceId] of this.#checkTimers)
        {
            this.stopHealthChecks(serviceId);
        }
    }

    async performHealthCheck(instance: ServiceInstance): Promise<ServiceHealth>
    {
        try
        {
            const healthUrl = `${instance.url}${this.#endpoint}`;
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), this.#timeout);

            const response = await fetch(healthUrl, {
                method: 'GET',
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            const health: ServiceHealth = {
                status: response.ok ? 'UP' : 'DOWN',
                lastCheckTime: Date.now(),
                details: {
                    statusCode: response.status,
                    statusText: response.statusText
                }
            };

            // Try to parse response body if JSON
            try
            {
                const contentType = response.headers.get('content-type');
                if (contentType?.includes('application/json'))
                {
                    const body = await response.json();
                    health.details = { ...health.details, ...body };
                }
            }
            catch
            {
                // Ignore JSON parse errors
            }

            // Update health in discovery
            await this.#discovery.updateHealth(instance.serviceId, health);

            return health;
        }
        catch (error)
        {
            const health: ServiceHealth = {
                status: 'DOWN',
                lastCheckTime: Date.now(),
                details: {
                    error: error instanceof Error ? error.message : String(error)
                }
            };

            // Update health in discovery
            try
            {
                await this.#discovery.updateHealth(instance.serviceId, health);
            }
            catch
            {
                // Service might have been deregistered
            }

            return health;
        }
    }

    async sendHeartbeat(serviceId: string): Promise<void>
    {
        const health: ServiceHealth = {
            status: 'UP',
            lastCheckTime: Date.now()
        };

        await this.#discovery.updateHealth(serviceId, health);
    }
}
