#!/usr/bin/env node
// Copyright (C) 2024 The Android Open Source Project
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//      http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

'use strict';

const fs = require('fs');
const path = require('path');
const WebSocket = require('ws');
const http = require('http');
const { spawn } = require('child_process');

class TraceFileServer {
  constructor(options = {}) {
    this.watchDir = options.watchDir || process.cwd();
    this.port = options.port || 9002;
    this.wsPort = options.wsPort || 9003;
    this.clients = new Set();
    this.traceProcessorInstances = new Map();
    
    console.log(`[TraceFileServer] Starting server...`);
    console.log(`[TraceFileServer] Watching directory: ${this.watchDir}`);
    console.log(`[TraceFileServer] HTTP API port: ${this.port}`);
    console.log(`[TraceFileServer] WebSocket port: ${this.wsPort}`);
  }

  start() {
    // Start HTTP server for REST API
    this.httpServer = http.createServer((req, res) => {
      this.handleHttpRequest(req, res);
    });
    
    this.httpServer.listen(this.port, () => {
      console.log(`[TraceFileServer] HTTP server listening on port ${this.port}`);
    });

    // Start WebSocket server
    this.wsServer = new WebSocket.Server({ port: this.wsPort });
    
    this.wsServer.on('connection', (ws) => {
      const clientId = `ws-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
      console.log(`\n[TraceFileServer] ✓ New WebSocket client connected (ID: ${clientId})`);
      console.log(`[TraceFileServer] Total connected clients: ${this.clients.size + 1}`);
      this.clients.add(ws);
      
      // Send initial file list asynchronously to avoid blocking
      setImmediate(() => {
        try {
          console.log(`[TraceFileServer] Sending initial file list to client ${clientId}...`);
          this.sendFileList(ws);
        } catch (error) {
          console.error(`[TraceFileServer] Error sending initial file list to ${clientId}:`, error);
          ws.send(JSON.stringify({
            type: 'error',
            error: 'Failed to send file list',
            details: error.message
          })).catch(err => {
            console.error(`[TraceFileServer] Error sending error message to ${clientId}:`, err);
          });
        }
      });
      
      ws.on('message', (data) => {
        this.handleWebSocketMessage(ws, data, clientId);
      });
      
      ws.on('close', () => {
        console.log(`[TraceFileServer] ✗ WebSocket client disconnected (ID: ${clientId})`);
        console.log(`[TraceFileServer] Total connected clients: ${this.clients.size - 1}`);
        this.clients.delete(ws);
        this.cleanupClientResources(ws);
      });
      
      ws.on('error', (error) => {
        console.error(`[TraceFileServer] ✗ WebSocket error for ${clientId}:`, error.message);
        this.clients.delete(ws);
        this.cleanupClientResources(ws);
      });
    });

    // Watch directory for changes
    this.watchDirectory();
    
    console.log('\n[TraceFileServer] ✓ Server started successfully');
    console.log(`[TraceFileServer] Listening on ws://127.0.0.1:${this.wsPort} and http://127.0.0.1:${this.port}`);
    console.log(`[TraceFileServer] Watching directory: ${this.watchDir}\n`);
  }

  handleHttpRequest(req, res) {
    const url = new URL(req.url, `http://${req.headers.host}`);
    
    // Enable CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    
    if (req.method === 'OPTIONS') {
      res.writeHead(200);
      res.end();
      return;
    }
    
    if (url.pathname === '/api/files' && req.method === 'GET') {
      this.handleGetFiles(res);
    } else if (url.pathname === '/api/open' && req.method === 'POST') {
      this.handleOpenFile(req, res);
    } else if (url.pathname === '/api/status' && req.method === 'GET') {
      this.handleGetStatus(res);
    } else {
      res.writeHead(404);
      res.end(JSON.stringify({ error: 'Not found' }));
    }
  }

  handleGetFiles(res) {
    try {
      const files = this.scanDirectory(this.watchDir);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ files }));
    } catch (error) {
      console.error('[TraceFileServer] Error scanning directory:', error);
      res.writeHead(500);
      res.end(JSON.stringify({ error: 'Internal server error' }));
    }
  }

  handleOpenFile(req, res) {
    let body = '';
    req.on('data', chunk => {
      body += chunk.toString();
    });
    
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        const { filePath, clientId } = data;
        
        if (!filePath || !clientId) {
          res.writeHead(400);
          res.end(JSON.stringify({ error: 'Missing filePath or clientId' }));
          return;
        }
        
        this.openFileForClient(clientId, filePath, res);
      } catch (error) {
        console.error('[TraceFileServer] Error parsing request:', error);
        res.writeHead(400);
        res.end(JSON.stringify({ error: 'Invalid JSON' }));
      }
    });
  }

  handleGetStatus(res) {
    const status = {
      watching: this.watchDir,
      connectedClients: this.clients.size,
      activeTraces: this.traceProcessorInstances.size
    };
    
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(status));
  }

  handleWebSocketMessage(ws, data, clientId) {
    try {
      const message = JSON.parse(data.toString());
      console.log(`[TraceFileServer] ← Received message from ${clientId}: ${message.type}`);
      
      switch (message.type) {
        case 'getFiles':
          console.log(`[TraceFileServer] Sending file list to ${clientId}...`);
          this.sendFileList(ws);
          break;
          
        case 'openFile':
          this.handleClientOpenFile(ws, message);
          break;
          
        case 'closeFile':
          this.handleClientCloseFile(ws, message);
          break;
          
        default:
          console.warn('[TraceFileServer] Unknown message type:', message.type);
      }
    } catch (error) {
      console.error('[TraceFileServer] Error handling WebSocket message:', error);
      ws.send(JSON.stringify({
        type: 'error',
        error: 'Invalid message format'
      }));
    }
  }

  scanDirectory(dir, baseDir = dir) {
    const results = [];
    
    try {
      const items = fs.readdirSync(dir);
      
      for (const item of items) {
        const fullPath = path.join(dir, item);
        const relativePath = path.relative(baseDir, fullPath);
        
        try {
          const stats = fs.statSync(fullPath);
          
          if (stats.isDirectory()) {
            // Recursively scan subdirectories
            const subFiles = this.scanDirectory(fullPath, baseDir);
            results.push(...subFiles);
          } else if (stats.isFile()) {
            // Check if it's a trace file
            if (this.isTraceFile(item)) {
              results.push({
                name: item,
                path: relativePath,
                fullPath: fullPath,
                size: stats.size,
                modified: stats.mtime,
                type: this.getTraceFileType(item)
              });
            }
          }
        } catch (error) {
          console.warn(`[TraceFileServer] Error accessing ${fullPath}:`, error.message);
        }
      }
    } catch (error) {
      console.error(`[TraceFileServer] Error reading directory ${dir}:`, error.message);
    }
    
    return results;
  }

  isTraceFile(filename) {
    const traceExtensions = [
      '.pftrace',      // Perfetto native format
      '.systrace',     // Android systrace
      '.trace',        // Generic trace
      '.json',         // Chrome trace format
      '.ctrace',       // Compressed trace
      '.gz',           // Gzipped trace
      '.zip'           // Zipped trace
    ];
    
    return traceExtensions.some(ext => 
      filename.toLowerCase().endsWith(ext)
    );
  }

  getTraceFileType(filename) {
    const ext = path.extname(filename).toLowerCase();
    const types = {
      '.pftrace': 'perfetto',
      '.systrace': 'systrace', 
      '.trace': 'generic',
      '.json': 'chrome',
      '.ctrace': 'compressed',
      '.gz': 'gzipped',
      '.zip': 'zipped'
    };
    
    return types[ext] || 'unknown';
  }

  sendFileList(ws) {
    // WebSocket.OPEN = 1 in the 'ws' library
    if (ws.readyState !== 1) { // 1 = OPEN
      console.log(`[TraceFileServer] ⚠️  WebSocket not open (readyState=${ws.readyState}), skipping sendFileList`);
      return;
    }
    
    try {
      console.log('[TraceFileServer] Scanning directory for files...');
      const files = this.scanDirectory(this.watchDir);
      console.log(`[TraceFileServer] ✓ Scanned ${files.length} files`);
      
      const message = JSON.stringify({
        type: 'fileList',
        files: files
      });
      
      const messageSizeKB = (message.length / 1024).toFixed(2);
      console.log(`[TraceFileServer] → Sending file list (${messageSizeKB} KB, ${files.length} files)...`);
      ws.send(message, (error) => {
        if (error) {
          console.error(`[TraceFileServer] ✗ Error sending file list: ${error.message}`);
        } else {
          console.log(`[TraceFileServer] ✓ File list sent successfully (${messageSizeKB} KB)`);
        }
      });
    } catch (error) {
      console.error('[TraceFileServer] Error in sendFileList:', error);
      try {
        ws.send(JSON.stringify({
          type: 'error',
          error: 'Failed to send file list',
          details: error.message
        }));
      } catch (sendError) {
        console.error('[TraceFileServer] Error sending error message:', sendError);
      }
    }
  }

  handleClientOpenFile(ws, message) {
    const { filePath, clientId } = message;
    
    if (!filePath || !clientId) {
      ws.send(JSON.stringify({
        type: 'error',
        error: 'Missing filePath or clientId'
      }));
      return;
    }
    
    this.openFileForClient(clientId, filePath, null, ws);
  }

  handleClientCloseFile(ws, message) {
    const { clientId } = message;
    
    if (clientId && this.traceProcessorInstances.has(clientId)) {
      const instance = this.traceProcessorInstances.get(clientId);
      if (instance.process) {
        instance.process.kill();
      }
      this.traceProcessorInstances.delete(clientId);
      
      ws.send(JSON.stringify({
        type: 'fileClosed',
        clientId: clientId
      }));
    }
  }

  openFileForClient(clientId, filePath, httpRes = null, ws = null) {
    const fullPath = path.resolve(this.watchDir, filePath);
    
    // Security check: ensure file is within watch directory
    if (!fullPath.startsWith(path.resolve(this.watchDir))) {
      const error = 'Access denied: file outside watch directory';
      console.error(`[TraceFileServer] ${error}`);
      
      if (httpRes) {
        httpRes.writeHead(403);
        httpRes.end(JSON.stringify({ error }));
      } else if (ws) {
        ws.send(JSON.stringify({ type: 'error', error }));
      }
      return;
    }
    
    // Check if file exists
    if (!fs.existsSync(fullPath)) {
      const error = `File not found: ${filePath}`;
      console.error(`[TraceFileServer] ${error}`);
      
      if (httpRes) {
        httpRes.writeHead(404);
        httpRes.end(JSON.stringify({ error }));
      } else if (ws) {
        ws.send(JSON.stringify({ type: 'error', error }));
      }
      return;
    }
    
    console.log(`[TraceFileServer] Opening file for client ${clientId}: ${fullPath}`);
    
    // Kill existing trace processor instance for this client
    if (this.traceProcessorInstances.has(clientId)) {
      const existing = this.traceProcessorInstances.get(clientId);
      if (existing.process) {
        existing.process.kill();
      }
    }
    
    // Start trace processor with the file
    try {
      const traceProcessorPath = this.findTraceProcessor();
      if (!traceProcessorPath) {
        throw new Error('trace_processor not found. Please build the project first.');
      }
      
      const args = ['--httpd', fullPath];
      console.log(`[TraceFileServer] Starting trace processor: ${traceProcessorPath} ${args.join(' ')}`);
      
      const process = spawn(traceProcessorPath, args, {
        stdio: ['ignore', 'pipe', 'pipe']
      });
      
      let stdout = '';
      let stderr = '';
      
      process.stdout.on('data', (data) => {
        stdout += data.toString();
        console.log(`[TraceProcessor] ${data.toString().trim()}`);
      });
      
      process.stderr.on('data', (data) => {
        stderr += data.toString();
        console.error(`[TraceProcessor] ${data.toString().trim()}`);
      });
      
      process.on('error', (error) => {
        console.error(`[TraceFileServer] Failed to start trace processor:`, error);
        
        if (httpRes) {
          httpRes.writeHead(500);
          httpRes.end(JSON.stringify({ error: 'Failed to start trace processor' }));
        } else if (ws) {
          ws.send(JSON.stringify({
            type: 'error',
            error: 'Failed to start trace processor',
            details: error.message
          }));
        }
      });
      
      process.on('exit', (code, signal) => {
        console.log(`[TraceFileServer] Trace processor exited with code ${code}, signal ${signal}`);
        this.traceProcessorInstances.delete(clientId);
      });
      
      // Store the process instance
      this.traceProcessorInstances.set(clientId, {
        process: process,
        filePath: fullPath,
        startTime: Date.now()
      });
      
      // Wait a bit for trace processor to start, then notify client
      setTimeout(() => {
        const response = {
          type: 'fileOpened',
          clientId: clientId,
          filePath: filePath,
          traceProcessorUrl: `http://127.0.0.1:9001`,
          status: 'started'
        };
        
        if (httpRes) {
          httpRes.writeHead(200, { 'Content-Type': 'application/json' });
          httpRes.end(JSON.stringify(response));
        } else if (ws) {
          ws.send(JSON.stringify(response));
        }
        
        // Broadcast to all clients that a file was opened
        this.broadcastFileUpdate(clientId, filePath, 'opened');
        
      }, 2000); // Give trace processor time to start
      
    } catch (error) {
      console.error(`[TraceFileServer] Error opening file:`, error);
      
      if (httpRes) {
        httpRes.writeHead(500);
        httpRes.end(JSON.stringify({ error: error.message }));
      } else if (ws) {
        ws.send(JSON.stringify({
          type: 'error',
          error: error.message
        }));
      }
    }
  }

  findTraceProcessor() {
    // Try to find trace_processor in common locations
    const possiblePaths = [
      path.join(__dirname, '../../out/linux/trace_processor_shell'),
      path.join(__dirname, '../../out/android/trace_processor_shell'),
      path.join(__dirname, '../../out/mac/trace_processor_shell'),
      path.join(__dirname, '../../out/win/trace_processor_shell.exe'),
      'trace_processor', // In PATH
      'trace_processor_shell' // In PATH
    ];
    
    for (const tryPath of possiblePaths) {
      if (fs.existsSync(tryPath)) {
        return tryPath;
      }
    }
    
    return null;
  }

  watchDirectory() {
    console.log(`[TraceFileServer] Starting directory watcher for: ${this.watchDir}`);
    
    try {
      this.watcher = fs.watch(this.watchDir, { recursive: true }, (eventType, filename) => {
        if (filename && this.isTraceFile(filename)) {
          console.log(`[TraceFileServer] File system event: ${eventType} - ${filename}`);
          
          // Debounce file system events
          if (this.fileChangeTimeout) {
            clearTimeout(this.fileChangeTimeout);
          }
          
          this.fileChangeTimeout = setTimeout(() => {
            this.broadcastFileUpdate(null, filename, eventType);
          }, 500);
        }
      });
      
      console.log('[TraceFileServer] Directory watcher started');
    } catch (error) {
      console.error('[TraceFileServer] Error starting directory watcher:', error);
    }
  }

  broadcastFileUpdate(clientId, filePath, eventType) {
    const message = {
      type: 'fileUpdate',
      clientId: clientId,
      filePath: filePath,
      event: eventType,
      timestamp: Date.now()
    };
    
    this.clients.forEach(client => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(JSON.stringify(message));
      }
    });
  }

  cleanupClientResources(ws) {
    // Find and cleanup any trace processor instances for this client
    for (const [clientId, instance] of this.traceProcessorInstances.entries()) {
      if (instance.process) {
        instance.process.kill();
      }
    }
  }

  stop() {
    console.log('[TraceFileServer] Stopping server...');
    
    // Cleanup all trace processor instances
    for (const instance of this.traceProcessorInstances.values()) {
      if (instance.process) {
        instance.process.kill();
      }
    }
    
    // Close all WebSocket connections
    this.clients.forEach(client => {
      client.close();
    });
    
    // Stop servers
    if (this.httpServer) {
      this.httpServer.close();
    }
    
    if (this.wsServer) {
      this.wsServer.close();
    }
    
    if (this.watcher) {
      this.watcher.close();
    }
    
    console.log('[TraceFileServer] Server stopped');
  }
}

