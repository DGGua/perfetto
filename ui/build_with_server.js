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

/**
 * Enhanced build script that integrates trace file server with UI dev server.
 * This script wraps the original build.js and adds support for starting the
 * backend trace file server alongside the UI.
 */

'use strict';

const {spawn} = require('child_process');
const path = require('path');
const fs = require('fs');

// Configuration for the trace file server
const TRACE_FILE_SERVER_CONFIG = {
  enabled: false,
  port: 9002,
  wsPort: 9003,
  watchDir: process.cwd(),
  process: null,
};

// Parse command line arguments to check for --with-server flag
/**
 * Parse command-line arguments for server configuration.
 * @param {string[]} args - Command line arguments to parse
 */
function parseArgs(args) {
  for (let i = 0; i < args.length; i++) {
    switch (args[i]) {
      case '--with-server':
      case '--start-server':
        TRACE_FILE_SERVER_CONFIG.enabled = true;
        break;

      case '--server-port':
        if (i + 1 < args.length) {
          TRACE_FILE_SERVER_CONFIG.port = parseInt(args[++i]);
        }
        break;

      case '--server-ws-port':
        if (i + 1 < args.length) {
          TRACE_FILE_SERVER_CONFIG.wsPort = parseInt(args[++i]);
        }
        break;

      case '--server-dir':
        if (i + 1 < args.length) {
          TRACE_FILE_SERVER_CONFIG.watchDir = path.resolve(args[++i]);
        }
        break;

      case '--help':
      case '-h':
        console.log(`
Enhanced Perfetto UI Build Script with Trace File Server Integration

Usage: node build_with_server.js [build_options] [server_options]

Build options (passed to original build.js):
  --out <dir>              Output directory
  --watch, -w               Watch mode for live reload
  --serve, -s               Start UI HTTP server
  --serve-host <host>        HTTP server bind host
  --serve-port <port>        HTTP server bind port (default: 10000)
  --minify-js                Minify JavaScript
  --verbose, -v             Verbose output
  --debug, -d                Debug mode

Server options (for trace file server):
  --with-server              Start trace file server alongside UI
  --server-port <port>      Backend HTTP port (default: 9002)
  --server-ws-port <port>    Backend WebSocket port (default: 9003)
  --server-dir <dir>         Directory to watch (default: current dir)
  --help, -h                Show this help message

Examples:
  # Start only UI server (default behavior)
  node build_with_server.js --serve --watch
  
  # Start both UI server and trace file server
  node build_with_server.js --serve --watch --with-server
  
  # Start with custom configuration
  node build_with_server.js --serve --watch --with-server \\
    --server-dir ~/traces --server-port 9002
  
  # Start only trace file server
  node build_with_server.js --with-server --server-dir ~/traces
`);
        process.exit(0);
        break;
    }
  }
}

// Start the trace file server
/**
 * Start the trace file server backend process.
 * @returns {boolean} True if server started successfully
 */
function startTraceFileServer() {
  console.log('[Trace File Server] Starting backend server...');
  console.log(
      '[Trace File Server] Watching directory: ' +
        `${TRACE_FILE_SERVER_CONFIG.watchDir}`,
  );
  console.log(
      '[Trace File Server] HTTP API on port: ' +
        `${TRACE_FILE_SERVER_CONFIG.port}`,
  );
  console.log(
      '[Trace File Server] WebSocket on port: ' +
        `${TRACE_FILE_SERVER_CONFIG.wsPort}`,
  );

  const serverScript = path.join(__dirname, '../server/file-server.js');

  // Check if server script exists
  if (!fs.existsSync(serverScript)) {
    console.error(
        '[Trace File Server] Error: server script not found at ' +
          `${serverScript}`,
    );
    console.error(
        '[Trace File Server] Please ensure the server directory exists ' +
          'and file-server.js is present',
    );
    return false;
  }

  // Check if ws module is installed
  const wsModulePath = path.join(__dirname, '../server/node_modules/ws');
  if (!fs.existsSync(wsModulePath)) {
    console.error('[Trace File Server] Error: ws module not installed');
    console.error('[Trace File Server] Run: cd server && npm install');
    return false;
  }

  const args = [
    '--dir',
    TRACE_FILE_SERVER_CONFIG.watchDir,
    '--port',
    TRACE_FILE_SERVER_CONFIG.port.toString(),
    '--ws-port',
    TRACE_FILE_SERVER_CONFIG.wsPort.toString(),
  ];

  TRACE_FILE_SERVER_CONFIG.process = spawn('node', [serverScript, ...args], {
    cwd: path.join(__dirname, '..'),
    stdio: ['ignore', 'inherit', 'inherit'],
  });

  // Handle stdout if it exists (won't exist with 'inherit')
  if (TRACE_FILE_SERVER_CONFIG.process.stdout) {
    TRACE_FILE_SERVER_CONFIG.process.stdout.on('data', (data) => {
      console.log(`[Trace File Server] ${data.toString().trim()}`);
    });
  }

  // Handle stderr if it exists
  if (TRACE_FILE_SERVER_CONFIG.process.stderr) {
    TRACE_FILE_SERVER_CONFIG.process.stderr.on('data', (data) => {
      console.error(`[Trace File Server] ${data.toString().trim()}`);
    });
  }

  TRACE_FILE_SERVER_CONFIG.process.on('error', (error) => {
    console.error('[Trace File Server] Failed to start:', error);
    TRACE_FILE_SERVER_CONFIG.process = null;
  });

  TRACE_FILE_SERVER_CONFIG.process.on('exit', (code, signal) => {
    console.log(
        `[Trace File Server] Exited with code ${code}, signal ${signal}`,
    );
    TRACE_FILE_SERVER_CONFIG.process = null;
  });

  console.log('[Trace File Server] ✓ Server started successfully');
  return true;
}

