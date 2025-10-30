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
 * Checkout - finalizes the cart and clears it
 */
export default async function checkout(userId: string): Promise<CartOperationResult>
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

        if (cart.items.length === 0)
        {
            return {
                success: false,
                message: 'Cart is empty'
            };
        }

        // In a real system, you'd process payment here
        // For demo, just create an order record
        const orderId = `order-${Date.now()}`;
        const orderKey = `order:${userId}:${orderId}`;

        await persistence.write(orderKey, {
            orderId,
            userId,
            items: cart.items,
            totalAmount: cart.totalAmount,
            status: 'completed',
            createdAt: new Date()
        });

        // Clear the cart
        await persistence.delete(cartKey, {
            expectedVersion: existing.version
        });

        return {
            success: true,
            message: `Order ${orderId} completed! Total: $${cart.totalAmount.toFixed(2)}`
        };
    }
    catch (error)
    {
        if (error instanceof VersionMismatch)
        {
            return {
                success: false,
                message: 'Cart was modified during checkout. Please review and try again.'
            };
        }
        throw error;
    }
}
