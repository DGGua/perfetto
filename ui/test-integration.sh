#!/usr/bin/env bash
# Copyright (C) 2024 The Android Open Source Project
#
# Integration test script for Perfetto UI with Backend Trace File Server

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Get script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

echo "========================================"
echo "  Perfetto UI Integration Test"
echo "========================================"
echo ""

TEST_RESULTS=()

# Test helper functions
test_pass() {
    echo -e "${GREEN}✓${NC} $1"
    TEST_RESULTS+=("PASS: $1")
}

test_fail() {
    echo -e "${RED}✗${NC} $1"
    TEST_RESULTS+=("FAIL: $1")
}

test_skip() {
    echo -e "${YELLOW}⊘${NC} $1"
    TEST_RESULTS+=("SKIP: $1")
}

# Test 1: Check Node.js installation
echo "Test 1: Checking Node.js installation..."
if command -v node &> /dev/null; then
    NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
    if [ "$NODE_VERSION" -ge 14 ]; then
        test_pass "Node.js $(node -v) installed"
    else
        test_fail "Node.js version too old (need 14+, found $NODE_VERSION)"
    fi
else
    test_fail "Node.js not found"
fi

# Test 2: Check build script
echo ""
echo "Test 2: Checking enhanced build script..."
if [ -f "$REPO_ROOT/ui/build_with_server.js" ]; then
    test_pass "build_with_server.js exists"
else
    test_fail "build_with_server.js not found"
fi

# Test 3: Check run script
echo ""
echo "Test 3: Checking run script..."
if [ -f "$REPO_ROOT/ui/run-dev-server-with-backend" ]; then
    if [ -x "$REPO_ROOT/ui/run-dev-server-with-backend" ]; then
        test_pass "run-dev-server-with-backend exists and is executable"
    else
        test_fail "run-dev-server-with-backend exists but not executable"
    fi
else
    test_fail "run-dev-server-with-backend not found"
fi

# Test 4: Check server files
echo ""
echo "Test 4: Checking server files..."
FILES_OK=true
if [ -f "$REPO_ROOT/server/file-server.js" ]; then
    test_pass "file-server.js exists"
else
    test_fail "file-server.js not found"
    FILES_OK=false
fi

if [ -f "$REPO_ROOT/server/package.json" ]; then
    test_pass "package.json exists"
else
    test_fail "package.json not found"
    FILES_OK=false
fi

# Test 5: Check UI dialog component
echo ""
echo "Test 5: Checking UI dialog component..."
if [ -f "$REPO_ROOT/ui/src/frontend/server_trace_dialog.ts" ]; then
    test_pass "server_trace_dialog.ts exists"
else
    test_fail "server_trace_dialog.ts not found"
fi

if [ -f "$REPO_ROOT/ui/src/frontend/server_trace_dialog.scss" ]; then
    test_pass "server_trace_dialog.scss exists"
else
    test_fail "server_trace_dialog.scss not found"
fi

# Test 6: Check home page integration
echo ""
echo "Test 6: Checking home page integration..."
if [ -f "$REPO_ROOT/ui/src/frontend/home_page.ts" ]; then
    if grep -q "showServerTraceDialog" "$REPO_ROOT/ui/src/frontend/home_page.ts" 2>/dev/null; then
        test_pass "home_page.ts includes server trace dialog"
    else
        test_fail "home_page.ts does not include server trace dialog"
    fi
else
    test_fail "home_page.ts not found"
fi

# Test 7: Check documentation
echo ""
echo "Test 7: Checking documentation..."
DOCS_OK=true
if [ -f "$REPO_ROOT/ui/BACKEND_INTEGRATION.md" ]; then
    test_pass "BACKEND_INTEGRATION.md exists"
else
    test_fail "BACKEND_INTEGRATION.md not found"
    DOCS_OK=false
fi

if [ -f "$REPO_ROOT/server/README.md" ]; then
    test_pass "server/README.md exists"
else
    test_fail "server/README.md not found"
    DOCS_OK=false
fi

# Test 8: Check server dependencies
echo ""
echo "Test 8: Checking server dependencies..."
if [ -d "$REPO_ROOT/server/node_modules" ]; then
    if [ -d "$REPO_ROOT/server/node_modules/ws" ]; then
        test_pass "Server dependencies installed (ws module found)"
    else
        test_fail "Server dependencies partially installed (ws module missing)"
    fi
else
    test_skip "Server dependencies not installed (run: cd server && npm install)"
fi

# Test 9: Check trace_processor_shell
echo ""
echo "Test 9: Checking trace_processor_shell binary..."
TRACE_PROCESSOR_FOUND=false
for dir in "$REPO_ROOT/out/linux" "$REPO_ROOT/out/Default" "$REPO_ROOT/out"; do
    if [ -f "$dir/trace_processor_shell" ]; then
        if [ -x "$dir/trace_processor_shell" ]; then
            test_pass "trace_processor_shell found in $dir"
            TRACE_PROCESSOR_FOUND=true
            break
        else
            test_skip "trace_processor_shell found in $dir but not executable"
            TRACE_PROCESSOR_FOUND=true
            break
        fi
    fi
done

if [ "$TRACE_PROCESSOR_FOUND" = false ]; then
    test_skip "trace_processor_shell not found (run: tools/ninja -C out/linux trace_processor_shell)"
fi

# Test 10: Check port availability
echo ""
echo "Test 10: Checking port availability..."
PORTS_OK=true

if lsof -i :9002 &> /dev/null; then
    test_fail "Port 9002 already in use"
    PORTS_OK=false
else
    test_pass "Port 9002 available"
fi

if lsof -i :9003 &> /dev/null; then
    test_fail "Port 9003 already in use"
    PORTS_OK=false
else
    test_pass "Port 9003 available"
fi

if lsof -i :10000 &> /dev/null; then
    test_fail "Port 10000 already in use"
    PORTS_OK=false
else
    test_pass "Port 10000 available"
fi

# Summary
echo ""
echo "========================================"
echo "  Test Summary"
echo "========================================"

PASS_COUNT=0
FAIL_COUNT=0
SKIP_COUNT=0

for result in "${TEST_RESULTS[@]}"; do
    if [[ $result == PASS:* ]]; then
        ((PASS_COUNT++))
    elif [[ $result == FAIL:* ]]; then
        ((FAIL_COUNT++))
    elif [[ $result == SKIP:* ]]; then
        ((SKIP_COUNT++))
    fi
done

echo -e "Total tests: ${#TEST_RESULTS[@]}"
echo -e "${GREEN}Passed: $PASS_COUNT${NC}"
echo -e "${RED}Failed: $FAIL_COUNT${NC}"
echo -e "${YELLOW}Skipped: $SKIP_COUNT${NC}"
echo ""

if [ $FAIL_COUNT -eq 0 ]; then
    echo -e "${GREEN}========================================"
    echo "  All tests passed!"
    echo "========================================${NC}"
    echo ""
    echo "You can now start the servers with:"
    echo "  ./ui/run-dev-server-with-backend --with-server"
    echo ""
    exit 0
else
    echo -e "${RED}========================================"
    echo "  Some tests failed!"
    echo "========================================${NC}"
    echo ""
    echo "Failed tests:"
    for result in "${TEST_RESULTS[@]}"; do
        if [[ $result == FAIL:* ]]; then
            echo "  - ${result#FAIL: }"
        fi
    done
    echo ""
    exit 1
fi