// Stop the trace file server
/**
 *
 */
function stopTraceFileServer() {
  if (TRACE_FILE_SERVER_CONFIG.process) {
    console.log('[Trace File Server] Stopping...');
    TRACE_FILE_SERVER_CONFIG.process.kill('SIGTERM');
    TRACE_FILE_SERVER_CONFIG.process = null;
    console.log('[Trace File Server] ✓ Stopped');
  }
}

// Main execution
/**
 *
 */
async function main() {
  console.log('='.repeat(70));
  console.log('  Perfetto UI Build Script with Trace File Server Integration');
  console.log('='.repeat(70));
  console.log('');

  // Parse command line arguments
  parseArgs(process.argv.slice(2));

  // Show server status
  if (TRACE_FILE_SERVER_CONFIG.enabled) {
    console.log(`\n✓ Trace File Server: ENABLED`);
    console.log(`  Watch Directory: ${TRACE_FILE_SERVER_CONFIG.watchDir}`);
    console.log(`  HTTP Port: ${TRACE_FILE_SERVER_CONFIG.port}`);
    console.log(`  WebSocket Port: ${TRACE_FILE_SERVER_CONFIG.wsPort}`);
  } else {
    console.log(
        `\n  Trace File Server: DISABLED (use --with-server to enable)`,
    );
  }
  console.log('');
  console.log('-'.repeat(70));
  console.log('');

  // Start the trace file server if enabled
  if (TRACE_FILE_SERVER_CONFIG.enabled) {
    const serverStarted = startTraceFileServer();
    if (!serverStarted) {
      console.error(
          '\nFailed to start trace file server. Continuing with UI build...',
      );
      TRACE_FILE_SERVER_CONFIG.enabled = false;
    }
  }

  // Run the original build.js with filtered arguments (remove our custom args)
  const buildScript = path.join(__dirname, 'build.js');

  console.log('[Build System] Starting UI build system...\n');

  // Filter server-related args before passing to original build.js
  const filteredArgs = process.argv.slice(2).filter((arg) => {
    return !(
      arg === '--with-server' ||
      arg.startsWith('--server-port') ||
      arg.startsWith('--server-ws-port') ||
      arg.startsWith('--server-dir')
    );
  });

  // Override process.argv to pass filtered arguments to build.js
  const originalArgv = process.argv;
  process.argv = [process.argv[0], process.argv[1], ...filteredArgs];

  // Import and run the original build script
  require(buildScript);

  // Restore original argv
  process.argv = originalArgv;

  // Handle graceful shutdown
  process.on('SIGINT', () => {
    console.log('\n\nReceived SIGINT, shutting down gracefully...');
    stopTraceFileServer();
    process.exit(0);
  });

  process.on('SIGTERM', () => {
    console.log('\n\nReceived SIGTERM, shutting down gracefully...');
    stopTraceFileServer();
    process.exit(0);
  });
}

// Start the script
if (require.main === module) {
  main().catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
}

module.exports = {
  TRACE_FILE_SERVER_CONFIG,
  startTraceFileServer,
  stopTraceFileServer,
};
