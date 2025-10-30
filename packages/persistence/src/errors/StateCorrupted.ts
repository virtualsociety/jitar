export class StateCorrupted extends Error
{
    constructor(key: string, reason: string)
    {
        super(`State corrupted for key '${key}': ${reason}`);
    }
}

export default StateCorrupted;
