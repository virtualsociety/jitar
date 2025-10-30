import { getPersistence, initPersistence } from '../persistence/provider.js';
import { CartOperationResult } from './types.js';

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
 * Clear the user's cart
 */
export default async function clearCart(userId: string): Promise<CartOperationResult>
{
    await ensureInitialized();
    const persistence = getPersistence();
    const cartKey = `cart:${userId}`;

    const exists = await persistence.exists(cartKey);
    
    if (!exists)
    {
        return {
            success: false,
            message: 'Cart not found'
        };
    }

    await persistence.delete(cartKey);

    return {
        success: true,
        message: 'Cart cleared'
    };
}
