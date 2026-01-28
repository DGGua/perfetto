#!/bin/bash
# Copyright (C) 2024 The Android Open Source Project
#
# Licensed under the Apache License, Version 2.0 (the "License");
# you may not use this file except in compliance with the License.
# You may obtain a copy of the License at
#
#      http://www.apache.org/licenses/LICENSE-2.0
#
# Unless required by applicable law or agreed to in writing, software
# distributed under the License is distributed on an "AS IS" BASIS,
# WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
# See the License for the specific language governing permissions and
# limitations under the License.

# Quick start script for Perfetto Server Trace File feature
# This script starts both the backend server and UI dev server

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Default configuration
TRACE_DIR="${TRACE_DIR:-$(pwd)}"
SERVER_PORT="${SERVER_PORT:-9002}"
WS_PORT="${WS_PORT:-9003}"

# Print colored output
print_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check prerequisites
check_prerequisites() {
    print_info "Checking prerequisites..."
    
    # Check Node.js
    if ! command -v node &> /dev/null; then
        print_error "Node.js is not installed. Please install Node.js >= 14"
        exit 1
    fi
    
    NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$NODE_VERSION" -lt 14 ]; then
        print_error "Node.js version must be >= 14. Current version: $(node -v)"
        exit 1
    fi
    print_success "Node.js version: $(node -v)"
    
    # Check trace_processor
    TRACE_PROCESSOR="./out/linux/trace_processor_shell"
    if [ ! -f "$TRACE_PROCESSOR" ]; then
        print_warning "trace_processor not found at $TRACE_PROCESSOR"
        print_info "Building Perfetto project..."
        tools/gn args out/linux
        tools/ninja -C out/linux trace_processor_shell
        if [ $? -eq 0 ]; then
            print_success "trace_processor built successfully"
        else
            print_error "Failed to build trace_processor"
            exit 1
        fi
    else
        print_success "trace_processor found at $TRACE_PROCESSOR"
    fi
    
    # Check ws package
    if [ ! -d "server/node_modules/ws" ]; then
        print_info "Installing ws package..."
        cd server
        npm install
        cd ..
        print_success "ws package installed"
    fi
}

# Cleanup function
cleanup() {
    print_info "Shutting down..."
    if [ ! -z "$SERVER_PID" ]; then
        kill $SERVER_PID 2>/dev/null || true
    fi
    if [ ! -z "$UI_PID" ]; then
        kill $UI_PID 2>/dev/null || true
    fi
    exit 0
}

# Trap signals for cleanup
trap cleanup SIGINT SIGTERM

# Start servers
start_servers() {
    print_info "Starting Perfetto Server Trace File system..."
    print_info "Monitoring directory: $TRACE_DIR"
    print_info "Server HTTP port: $SERVER_PORT"
    print_info "Server WebSocket port: $WS_PORT"
    
    # Start backend server
    print_info "Starting backend file server..."
    node server/file-server.js --dir "$TRACE_DIR" --port "$SERVER_PORT" --ws-port "$WS_PORT" &
    SERVER_PID=$!
    
    # Wait for server to start
    sleep 2
    
    # Check if server is running
    if ! kill -0 $SERVER_PID 2>/dev/null; then
        print_error "Backend server failed to start"
        exit 1
    fi
    print_success "Backend server started (PID: $SERVER_PID)"
    
    # Start UI dev server
    print_info "Starting UI development server..."
    ui/run-dev-server &
    UI_PID=$!
    
    # Wait for UI to start
    sleep 3
    
    # Check if UI is running
    if ! kill -0 $UI_PID 2>/dev/null; then
        print_warning "UI server may have encountered an error. Check the logs."
    else
        print_success "UI server started (PID: $UI_PID)"
    fi
    
    # Display access URLs
    echo ""
    echo "=========================================="
    print_success "Servers are running!"
    echo "=========================================="
    echo ""
    echo -e "${GREEN}Perfetto UI:${NC}            http://localhost:10000"
    echo -e "${GREEN}File Server Status:${NC}   http://localhost:${SERVER_PORT}/api/status"
    echo ""
    echo "Press Ctrl+C to stop all servers"
    echo ""
    print_info "To use the 'Open Server Trace File' feature:"
    echo "  1. Open http://localhost:10000 in your browser"
    echo "  2. Click 'Open server trace file' button"
    echo "  3. Select a trace file from the list"
    echo "  4. Click 'Open' to load the trace"
    echo ""
    
    # Keep script running
    wait $SERVER_PID $UI_PID
}

# Parse command line arguments
while [[ $# -gt 0 ]]; do
    case $1 in
        --dir|-d)
            TRACE_DIR="$2"
            shift 2
            ;;
        --port|-p)
            SERVER_PORT="$2"
            shift 2
            ;;
        --ws-port|-w)
            WS_PORT="$2"
            shift 2
            ;;
        --help|-h)
            echo "Usage: $0 [options]"
            echo ""
            echo "Options:"
            echo "  -d, --dir <dir>       Directory to watch for trace files (default: current directory)"
            echo "  -p, --port <port>      Backend HTTP port (default: 9002)"
            echo "  -w, --ws-port <port>   Backend WebSocket port (default: 9003)"
            echo "  -h, --help              Show this help message"
            echo ""
            echo "Examples:"
            echo "  $0                                  # Use defaults"
            echo "  $0 --dir ~/traces               # Monitor ~/traces directory"
            echo "  $0 -d /path/to/traces -p 8080   # Custom directory and port"
            exit 0
            ;;
        *)
            print_error "Unknown option: $1"
            echo "Use --help for usage information"
            exit 1
            ;;
    esac
done

# Main execution
check_prerequisites
start_servers
