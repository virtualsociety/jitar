
export default class RegistrationFailed extends Error
{
    constructor(message = 'Service registration failed')
    {
        super(message);
    }
}
