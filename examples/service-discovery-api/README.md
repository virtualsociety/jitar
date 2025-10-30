# Service Discovery - Direct API Example

This example demonstrates using the `@jitar/service-discovery` package API directly, without configuration integration.

## Overview

Shows how to:
- Create a LocalProvider
- Register services
- Discover services
- Health monitoring

## Running

```bash
npm install
npm run demo
```

## What It Does

1. Creates an in-memory service registry
2. Registers a gateway service
3. Registers two worker services
4. Discovers services by name
5. Updates health status
6. Demonstrates cleanup

This is a standalone demonstration of the service discovery core functionality.
