export class StateNotFound extends Error
{
    constructor(key: string)
    {
        super(`State not found for key: ${key}`);
    }
}

export default StateNotFound;
