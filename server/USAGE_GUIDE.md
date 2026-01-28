# Perfetto Server Trace File - 使用指南

## 🎯 快速开始（3分钟）

### 步骤 1：安装依赖

```bash
# 进入 server 目录
cd server

# 安装 WebSocket 库
npm install

# 或者使用 quick start 脚本（推荐）
chmod +x start.sh
./start.sh
```

### 步骤 2：准备 trace 文件

将你的 trace 文件放到监控目录中：
```bash
# 创建 traces 目录（如果不存在）
mkdir -p traces

# 将 trace 文件复制到该目录
cp /path/to/your/trace.pftrace traces/
```

### 步骤 3：启动服务

**选项 A：使用快速启动脚本（推荐）**
```bash
# 使用默认设置（监控当前目录）
./start.sh

# 或指定目录
./start.sh --dir traces
```

**选项 B：手动启动**
```bash
# 终端 1：启动后端服务器
node server/file-server.js --dir traces

# 终端 2：启动 UI 开发服务器
ui/run-dev-server
```

### 步骤 4：使用功能

1. 在浏览器中打开 `http://localhost:10000`
2. 点击 **"Open server trace file"** 按钮
3. 在弹出的对话框中：
   - 查看服务器上的 trace 文件列表
   - 选择要打开的文件
   - 查看文件详细信息（大小、类型、修改时间）
4. 点击 **"Open"** 按钮
5. 等待文件加载完成
6. 开始分析 trace！

## 📋 完整工作流程

```mermaid
graph TD
    A[准备 Trace 文件] --> B[复制到监控目录]
    B --> C[启动后端服务器]
    C --> D[启动 UI 开发服务器]
    D --> E[打开浏览器]
    E --> F[点击 Open Server Trace File]
    F --> G[查看文件列表]
    G --> H[选择文件]
    H --> I[点击 Open]
    I --> J[后端启动 Trace Processor]
    J --> K[UI 连接到 Trace Processor]
    K --> L[Trace 加载完成]
    L --> M[开始分析]
```

## 🎨 界面说明

### 主页
```
┌─────────────────────────────────────────┐
│                                  │
│           Perfetto                │
│                                  │
│    [Open trace file]               │ ← 原有按钮
│    [Open server trace file]          │ ← 新增按钮
│                                  │
└─────────────────────────────────────────┘
```

### 文件选择对话框

```
┌──────────────────────────────────────────────┐
│    Open Server Trace File                │
├──────────────────────────────────────────────┤
│                                      │
│  Server: Connected ✓                  │ ← 连接状态
│                                      │
│  ┌────────────────────────────────┐     │
│  │ Name            │ Type  │ Size  │     │
│  ├────────────────────────────────┤     │
│  │ cpu_trace.pftrace │ PERF   │ 12.5MB│     │
│  │ app_startup.trace │ GEN    │ 5.3MB │     │
│  └────────────────────────────────┘     │
│                                      │
│  Selected File:                        │
│  cpu_trace.pftrace                    │
│  Size: 12.5 MB                       │
│  Type: perfetto                       │
│                                      │
│  [Connect]  [Open]  [Cancel]          │
└──────────────────────────────────────────────┘
```

## 🌟 实际使用场景

### 场景 1：团队协作分析

**问题**：团队成员需要共同分析某个 trace 文件

**解决方案**：
```bash
# 在共享服务器上启动
user@server:~/traces$ node file-server.js --dir /data/traces

# 团队成员访问
http://server:10000
```

### 场景 2：批量分析多个 trace

**问题**：需要对比多个 trace 文件

**解决方案**：
1. 将所有 trace 文件放在同一个目录
2. 启动服务器监控该目录
3. 在多个浏览器标签页中打开 UI
4. 分别选择不同的 trace 文件
5. 对比分析结果

### 场景 3：自动化测试集成

**问题**：CI/CD 流程中需要自动分析 trace

**解决方案**：
```bash
#!/bin/bash
# ci-analyze-trace.sh

# 启动服务器
node server/file-server.js --dir ./test-traces &
SERVER_PID=$!

# 等待服务器就绪
sleep 2

# 使用脚本打开指定 trace
curl -X POST http://localhost:9002/api/open \
  -H "Content-Type: application/json" \
  -d '{"filePath": "test.pftrace", "clientId": "ci-runner"}'

# 清理
kill $SERVER_PID
```

## 🔧 配置选项

### 环境变量

创建 `.env` 文件来自定义配置：

```bash
# .env
TRACE_DIR=/path/to/traces
SERVER_PORT=9002
WS_PORT=9003
```

### 自定义端口

**修改前端端口：**
```typescript
// ui/src/frontend/server_trace_dialog.ts
private wsUrl = 'ws://127.0.0.1:9004';  // 自定义 WebSocket 端口
private httpUrl = 'http://127.0.0.1:9005';  // 自定义 HTTP 端口
```

