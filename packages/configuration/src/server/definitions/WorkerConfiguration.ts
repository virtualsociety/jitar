
import type { ValidationScheme } from '@jitar/validation';
import type ServiceDiscoveryConfiguration from './ServiceDiscoveryConfiguration.js';
import { validationScheme as serviceDiscoveryValidationScheme } from './ServiceDiscoveryConfiguration.js';

type WorkerConfiguration =
{
    gateway?: string;
    segments: string[];
    trustKey?: string;
    reportInterval?: number;
    serviceDiscovery?: ServiceDiscoveryConfiguration;
};

export default WorkerConfiguration;

const validationScheme: ValidationScheme =
{
    gateway: { type: 'url', required: false },
    segments: { type: 'list', required: true, items: { type: 'string' } },
    trustKey: { type: 'string', required: false },
    reportInterval: { type: 'integer', required: false },
    serviceDiscovery: { type: 'group', required: false, fields: serviceDiscoveryValidationScheme }
} as const;

export { validationScheme };
