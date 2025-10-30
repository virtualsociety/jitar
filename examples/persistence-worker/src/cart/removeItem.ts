import { getPersistence, initPersistence } from '../persistence/provider.js';
import { Cart, CartOperationResult } from './types.js';
import { VersionMismatch } from '@jitar/persistence';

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
 * Remove an item from the cart
 */
export default async function removeItem(
    userId: string,
    productId: string
): Promise<CartOperationResult>
{
    await ensureInitialized();
    const persistence = getPersistence();
    const cartKey = `cart:${userId}`;

    try
    {
        const existing = await persistence.read<Cart>(cartKey);
        
        if (!existing)
        {
            return {
                success: false,
                message: 'Cart not found'
            };
        }

        const cart = existing.state;
        const itemIndex = cart.items.findIndex(item => item.productId === productId);

        if (itemIndex === -1)
        {
            return {
                success: false,
                message: 'Item not found in cart'
            };
        }

        const removedItem = cart.items[itemIndex];
        cart.items.splice(itemIndex, 1);

        // Recalculate total
        cart.totalAmount = cart.items.reduce(
            (sum, item) => sum + (item.price * item.quantity),
            0
        );
        cart.lastUpdated = new Date();

        // Save with version check
        await persistence.write(cartKey, cart, {
            expectedVersion: existing.version
        });

        return {
            success: true,
            message: `Removed ${removedItem.productName} from cart`,
            cart
        };
    }
    catch (error)
    {
        if (error instanceof VersionMismatch)
        {
            return {
                success: false,
                message: 'Cart was modified by another request. Please retry.'
            };
        }
        throw error;
    }
}
