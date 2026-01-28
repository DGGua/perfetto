# Perfetto UI - Server Trace File Integration

这个实现为 Perfetto UI 添加了"Open Server Trace File"功能，允许用户从远程服务器浏览和选择 trace 文件。

## 🏗️ 系统架构

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   Frontend UI   │    │  Backend Server  │    │   Trace Files   │
│                 │    │                  │    │                 │
│ ┌─────────────┐ │    │ ┌──────────────┐ │    │ ┌─────────────┐ │
│ │Open Server  │◄┼────┼─┤WebSocket     │◄┼────┼─┤Monitor      │ │
│ │Trace File   │ │    │ │Server        │ │    │ │Folder        │ │
│ │Button       │ │    │ │              │ │    │ │              │ │
│ └─────────────┘ │    │ └──────────────┘ │    │ └─────────────┘ │
│                 │    │                  │    │                 │
│ ┌─────────────┐ │    │ ┌──────────────┐ │    │                 │
│ │File List    │◄┼────┼─┤File List API │ │    │                 │
│ │Dialog       │ │    │ │              │ │    │                 │
│ └─────────────┘ │    │ └──────────────┘ │    │                 │
│                 │    │                  │    │                 │
│ ┌─────────────┐ │    │ ┌──────────────┐ │    │                 │
│ │Trace        │◄┼────┼─┤Trace         │◄┼────┼─┤Selected File │ │
│ │Processor    │ │    │ │Processor     │ │    │ │              │ │
│ │Engine       │ │    │ │Proxy         │ │    │ │              │ │
│ └─────────────┘ │    │ └──────────────┘ │    │ └─────────────┘ │
└─────────────────┘    └──────────────────┘    └─────────────────┘
```

## 📦 组件说明

### 1. 后端服务器 (`server/file-server.js`)

基于 Node.js 的服务器，提供以下功能：

- **文件监控**: 实时监控指定文件夹，检测 trace 文件变化
- **文件列表 API**: 提供可用的 trace 文件列表
- **WebSocket 通信**: 与前端实时通信，支持自动重连
- **Trace Processor 管理**: 自动启动和管理 trace_processor 实例

#### 特性
- ✅ 实时文件监控
- ✅ WebSocket 长连接
- ✅ 自动启动 trace_processor
- ✅ 多客户端支持
- ✅ CORS 支持
- ✅ 安全路径检查

### 2. 前端组件 (`ui/src/frontend/server_trace_dialog.ts`)

Mithril 组件，提供：

- **文件浏览器**: 显示服务器上的 trace 文件列表
- **文件选择**: 允许用户选择要打开的文件
- **实时更新**: 自动更新文件列表
- **错误处理**: 完善的错误提示和处理

#### 特性
- ✅ 美观的文件列表界面
- ✅ 文件信息显示（大小、类型、修改时间）
- ✅ 连接状态指示
- ✅ 加载状态指示
- ✅ 响应式设计
- ✅ 暗色模式支持

## 🚀 快速开始

### 前置条件

1. **安装 Node.js 和 npm**
   ```bash
   # 安装 Node.js (需要 Node.js >= 14)
   curl -fsSL https://deb.nodesource.com/setup_lts.x | sudo -E bash -
   sudo apt-get install -y nodejs
   ```

2. **安装 ws 包** (WebSocket 库)
   ```bash
   cd server
   npm install ws
   ```

3. **构建 Perfetto 项目**
   ```bash
   cd /path/to/perfetto
   tools/gn args out/linux
   tools/ninja -C out/linux
   ```

### 启动后端服务器

#### 基础用法（监控当前目录）
```bash
node server/file-server.js
```

#### 指定监控目录
```bash
node server/file-server.js --dir /path/to/traces
```

#### 完整参数示例
```bash
node server/file-server.js \
  --dir /path/to/traces \
  --port 9002 \
  --ws-port 9003
