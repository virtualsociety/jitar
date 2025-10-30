export interface CartItem
{
    productId: string;
    productName: string;
    price: number;
    quantity: number;
}

export interface Cart
{
    userId: string;
    items: CartItem[];
    totalAmount: number;
    lastUpdated: Date;
}

export interface CartOperationResult
{
    success: boolean;
    message: string;
    cart?: Cart;
}
