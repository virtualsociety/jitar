
import type { ValidationScheme } from '@jitar/validation';
import type ServiceDiscoveryConfiguration from './ServiceDiscoveryConfiguration.js';
import { validationScheme as serviceDiscoveryValidationScheme } from './ServiceDiscoveryConfiguration.js';

type GatewayConfiguration =
{
    monitorInterval?: number;
    trustKey?: string;
    serviceDiscovery?: ServiceDiscoveryConfiguration;
};

export default GatewayConfiguration;

const validationScheme: ValidationScheme =
{
    monitorInterval: { type: 'integer', required: false },
    trustKey: { type: 'string', required: false },
    serviceDiscovery: { type: 'group', required: false, fields: serviceDiscoveryValidationScheme }
} as const;

export { validationScheme };