```

#### 命令行参数

| 参数 | 短参数 | 说明 | 默认值 |
|------|---------|------|--------|
| `--dir` | `-d` | 要监控的 trace 文件目录 | 当前目录 |
| `--port` | `-p` | HTTP API 端口 | 9002 |
| `--ws-port` | `-w` | WebSocket 端口 | 9003 |
| `--help` | `-h` | 显示帮助信息 | - |

### 启动前端开发服务器

```bash
# 启动 UI 开发服务器
ui/run-dev-server

# 访问 http://localhost:10000
```

## 📖 使用指南

### 1. 启动服务

**终端 1 - 启动后端服务器：**
```bash
cd /mnt/ldz/temp/perfetto
node server/file-server.js --dir /path/to/your/traces
```

**终端 2 - 启动前端开发服务器：**
```bash
ui/run-dev-server
```

### 2. 打开 Perfetto UI

在浏览器中访问：`http://localhost:10000`

### 3. 使用 "Open Server Trace File" 功能

1. 在主页点击 **"Open server trace file"** 按钮
2. 弹出对话框显示服务器上的 trace 文件列表
3. 选择一个 trace 文件
4. 点击 **"Open"** 按钮
5. 后端会：
   - 启动 `trace_processor --httpd` 处理选中的文件
   - 建立 WebSocket 连接
   - 通过 HTTP RPC 将文件加载到 UI

### 4. 查看和分析 trace

加载完成后，可以：
- 使用 WASD 键导航时间线
- 使用 SQL 查询分析数据
- 创建自定义视图
- 导出和分析结果

## 🎯 支持的文件格式

| 扩展名 | 类型 | 描述 |
|---------|------|------|
| `.pftrace` | Perfetto | Perfetto 原生格式 |
| `.systrace` | Systrace | Android systrace |
| `.trace` | Generic | 通用 trace 格式 |
| `.json` | Chrome | Chrome trace 格式 |
| `.ctrace` | Compressed | 压缩的 trace |
| `.gz` | Gzipped | Gzip 压缩的 trace |
| `.zip` | Zipped | Zip 压缩的 trace |

## 🔧 API 接口

### WebSocket 消息

#### 客户端 → 服务器

**获取文件列表**
```json
{
  "type": "getFiles"
}
```

**打开文件**
```json
{
  "type": "openFile",
  "filePath": "example.pftrace",
  "clientId": "client-123456"
}
```

**关闭文件**
```json
{
  "type": "closeFile",
  "clientId": "client-123456"
}
```

#### 服务器 → 客户端

**文件列表响应**
```json
{
  "type": "fileList",
  "files": [
    {
      "name": "example.pftrace",
      "path": "traces/example.pftrace",
      "fullPath": "/path/to/traces/example.pftrace",
      "size": 1048576,
      "modified": "2024-01-28T10:30:00.000Z",
      "type": "perfetto"
    }
  ]
}
```

**文件已打开**
```json
{
  "type": "fileOpened",
  "clientId": "client-123456",
  "filePath": "example.pftrace",
  "traceProcessorUrl": "http://127.0.0.1:9001",
  "status": "started"
}
```

**文件更新通知**
```json
{
  "type": "fileUpdate",
  "clientId": null,
  "filePath": "new_trace.pftrace",
  "event": "rename",
  "timestamp": 1706475000000
}
```

**错误消息**
```json
{
  "type": "error",
  "error": "File not found: example.pftrace"
}
```

### HTTP API

#### GET `/api/files`

获取可用的 trace 文件列表。

**响应示例：**
```json
{
  "files": [
    {
      "name": "example.pftrace",
      "path": "traces/example.pftrace",
      "fullPath": "/path/to/traces/example.pftrace",
      "size": 1048576,
      "modified": "2024-01-28T10:30:00.000Z",
      "type": "perfetto"
    }
  ]
}
```

#### POST `/api/open`

打开指定的 trace 文件。

**请求体：**
```json
{
  "filePath": "traces/example.pftrace",
  "clientId": "client-123456"
}
```

**成功响应：**
```json
{
  "type": "fileOpened",
  "clientId": "client-123456",
  "filePath": "traces/example.pftrace",
  "traceProcessorUrl": "http://127.0.0.1:9001",
  "status": "started"
}
```

