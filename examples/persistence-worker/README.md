# Jitar Persistence Worker Example

This example demonstrates **stateful services** in Jitar using the persistence abstraction. It shows a real-world shopping cart service where state persists across requests and worker restarts.

## Architecture

```
┌─────────┐
│ Gateway │  (port 3000)
└────┬────┘
     │
     ├──────────┬──────────┐
     │          │          │
┌────▼───┐ ┌───▼────┐ ┌───▼────┐
│Worker 1│ │Worker 2│ │Worker N│
└────┬───┘ └───┬────┘ └───┬────┘
     │         │          │
     ▼         ▼          ▼
  [Persistence Providers]
     │         │          │
     ▼         ▼          ▼
  File Storage (JSON)
```

## Features Demonstrated

✅ **Stateful Services** - Shopping cart state persists across requests  
✅ **Multiple Workers** - Same service running on different workers  
✅ **Shared State** - All workers access the same persistence layer  
✅ **Optimistic Concurrency** - Version checking prevents conflicts  
✅ **Worker Restart** - State survives worker crashes/restarts  
✅ **Real Integration** - HTTP requests → Jitar functions → Persistence  

## Services

### Cart Service (`cart/`)

- `addItem(userId, productId, productName, price, quantity)` - Add item to cart
- `getCart(userId)` - Retrieve cart contents
- `removeItem(userId, productId)` - Remove item from cart  
- `checkout(userId)` - Complete order and clear cart
- `clearCart(userId)` - Empty the cart

### Persistence Layer (`persistence/`)

- `initPersistence()` - Initialize persistence provider on worker startup
- `getPersistence()` - Get persistence provider instance
- `shutdownPersistence()` - Clean shutdown

## Running the Example

### 1. Install Dependencies

```bash
npm install
```

### 2. Build the Project

```bash
npm run build
```

### 3. Start the Gateway

```bash
npm run gateway
```

Gateway starts on http://127.0.0.1:3000

### 4. Start Workers (in separate terminals)

```bash
npm run worker1  # Starts on port 3001
npm run worker2  # Starts on port 3002
```

Each worker maintains its own persistence file:
- Worker 1: `./data/worker-3001.json`
- Worker 2: `./data/worker-3002.json`

## Testing

Use the `requests.http` file with VS Code REST Client or manually:

### Add Items to Cart

```bash
curl -X POST http://127.0.0.1:3000/cart/addItem \
  -H "Content-Type: application/json" \
  -d '["user123", "prod-001", "Wireless Mouse", 29.99, 1]'
```

### Get Cart

```bash
curl -X POST http://127.0.0.1:3000/cart/getCart \
  -H "Content-Type: application/json" \
  -d '["user123"]'
```

### Checkout

```bash
curl -X POST http://127.0.0.1:3000/cart/checkout \
  -H "Content-Type: application/json" \
  -d '["user123"]'
```

## Key Implementation Details

### Worker Initialization

Each worker initializes its persistence provider on startup:

```typescript
// src/worker/initialize.ts
await initPersistence('./data/worker-3001.json');
```

### Stateful Function Example

```typescript
// src/cart/addItem.ts
export default async function addItem(...) {
    const persistence = getPersistence();
    
    // Read existing state
    const existing = await persistence.read<Cart>(cartKey);
    
    // Modify state
    cart.items.push(newItem);
    
    // Write with version check (prevents conflicts)
    await persistence.write(cartKey, cart, {
        expectedVersion: existing?.version
    });
}
```

### Optimistic Concurrency

Version checking prevents concurrent modification conflicts:

```typescript
try {
    await persistence.write(key, data, { expectedVersion });
} catch (error) {
    if (error instanceof VersionMismatch) {
        return { success: false, message: 'Retry needed' };
    }
}
```

## Observing Persistence

### View Persisted State

Check `./data/worker-3001.json` to see the actual cart data:

```json
{
  "cart:user123": {
    "state": {
      "userId": "user123",
      "items": [
        {
          "productId": "prod-001",
          "productName": "Wireless Mouse",
          "price": 29.99,
          "quantity": 3
        }
      ],
      "totalAmount": 89.97,
      "lastUpdated": "2025-10-30T12:00:00.000Z"
    },
    "version": "abc-123-def",
    "lastModified": "2025-10-30T12:00:00.000Z"
  }
}
```

### Test Worker Restart

1. Add items to cart
2. Stop worker (Ctrl+C)
3. Restart worker
4. Get cart - items are still there!

## Workflow Example

```
1. User adds items        → State saved with version v1
2. User adds more items   → State updated with version v2
3. User removes item      → State updated with version v3
4. Worker crashes 💥
5. Worker restarts        → State loaded from file
6. User checks out        → Order created, cart cleared
```

## Why Persistence Matters

Without persistence:
- ❌ Cart lost on worker restart
- ❌ Can't scale to multiple workers
- ❌ State lost between requests

With persistence:
- ✅ Cart survives restarts
- ✅ Multiple workers share state
- ✅ Durability and reliability
- ✅ Production-ready services

## Next Steps

- Try scaling to 3+ workers
- Monitor `./data/*.json` files
- Simulate concurrent updates
- Test worker failover scenarios
- Implement custom persistence provider (Redis, MongoDB, etc.)

## Related Packages

- `@jitar/persistence` - Persistence abstraction layer
- `jitar` - Distributed JavaScript runtime
