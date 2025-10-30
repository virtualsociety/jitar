
export default class DiscoveryUnavailable extends Error
{
    constructor(message = 'Service discovery is unavailable')
    {
        super(message);
    }
}
