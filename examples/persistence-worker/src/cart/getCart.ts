import { getPersistence, initPersistence } from '../persistence/provider.js';
import { Cart } from './types.js';

// Auto-initialize persistence on first use
let initialized = false;
async function ensureInitialized(): Promise<void>
{
    if (!initialized)
    {
        await initPersistence('./data/carts.json');
        initialized = true;
    }
}

/**
 * Get the user's cart
 */
export default async function getCart(userId: string): Promise<Cart | null>
{
    await ensureInitialized();
    const persistence = getPersistence();
    const cartKey = `cart:${userId}`;

    const entry = await persistence.read<Cart>(cartKey);
    return entry?.state ?? null;
}
