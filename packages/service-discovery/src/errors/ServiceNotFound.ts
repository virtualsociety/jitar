
export default class ServiceNotFound extends Error
{
    constructor(message = 'Service not found')
    {
        super(message);
    }
}
