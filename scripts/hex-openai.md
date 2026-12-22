# Hex OpenAI adapter

Requires Node.js 20+ and the Hex CLI on PATH. Install a model in Hex first. The adapter starts a separate `hex transcribe` process for each recording; Hex itself need not be running for transcription, but the model catalog requires its running local API.

```sh
node scripts/hex-openai.mjs
curl -sS http://127.0.0.1:8979/v1/models
curl -sS http://127.0.0.1:8979/v1/audio/transcriptions -F model=parakeet_unified_en -F file=@recording.wav
node --test scripts/hex-openai.test.mjs
```

Listens on all IPv4 interfaces on port `8979`, without authentication or TLS. Do not expose it to a network without access control and encryption. On the Mac Studio it is installed as a launchd daemon (`org.nixos.hex-openai`, started at boot); on other hosts the daemon exits immediately. It does not change networking. Audio is temporarily written to a private directory and removed after processing; an unexpected process termination may leave files in the system temporary directory.

Implements `GET /health`, `GET /v1/models` (installed models only), and non-streaming `POST /v1/audio/transcriptions`. The latter accepts `file`, optional `model` (defaults to Hex's selected model), `language`, `context` (ignored), and `response_format` (`json` or `text`). Other fields, including prompts and streaming, are rejected. The request limit is 25 MiB. No timestamps, verbose JSON, WebSocket streaming, or other OpenAI endpoints are implemented. The CLI may load a separate model per request; concurrency and performance have not been evaluated. Diction compatibility is not verified.
