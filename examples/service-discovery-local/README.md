# Service Discovery Example

This example demonstrates Jitar's service discovery capabilities with automatic worker registration and gateway discovery.

## Overview

This example shows:
- **Automatic Service Registration**: Workers register themselves automatically
- **Dynamic Service Discovery**: Gateway discovers workers without pre-configuration
- **Health-Based Availability**: Services maintain health status
- **Zero-Configuration**: No manual gateway URLs needed

## Architecture

```
Gateway (port 3000)
  └── Discovers workers automatically
  
Worker 1 (port 3001)
  └── Provides: calculator segment
  
Worker 2 (port 3002)
  └── Provides: converter segment
```

## Running the Example

### Build
```bash
npm run build
```

### Start Services

Open 3 separate terminals:

**Terminal 1 - Gateway:**
```bash
npm run gateway
```

**Terminal 2 - Worker 1:**
```bash
npm run worker1
```

**Terminal 3 - Worker 2:**
```bash
npm run worker2
```

## Testing

Use the `requests.http` file with REST Client extension in VS Code:

```http
### Add two numbers
POST http://127.0.0.1:3000/api/calculator/add
Content-Type: application/json

{
    "a": 5,
    "b": 3
}

### Convert celsius to fahrenheit
POST http://127.0.0.1:3000/api/converter/celsiusToFahrenheit
Content-Type: application/json

{
    "celsius": 25
}
```

## How It Works

1. **Gateway starts** and registers itself with service discovery
2. **Workers start** and register themselves with service discovery
3. **Gateway discovers workers** automatically via service discovery
4. **Requests are routed** to appropriate workers based on segments
5. **Health checks** maintain service availability

## Configuration

### Gateway (services/gateway.json)
```json
{
    "url": "http://127.0.0.1:3000",
    "gateway": {
        "serviceDiscovery": {
            "enabled": true,
            "provider": "local"
        }
    }
}
```

### Worker (services/worker1.json)
```json
{
    "url": "http://127.0.0.1:3001",
    "worker": {
        "segments": ["calculator"],
        "serviceDiscovery": {
            "enabled": true,
            "provider": "local"
        }
    }
}
```

No `gateway` URL needed! Workers discover the gateway automatically.

## Backward Compatibility

The old configuration style still works:

```json
{
    "url": "http://127.0.0.1:3001",
    "worker": {
        "gateway": "http://127.0.0.1:3000",
        "segments": ["calculator"]
    }
}
```

Service discovery is opt-in. Existing configurations work unchanged.

## What's Different from Manual Configuration?

**Before (Manual):**
- Workers need explicit `gateway` URL
- Changes require configuration updates
- Manual coordination required

**After (Service Discovery):**
- Workers discover gateway automatically
- Dynamic addition/removal of services
- Zero-configuration for development
