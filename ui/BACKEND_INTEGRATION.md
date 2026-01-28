# Perfetto UI with Backend Trace File Server - Integration Guide

## Overview

The Perfetto UI development environment now supports seamless integration with a backend trace file server. This integration allows you to browse and open trace files from a remote server directly from the UI's home page.

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Perfetto UI Development                  │
│                                                              │
│  ┌──────────────┐      ┌──────────────┐                    │
│  │   UI Server  │      │  Trace File  │                    │
│  │  (HTTP 10000)│◄─────►│   Server     │                    │
│  └──────────────┘      │  (HTTP 9002) │                    │
│                        │  (WS   9003) │                    │
│                        └──────┬───────┘                    │
│                               │                            │
│                               ▼                            │
│                        ┌──────────────┐                    │
│                        │ File System  │                    │
│                        │   Monitor    │                    │
│                        └──────────────┘                    │
│                                                              │
│  Access UI at: http://127.0.0.1:10000                       │
│  "Open Server Trace File" button connects to backend      │
└─────────────────────────────────────────────────────────────┘
```

## Quick Start

### Option 1: Start with Backend Server (Recommended)

```bash
# Start both UI and backend trace file server
./ui/run-dev-server-with-backend --with-server
```

This will:
- Start the UI dev server on port 10000
- Start the backend trace file server on ports 9002 (HTTP) and 9003 (WebSocket)
- Watch the repository root for trace files
- Enable the "Open Server Trace File" button in the UI

### Option 2: Start with Custom Configuration

```bash
# Watch a specific directory for traces
./ui/run-dev-server-with-backend --with-server --server-dir ~/traces

# Use custom ports
./ui/run-dev-server-with-backend --with-server --server-port 9002 --server-ws-port 9003

# Combine options
./ui/run-dev-server-with-backend --with-server --server-dir ~/traces --server-port 9002
```

### Option 3: Start Only UI Server

```bash
# Start UI server without backend (original behavior)
./ui/run-dev-server-with-backend

# Or use the original script
./ui/run-dev-server
```

## Using the UI

### Opening a Trace File from Server

1. Open the UI in your browser: http://127.0.0.1:10000
2. Click the **"Open Server Trace File"** button on the home page
3. A dialog will appear showing available trace files from the server
4. Select a file and click "Open Trace File"
5. The trace will be loaded and analyzed automatically

### Server Trace Dialog Features

- **Real-time File List**: Automatically updates when files are added/removed
- **Connection Status**: Shows if connected to backend server (green = connected)
- **File Information**: Displays file size and last modified time
- **Reconnect**: Automatically reconnects if connection is lost

## File Type Support

The backend server monitors for these trace file types:

- `.pftrace` - Perfetto trace files
- `.systrace` - Systrace output
- `.trace` - General trace files
- `.json` - JSON format traces
- `.ctrace` - Chrome trace format
- `.gz` - Gzip compressed traces
- `.zip` - Zip archives containing traces

## Technical Details

### Starting the Servers

#### Using run-dev-server-with-backend (Recommended)

```bash
# Start both servers
./ui/run-dev-server-with-backend --with-server
```

This script:
1. Checks prerequisites (Node.js version, trace_processor binary, dependencies)
2. Starts the backend trace file server
3. Starts the UI dev server
4. Handles graceful shutdown

#### Using build_with_server.js Directly

```bash
cd ui
node build_with_server.js --serve --watch --with-server
```

#### Manual Start (Development)

```bash
# Terminal 1: Start backend server
cd server
npm install  # First time only
node file-server.js --dir ~/traces

# Terminal 2: Start UI server
./ui/run-dev-server
```

### Backend Server API

The backend server provides both HTTP and WebSocket APIs:

#### HTTP API (Port 9002)

- `GET /files` - Get list of available trace files
- `POST /open` - Open a trace file and get the trace_processor HTTP endpoint

#### WebSocket API (Port 9003)

Messages:
- `{"type": "fileList", "data": [...]}` - File list update
- `{"type": "fileOpened", "traceProcessorPort": <port>}` - File opened successfully
- `{"type": "error", "message": "..."}` - Error occurred

### Frontend Integration

The UI includes a new dialog component:

- **File**: `ui/src/frontend/server_trace_dialog.ts`
- **Style**: `ui/src/frontend/server_trace_dialog.scss`
- **Entry Point**: Modified `ui/src/frontend/home_page.ts` to add "Open Server Trace File" button

## Configuration

### Server Options

| Option | Default | Description |
|--------|---------|-------------|
| `--with-server` | `false` | Enable backend trace file server |
| `--server-dir` | Repository root | Directory to watch for trace files |
| `--server-port` | `9002` | Backend HTTP API port |
| `--server-ws-port` | `9003` | Backend WebSocket port |

### UI Server Options

| Option | Default | Description |
|--------|---------|-------------|
| `--serve` | `false` | Start HTTP server |
| `--serve-port` | `10000` | UI HTTP server port |
| `--serve-host` | `127.0.0.1` | UI HTTP server bind address |
| `--watch` | `false` | Enable watch mode for live reload |

## Troubleshooting

### "Open Server Trace File" Button Not Visible

If the button doesn't appear on the home page:
1. Check that the backend server is running (look for `[Trace File Server]` messages)
2. Open browser console and check for WebSocket connection errors
3. Ensure ports 9002 and 9003 are not in use by other applications

### WebSocket Connection Failed

Symptoms:
- Connection status shows red/disconnected
- Console shows "WebSocket connection failed"

Solutions:
1. Verify backend server is running: `curl http://127.0.0.1:9002/files`
2. Check port conflicts: `lsof -i :9003`
3. Check firewall settings

