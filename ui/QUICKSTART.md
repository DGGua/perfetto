# Quick Start Guide - Perfetto UI with Backend Integration

## 🚀 Get Started in 3 Steps

### Step 1: Run Integration Test (Verify Setup)

```bash
./ui/test-integration.sh
```

Expected output: All tests should pass ✓

---

### Step 2: Start the Servers

**Option A: Start both UI and Backend Server** (Recommended)
```bash
./ui/run-dev-server-with-backend --with-server
```

This will start:
- UI Server: http://127.0.0.1:10000
- Backend HTTP API: http://127.0.0.1:9002
- Backend WebSocket: ws://127.0.0.1:9003

**Option B: Start Only UI Server** (No backend)
```bash
./ui/run-dev-server-with-backend
```

**Option C: Start with Custom Configuration**
```bash
# Watch specific directory for traces
./ui/run-dev-server-with-backend --with-server --server-dir ~/my-traces

# Use custom ports
./ui/run-dev-server-with-backend --with-server --server-port 9002 --server-ws-port 9003
```

---

### Step 3: Open the UI in Browser

1. Open your browser to: **http://127.0.0.1:10000**
2. You'll see the Perfetto UI home page
3. Click the **"Open Server Trace File"** button
4. A dialog will appear showing available trace files from the server
5. Select a file and click "Open Trace File"

That's it! 🎉

---

## 📁 Supported Trace File Types

The backend server automatically monitors for these file types:

- `.pftrace` - Perfetto trace files
- `.systrace` - Systrace output
- `.trace` - General trace files
- `.json` - JSON format traces
- `.ctrace` - Chrome trace format
- `.gz` - Gzip compressed traces
- `.zip` - Zip archives containing traces

---

## 🛠️ Common Commands

```bash
# Check if everything is set up correctly
./ui/test-integration.sh

# Start servers with verbose output
./ui/run-dev-server-with-backend --with-server --verbose

# Start servers watching current directory only
./ui/run-dev-server-with-backend --with-server --server-dir .

# View server options
./ui/run-dev-server-with-backend --help

# Start backend server standalone
cd server
npm install  # First time only
node file-server.js
```

---

## 🎯 What Happens Behind the Scenes

When you run `./ui/run-dev-server-with-backend --with-server`:

1. **Prerequisites Check**: Verifies Node.js version, trace_processor binary, and dependencies
2. **Backend Server Start**: Starts the trace file server monitoring your directory
3. **UI Server Start**: Launches the Perfetto UI development server
4. **Ready**: Both servers are ready to serve your trace files!

---

## 📊 Server Ports

| Service | Port | Protocol | Description |
|---------|------|----------|-------------|
| UI Dev Server | 10000 | HTTP | Main UI interface |
| Backend HTTP API | 9002 | HTTP | REST API for file operations |
| Backend WebSocket | 9003 | WebSocket | Real-time file updates |
| Trace Processor | Dynamic | HTTP | Per-trace analysis (auto-assigned) |

---

## 🐛 Troubleshooting

### "Open Server Trace File" button not visible?

- Make sure you started with `--with-server` flag
- Check the terminal output for server startup messages
- Look for `[Trace File Server]` messages

### Connection status shows red/disconnected?

- Verify backend server is running: `curl http://127.0.0.1:9002/files`
- Check if ports are available: `lsof -i :9002`, `lsof -i :9003`
- Restart the servers

### Files not appearing in the list?

- Verify you're watching the correct directory
- Check file extension is supported
- Ensure files have read permissions
- Add new files to the watched directory and wait a few seconds for auto-refresh

### Port already in use?

```bash
# Find what's using the port
lsof -i :9002
lsof -i :9003
lsof -i :10000

# Kill the process or use different ports
./ui/run-dev-server-with-backend --with-server --server-port 9004 --server-ws-port 9005
```

---

## 📚 More Documentation

- **Integration Guide**: `ui/BACKEND_INTEGRATION.md` - Detailed technical documentation
- **Server Documentation**: `server/README.md` - Backend server architecture
- **Usage Guide**: `server/USAGE_GUIDE.md` - User guide with examples
- **Implementation**: `server/IMPLEMENTATION_SUMMARY.md` - Implementation details

---

## 💡 Tips

1. **First Time Setup**: Run `./ui/test-integration.sh` to verify everything is installed
2. **Development**: The servers support hot-reload, so you can make changes and refresh
3. **File Monitoring**: The backend automatically detects new/modified trace files
4. **Clean Shutdown**: Press `Ctrl+C` to gracefully stop both servers
5. **Performance**: For large trace directories, consider using a dedicated watch directory

---

## 🎓 Example Workflow

```bash
# 1. Verify setup
./ui/test-integration.sh

# 2. Create a test trace directory
mkdir -p ~/traces

# 3. Start servers watching your traces
./ui/run-dev-server-with-backend --with-server --server-dir ~/traces

# 4. In another terminal, add some traces
cp your-trace-file.pftrace ~/traces/

# 5. Open http://127.0.0.1:10000 in browser
# 6. Click "Open Server Trace File" and select your trace
```

---

## 🌟 Feature Checklist

✅ Backend WebSocket server for real-time file updates  
✅ HTTP REST API for file operations  
✅ Automatic file system monitoring  
✅ UI dialog component with Mithril.js  
✅ Integration with existing home page  
✅ Support for multiple trace file formats  
✅ Automatic trace_processor management  
✅ Graceful shutdown handling  
✅ Comprehensive error handling  
✅ Complete documentation  

---

## 📞 Getting Help

If you encounter issues:

1. Check the **Troubleshooting** section above
2. Review server logs in the terminal
3. Check browser console for JavaScript errors
4. Refer to `ui/BACKEND_INTEGRATION.md` for detailed debugging
5. Open an issue on the Perfetto GitHub repository

---

## 🎉 You're Ready!

You now have a fully functional Perfetto UI development environment with integrated backend trace file server. Enjoy analyzing your traces! 🚀