**修改后端端口：**
```bash
node server/file-server.js --port 9002 --ws-port 9003
```

### 监控多个目录

启动多个服务器实例：
```bash
# 终端 1：监控开发 traces
node server/file-server.js --dir ~/dev-traces --port 9002

# 终端 2：监控测试 traces
node server/file-server.js --dir ~/test-traces --port 9102
```

## 🐛 常见问题

### Q1: 为什么文件列表为空？

**A:** 检查以下几点：
1. 目录中是否有 trace 文件？
2. 文件扩展名是否支持？
3. 目录权限是否正确？
4. 服务器是否正确启动？

```bash
# 检查文件
ls -la ~/traces/

# 检查权限
ls -ld ~/traces/

# 查看服务器日志
# 应该看到 "Scanning directory..." 和文件列表
```

### Q2: 如何支持自定义文件扩展名？

**A:** 修改 `server/file-server.js`：
```javascript
isTraceFile(filename) {
  const traceExtensions = [
    '.pftrace',
    '.your_custom_ext',  // 添加你的扩展名
    // ...
  ];
  return traceExtensions.some(ext => 
    filename.toLowerCase().endsWith(ext)
  );
}
```

### Q3: 能否远程访问服务器？

**A:** 可以！修改服务器监听地址：

```bash
# 监听所有网络接口
node server/file-server.js  # 默认监听 0.0.0.0
```

然后在 `server_trace_dialog.ts` 中修改 URL：
```typescript
private wsUrl = 'ws://192.168.1.100:9003';
private httpUrl = 'http://192.168.1.100:9002';
```

### Q4: 如何调试连接问题？

**A:** 使用浏览器开发者工具：

1. 打开浏览器 DevTools (F12)
2. 查看 Console 标签
3. 寻找 WebSocket 连接消息
4. 查看网络标签，检查 HTTP 请求
5. 常见错误：
   - `ERR_CONNECTION_REFUSED`: 服务器未启动
   - `ERR_CONNECTION_TIMED_OUT`: 防火墙问题
   - `400 Bad Request`: 请求格式错误

## 📊 性能建议

### 大文件优化

对于大型 trace 文件（>1GB）：

1. **使用服务器模式**：避免通过 HTTP 上传
2. **增加超时时间**：
   ```javascript
   // server/file-server.js
   const RPC_CONNECT_TIMEOUT_MS = 5000;  // 增加到 5 秒
   ```

3. **预加载 trace_processor**：
   ```bash
   # 启动时立即启动 trace_processor
   node server/file-server.js --preload
   ```

### 网络优化

对于远程服务器：

1. **使用压缩**：服务器自动支持 gzip
2. **缓存文件列表**：减少文件系统扫描
3. **批量操作**：一次打开多个文件

## 🎓 进阶用法

### 编程方式使用

使用 API 自动化工作流：

```javascript
// Node.js 示例
const WebSocket = require('ws');

const ws = new WebSocket('ws://localhost:9003');

ws.on('open', () => {
  console.log('Connected to file server');
  
  // 请求文件列表
  ws.send(JSON.stringify({ type: 'getFiles' }));
});

ws.on('message', (data) => {
  const msg = JSON.parse(data);
  
  if (msg.type === 'fileList') {
    console.log('Available files:', msg.files);
    
    // 打开第一个文件
    ws.send(JSON.stringify({
      type: 'openFile',
      filePath: msg.files[0].path,
      clientId: 'automation-client'
    }));
  }
  
  if (msg.type === 'fileOpened') {
    console.log('File opened successfully');
    console.log('Trace processor URL:', msg.traceProcessorUrl);
  }
});
```

### 集成到现有工作流

1. **CI/CD 集成**
   - 在测试后自动分析 trace
   - 生成性能报告
   - 上传到监控系统

2. **监控系统**
   - 定期收集 trace
   - 自动分析
   - 触发告警

3. **团队协作**
   - 共享 trace 仓库
   - 实时协作分析
   - 版本对比

## 📚 更多资源

- [主 README](./README.md) - 完整的技术文档
- [API 文档](./README.md#api-接口) - 详细的 API 说明
- [故障排查](./README.md#故障排查) - 常见问题解决

## 💡 提示

1. **使用绝对路径**：避免相对路径的混淆
2. **定期清理**：删除不需要的旧 trace
3. **监控磁盘空间**：trace 文件可能很大
4. **备份重要 trace**：防止意外删除
5. **使用版本控制**：对配置和脚本使用 Git

## 🤝 支持

遇到问题？
- 查看 [GitHub Issues](https://github.com/google/perfetto/issues)
- 提交新的 Issue，描述你的问题
- 附上错误日志和重现步骤

---

**开始使用 Perfetto Server Trace File 功能吧！** 🚀