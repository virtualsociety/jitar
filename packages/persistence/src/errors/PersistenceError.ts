export class PersistenceError extends Error
{
    constructor(message: string, cause?: Error)
    {
        super(message);
        if (cause && this.stack && cause.stack)
        {
            this.stack = `${this.stack}\nCaused by: ${cause.stack}`;
        }
    }
}

export default PersistenceError;