// Command line interface
if (require.main === module) {
  const args = process.argv.slice(2);
  const options = {};
  
  // Parse command line arguments
  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--dir':
      case '-d':
        options.watchDir = args[++i];
        break;
      case '--port':
      case '-p':
        options.port = parseInt(args[++i]);
        break;
      case '--ws-port':
      case '-w':
        options.wsPort = parseInt(args[++i]);
        break;
      case '--help':
      case '-h':
        console.log(`
Trace File Server for Perfetto UI

Usage: node file-server.js [options]

Options:
  -d, --dir <directory>     Directory to watch for trace files (default: current directory)
  -p, --port <port>         HTTP API port (default: 9002)
  -w, --ws-port <port>      WebSocket port (default: 9003)
  -h, --help               Show this help message

Examples:
  node file-server.js
  node file-server.js --dir /path/to/traces --port 8080
  node file-server.js -d ~/traces -p 9002 -w 9003
`);
        process.exit(0);
        break;
      default:
        console.error(`Unknown option: ${args[i]}`);
        process.exit(1);
    }
  }
  
  const server = new TraceFileServer(options);
  server.start();
  
  // Handle graceful shutdown
  process.on('SIGINT', () => {
    console.log('\n[TraceFileServer] Received SIGINT, shutting down gracefully...');
    server.stop();
    process.exit(0);
  });
  
  process.on('SIGTERM', () => {
    console.log('\n[TraceFileServer] Received SIGTERM, shutting down gracefully...');
    server.stop();
    process.exit(0);
  });
}

module.exports = TraceFileServer;