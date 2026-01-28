# Perfetto UI with Backend Trace File Server

## What's New

The Perfetto UI development environment now includes seamless integration with a backend trace file server. This feature allows you to browse and open trace files from a server-side directory directly from the UI's home page.

## Quick Start

### 1. Verify Setup

```bash
./ui/test-integration.sh
```

All tests should pass ✓

### 2. Start the Servers

```bash
# Start both UI and backend server
./ui/run-dev-server-with-backend --with-server
```

### 3. Open in Browser

Navigate to **http://127.0.0.1:10000**

Click the **"Open Server Trace File"** button to browse and open trace files from the server.

## Features

- **Real-time File Monitoring**: Automatically detects new/modified trace files
- **WebSocket Communication**: Live updates without page refresh
- **Multiple File Formats**: Supports .pftrace, .systrace, .json, .ctrace, .gz, .zip
- **Automatic Trace Processing**: Spawns trace_processor instances on demand
- **Seamless UI Integration**: Native dialog component with connection status
- **Easy Configuration**: Command-line options for ports and directories

## Documentation

- **Quick Start**: `ui/QUICKSTART.md` - Get started in 3 steps
- **Integration Guide**: `ui/BACKEND_INTEGRATION.md` - Detailed technical documentation
- **Server Documentation**: `server/README.md` - Backend architecture and API
- **Usage Guide**: `server/USAGE_GUIDE.md` - Examples and best practices
- **Implementation**: `server/IMPLEMENTATION_SUMMARY.md` - Development details

## Command Reference

```bash
# Start both servers
./ui/run-dev-server-with-backend --with-server

# Start with custom watch directory
./ui/run-dev-server-with-backend --with-server --server-dir ~/traces

# Start with custom ports
./ui/run-dev-server-with-backend --with-server --server-port 9002 --server-ws-port 9003

# Start only UI server (no backend)
./ui/run-dev-server-with-backend

# View all options
./ui/run-dev-server-with-backend --help
```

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
└─────────────────────────────────────────────────────────────┘
```

## File Structure

```
perfetto/
├── ui/
│   ├── build_with_server.js          # Enhanced build script
│   ├── run-dev-server-with-backend   # Start script
│   ├── test-integration.sh           # Integration test
│   ├── QUICKSTART.md                 # Quick start guide
│   ├── BACKEND_INTEGRATION.md        # Detailed integration guide
│   └── src/frontend/
│       ├── server_trace_dialog.ts    # UI dialog component
│       ├── server_trace_dialog.scss  # Dialog styles
│       └── home_page.ts              # Modified home page
│
└── server/
    ├── file-server.js                # Backend server (965 lines)
    ├── package.json                  # Node.js dependencies
    ├── start.sh                      # Standalone start script
    ├── README.md                     # Technical docs
    ├── USAGE_GUIDE.md                # User guide
    └── IMPLEMENTATION_SUMMARY.md     # Implementation details
```

## Usage Example

```bash
# 1. Create a trace directory
mkdir -p ~/traces

# 2. Copy some trace files
cp my-trace.pftrace ~/traces/

# 3. Start servers
./ui/run-dev-server-with-backend --with-server --server-dir ~/traces

# 4. Open http://127.0.0.1:10000 in browser

# 5. Click "Open Server Trace File" button
# 6. Select your trace file
# 7. Trace loads automatically!
```

## Troubleshooting

### Connection Issues
- Verify servers are running: Check terminal for `[Trace File Server]` messages
- Test HTTP API: `curl http://127.0.0.1:9002/files`
- Check port conflicts: `lsof -i :9002`, `lsof -i :9003`

### File Not Appearing
- Verify directory is being watched
- Check file extension is supported
- Ensure file has read permissions

### Button Not Visible
- Ensure you started with `--with-server` flag
- Check browser console for errors
- Verify WebSocket connection to ws://127.0.0.1:9003

## Advanced Usage

### Running Backend Server Standalone
```bash
cd server
npm install
node file-server.js --dir ~/traces --port 9002 --ws-port 9003
```

### CI/CD Integration
```bash
#!/bin/bash
./ui/run-dev-server-with-backend --with-server &
sleep 5
npm test
pkill -f "node.*file-server"
pkill -f "node.*build"
```

### Production Deployment
Consider using PM2 or systemd for process management. See `ui/BACKEND_INTEGRATION.md` for details.

## Requirements

- Node.js 14+
- trace_processor_shell binary (built with `tools/ninja -C out/linux trace_processor_shell`)
- npm dependencies (installed via `cd server && npm install`)

## Support

For detailed documentation:
- **Quick Start**: `ui/QUICKSTART.md`
- **Integration**: `ui/BACKEND_INTEGRATION.md`
- **Server**: `server/README.md`

For issues:
1. Run `./ui/test-integration.sh` to verify setup
2. Check terminal logs for errors
3. Review troubleshooting sections in documentation
4. Open an issue on Perfetto GitHub repository

## Status

✅ Backend server implementation complete  
✅ Frontend UI integration complete  
✅ Documentation complete  
✅ Integration testing passing  
✅ Ready for use! 🎉

---

**Note**: This is an enhancement to the existing Perfetto UI development environment. You can continue to use `./ui/run-dev-server` without the backend integration if desired.
