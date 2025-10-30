import { getPersistence, initPersistence } from '../persistence/provider.js';
import { Cart, CartItem, CartOperationResult } from './types.js';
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
 * Add an item to the user's cart
 */
export default async function addItem(
    userId: string,
    productId: string,
    productName: string,
    price: number,
    quantity: number = 1
): Promise<CartOperationResult>
{
    await ensureInitialized();
    const persistence = getPersistence();
    const cartKey = `cart:${userId}`;

    try
    {
        // Read existing cart
        const existing = await persistence.read<Cart>(cartKey);
        
        const cart: Cart = existing?.state ?? {
            userId,
            items: [],
            totalAmount: 0,
            lastUpdated: new Date()
        };

        // Check if item already exists
        const existingItem = cart.items.find(item => item.productId === productId);
        
        if (existingItem)
        {
            existingItem.quantity += quantity;
        }
        else
        {
            cart.items.push({ productId, productName, price, quantity });
        }

        // Recalculate total
        cart.totalAmount = cart.items.reduce(
            (sum, item) => sum + (item.price * item.quantity),
            0
        );
        cart.lastUpdated = new Date();

        // Save with version check
        await persistence.write(cartKey, cart, {
            expectedVersion: existing?.version
        });

        return {
            success: true,
            message: `Added ${quantity}x ${productName} to cart`,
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