#### GET `/api/status`

获取服务器状态信息。

**响应示例：**
```json
{
  "watching": "/path/to/traces",
  "connectedClients": 3,
  "activeTraces": 1
}
```

## 🔒 安全特性

1. **路径验证**: 确保所有文件访问都在监控目录内
2. **文件类型检查**: 只允许已知的 trace 文件扩展名
3. **CORS 限制**: 可配置跨域访问规则
4. **客户端隔离**: 每个客户端使用独立的 trace_processor 实例

## 🐛 故障排查

### 问题：无法连接到服务器

**错误信息：** `Failed to connect to file server`

**解决方案：**
1. 确认后端服务器正在运行
2. 检查端口是否被占用：`netstat -tuln | grep 9003`
3. 检查防火墙设置
4. 确认使用正确的主机地址（默认：127.0.0.1）

### 问题：找不到 trace_processor

**错误信息：** `trace_processor not found`

**解决方案：**
1. 确保已构建 Perfetto 项目
2. 检查 `out/linux/trace_processor_shell` 是否存在
3. 或者将 `trace_processor` 添加到 PATH

### 问题：文件列表为空

**可能原因：**
1. 监控目录中没有 trace 文件
2. 文件扩展名不被识别
3. 权限问题

**解决方案：**
1. 确认目录中有 `.pftrace`、`.trace` 等文件
2. 检查服务器日志确认文件扫描结果
3. 确认对监控目录有读取权限

### 问题：trace_processor 启动失败

**可能原因：**
1. trace_processor 二进制文件损坏
2. 依赖库缺失
3. 文件权限问题

**解决方案：**
1. 重新构建项目：`tools/ninja -C out/linux`
2. 检查系统依赖：`ldd out/linux/trace_processor_shell`
3. 检查文件权限：`ls -l out/linux/trace_processor_shell`

## 📝 开发说明

### 前端开发

文件结构：
```
ui/src/frontend/
├── server_trace_dialog.ts       # 对话框组件
├── server_trace_dialog.scss      # 样式文件
└── home_page.ts                # 修改：添加按钮
```

添加新功能：
1. 修改 `server_trace_dialog.ts` 添加新特性
2. 在 `server_trace_dialog.scss` 中添加样式
3. 重新构建 UI：`ui/build`

### 后端开发

文件结构：
```
server/
├── file-server.js        # 主服务器代码
└── README.md           # 本文档
```

添加新功能：
1. 修改 `file-server.js` 添加新的 WebSocket 消息类型
2. 添加对应的 HTTP API 端点
3. 更新本文档

## 🎨 自定义

### 修改默认端口

编辑 `ui/src/frontend/server_trace_dialog.ts`：
```typescript
private wsUrl = 'ws://127.0.0.1:9003';  // WebSocket 端口
private httpUrl = 'http://127.0.0.1:9002';  // HTTP API 端口
```

### 修改监控目录

启动服务器时使用 `--dir` 参数：
```bash
node server/file-server.js --dir /custom/path
```

### 修改支持的文件类型

编辑 `server/file-server.js` 的 `isTraceFile()` 方法：
```javascript
isTraceFile(filename) {
  const traceExtensions = [
    '.pftrace',
    '.your_custom_extension',
    // ...
  ];
  return traceExtensions.some(ext => 
    filename.toLowerCase().endsWith(ext)
  );
}
```

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

### 报告 Bug
使用 GitHub Issues 报告问题，请包括：
1. 操作系统和浏览器版本
2. 错误信息
3. 重现步骤
4. 相关日志

### 提交功能
1. Fork 项目
2. 创建特性分支
3. 提交更改
4. 推送到分支
5. 创建 Pull Request

## 📄 许可证

Apache License 2.0

## 🔗 相关链接

- [Perfetto 文档](https://perfetto.dev/docs)
- [Perfetto GitHub](https://github.com/google/perfetto)
- [Trace Processor 文档](https://perfetto.dev/docs/analysis/trace-processor)