### Trace File Not Opening

Symptoms:
- File appears in list but fails to open
- Error message: "Failed to open trace file"

Solutions:
1. Verify `trace_processor_shell` binary exists in build output
2. Check file permissions
3. Ensure file type is supported
4. Check backend server logs for detailed error messages

### Port Already in Use

Symptoms:
- Error: "EADDRINUSE: address already in use"

Solutions:
1. Find process using the port: `lsof -i :9002` or `lsof -i :9003`
2. Kill the process or use different ports:
   ```bash
   ./ui/run-dev-server-with-backend --with-server --server-port 9002 --server-ws-port 9003
   ```

### Dependencies Missing

Symptoms:
- Error: "ws module not installed"
- Error: "Cannot find module 'ws'"

Solution:
```bash
cd server
npm install
```

## Development

### Building trace_processor_shell

The backend server requires `trace_processor_shell` to open and analyze trace files:

```bash
# Configure build
tools/gn args out/linux

# Enable trace processor
# Add this to args:
#   target_os = "linux"
#   is_debug = false

# Build
tools/ninja -C out/linux trace_processor_shell
```

### Testing the Integration

1. Start the servers:
   ```bash
   ./ui/run-dev-server-with-backend --with-server
   ```

2. Create a test trace file:
   ```bash
   # In a separate terminal
   mkdir -p /tmp/test-traces
   echo '{"traceEvents":[]}' > /tmp/test-traces/test.trace
   ```

3. Restart server with test directory:
   ```bash
   # Stop server (Ctrl+C)
   ./ui/run-dev-server-with-backend --with-server --server-dir /tmp/test-traces
   ```

4. Open UI in browser: http://127.0.0.1:10000

5. Click "Open Server Trace File" and verify test.trace appears

### Code Structure

```
ui/
├── build_with_server.js          # Enhanced build script with server integration
├── run-dev-server-with-backend   # Wrapper script for easy startup
└── src/
    └── frontend/
        ├── server_trace_dialog.ts    # Server trace file dialog component
        ├── server_trace_dialog.scss  # Dialog styles
        └── home_page.ts              # Modified to add button

server/
├── file-server.js            # Backend WebSocket/HTTP server
├── package.json              # Node.js dependencies
└── start.sh                  # Standalone server start script
```

## Advanced Usage

### CI/CD Integration

```bash
#!/bin/bash
# Start servers for automated testing
./ui/run-dev-server-with-backend --with-server --server-dir /data/traces &

# Wait for servers to be ready
sleep 5

# Run automated tests
npm test

# Cleanup
pkill -f "node.*file-server"
pkill -f "node.*build"
```

### Multiple Watch Directories

To watch multiple directories, create symbolic links:

```bash
mkdir -p /tmp/traces
ln -s ~/project1/traces /tmp/traces/project1
ln -s ~/project2/traces /tmp/traces/project2

./ui/run-dev-server-with-backend --with-server --server-dir /tmp/traces
```

### Production Deployment

For production use, consider:

1. **Process Management**: Use PM2 or systemd to manage server processes
2. **Security**: Add authentication to the HTTP/WebSocket endpoints
3. **Scaling**: Deploy multiple backend instances behind a load balancer
4. **Monitoring**: Add health checks and metrics collection

Example with PM2:

```javascript
// ecosystem.config.js
module.exports = {
  apps: [{
    name: 'perfetto-backend',
    script: './server/file-server.js',
    args: '--dir /data/traces --port 9002 --ws-port 9003',
    instances: 1,
    autorestart: true,
    watch: false
  }, {
    name: 'perfetto-ui',
    script: './ui/build.js',
    args: '--serve --serve-port 10000',
    instances: 1,
    autorestart: true,
    watch: false
  }]
};
```

## FAQ

**Q: Can I use the backend server without the UI?**
A: Yes, run `cd server && npm install && node file-server.js` directly.

**Q: Can I run multiple instances of the backend server?**
A: Yes, use different ports: `node file-server.js --port 9004 --ws-port 9005`.

**Q: Does the backend server support Windows?**
A: Yes, but you may need to adjust file path separators in the configuration.

**Q: How do I debug issues?**
A: Enable verbose logging by checking the server console output. Add `console.log()` statements in `server/file-server.js` for more details.

**Q: Can I customize the file types that are monitored?**
A: Yes, modify the `fileExtensions` array in `server/file-server.js`.

## References

- Original server implementation: `server/README.md`
- Usage guide: `server/USAGE_GUIDE.md`
- Implementation summary: `server/IMPLEMENTATION_SUMMARY.md`
- Perfetto UI documentation: https://perfetto.dev/docs/quickstart/android-tracing

## Support

For issues or questions:
1. Check the troubleshooting section above
2. Review server logs for detailed error messages
3. Open an issue on the Perfetto GitHub repository
