# OpenCodeTunnel

A configurable HTTP bridge exposing an OpenAI-compatible API and forwarding requests to a custom upstream.

## Run locally

Requires Node.js 20+.

```bash
npm start
```

Open http://127.0.0.1:4096.

## Configuration

Use the dashboard to set the upstream API Base URL, API key, default model, provider label and optional system prompt. Settings persist in `DATA_DIR/config.json`.

| Environment variable | Default | Purpose |
|---|---|---|
| `PORT` | `4096` | HTTP port |
| `HOST` | `127.0.0.1` | Bind address |
| `DATA_DIR` | `./.data` | Persistent configuration |
| `ADMIN_PASSWORD` | empty | Protect dashboard/config API |

Set `ADMIN_PASSWORD` before exposing the service on a network. Dashboard API accepts `Authorization: Bearer <password>` or `X-Admin-Password`. Use HTTPS through a trusted reverse proxy for remote use.

## Upstream compatibility

Enter either a root URL such as `https://api.example.com` or a versioned URL such as `https://api.example.com/v1`. The tunnel targets `/v1/chat/completions` and `/v1/models`. The upstream must implement OpenAI-compatible Chat Completions. Streaming is passed through. The request's model is kept; the configured default is used when the request omits it.

## Docker

```bash
docker build -t opencodetunnel .
docker run --rm -p 4096:4096 -e HOST=0.0.0.0 -e ADMIN_PASSWORD='change-me' -v opencodetunnel-data:/data opencodetunnel
```

## Important compatibility boundary

This first version implements an OpenAI Chat Completions-compatible endpoint. It does **not** implement the complete OpenCode CLI/server protocol, ACP, tool execution, file editing, terminal access, or every provider-specific feature. A client must support a custom OpenAI-compatible base URL to use this bridge directly. If Sahkarmi only launches the official OpenCode agent/provider, a separate OpenCode adapter/agent integration will be needed; this bridge alone cannot force that client to connect to an arbitrary URL.

## Security

Keep the service bound to localhost unless remote access is needed. Set `ADMIN_PASSWORD` for network deployment. Treat API keys as secrets; they are stored in the data directory with owner-only file permissions where supported.
