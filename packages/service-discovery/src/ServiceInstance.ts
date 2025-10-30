
export type ServiceHealthStatus = 'UP' | 'DOWN' | 'UNKNOWN';

export type ServiceHealth = {
    status: ServiceHealthStatus;
    details?: Record<string, unknown>;
    lastCheckTime?: number;
};

export type ServiceInstance = {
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
};
