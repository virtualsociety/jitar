export class VersionMismatch extends Error
{
    constructor(key: string, expectedVersion: string, actualVersion: string)
    {
        super(`Version mismatch for key '${key}': expected '${expectedVersion}', got '${actualVersion}'`);
    }
}

export default VersionMismatch;
