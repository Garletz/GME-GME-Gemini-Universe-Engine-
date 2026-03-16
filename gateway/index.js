// ============================================
// DataVerse Gateway — Node.js Express 5
// Routes: POST /api/architect/tick → ADK Python
//         GET  /health
//         WS   /ws → Vertex AI Live API (Narrator)
// ============================================
import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { createServer } from 'http';
import { WebSocketServer, WebSocket as WsWebSocket } from 'ws';
import { fileURLToPath } from 'url';

const app = express();
app.set('trust proxy', 1); // Specific number of proxies (1 for Cloud Run) to satisfy express-rate-limit
const server = createServer(app);
const PORT = process.env.PORT || 8080;

// ── ADK Python service URL ──
const ADK_SERVICE_URL = process.env.GATEWAY_ADK_SERVICE_URL || 'http://localhost:5000';

// ── CORS ──
app.use(cors({
    origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:5173'],
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
}));

// ── Rate Limiting ──
const limiter = rateLimit({
    windowMs: 60 * 1000, // 1 min
    max: 60, // 60 req/min per IP
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { error: 'Too many requests. Please slow down.' },
});
app.use('/api', limiter);

// ── JSON Body parsing ──
app.use(express.json({ limit: '50mb' })); // Allow image payloads

// ── Health check ──
app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'dataverse-gateway', timestamp: Date.now() });
});

// ── Helper: Retry fetch for Cold Starts ──
async function fetchWithRetry(url, options, maxRetries = 30) {
    for (let i = 0; i < maxRetries; i++) {
        try {
            const res = await fetch(url, options);
            return res;
        } catch (err) {
            if (i === maxRetries - 1) throw err;
            if (err.cause?.code === 'ECONNREFUSED' || err.message.includes('fetch failed')) {
                console.warn(`[Gateway] ADK not ready (Cold Start), retrying in 2s... (${i + 1}/${maxRetries})`);
                await new Promise(r => setTimeout(r, 2000));
            } else {
                throw err;
            }
        }
    }
}

// ── Validate action schema ──
function validateTickRequest(body) {
    if (!body?.userParts) return 'Missing userParts';
    if (!Array.isArray(body.userParts)) return 'userParts must be an array';
    return null;
}

// ── POST /api/architect/tick — Proxy to ADK Python service ──
app.post('/api/architect/tick', async (req, res) => {
    const validationError = validateTickRequest(req.body);
    if (validationError) {
        return res.status(400).json({ error: validationError });
    }

    try {
        const adkResponse = await fetchWithRetry(`${ADK_SERVICE_URL}/api/architect/tick`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(req.body),
            signal: AbortSignal.timeout(180000), // 180s timeout to allow cold start + heavy thinking
        });

        if (!adkResponse.ok) {
            const errText = await adkResponse.text();
            console.error('[Gateway] ADK error:', adkResponse.status, errText);
            return res.status(502).json({
                error: 'ADK service error',
                detail: errText.slice(0, 200),
            });
        }

        const data = await adkResponse.json();
        return res.json(data);
    } catch (err) {
        console.error('[Gateway] Tick proxy error:', err);
        return res.status(500).json({ error: 'Internal gateway error', detail: err.message });
    }
});

// ── POST /api/architect/dream — Generate inspiration image via Imagen ──
app.post('/api/architect/dream', async (req, res) => {
    try {
        const adkResponse = await fetchWithRetry(`${ADK_SERVICE_URL}/api/architect/dream`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(req.body),
            signal: AbortSignal.timeout(75000), // 75s (Imagen generation + cold start)
        });

        if (!adkResponse.ok) {
            const errText = await adkResponse.text();
            return res.status(502).json({ error: 'ADK dream error', detail: errText });
        }

        const data = await adkResponse.json();
        return res.json(data);
    } catch (err) {
        console.error('[Gateway] Dream proxy error:', err);
        return res.status(500).json({ error: 'Internal gateway error', detail: err.message });
    }
});

// ── POST /api/architect/shape3d-pipeline — Shape3D full pipeline ──
app.post('/api/architect/shape3d-pipeline', async (req, res) => {
    try {
        console.log('[Gateway] Shape3D pipeline request received');
        const adkResponse = await fetchWithRetry(`${ADK_SERVICE_URL}/api/architect/shape3d-pipeline`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(req.body),
            signal: AbortSignal.timeout(90000), // 90s (1 object via TripoSR ~60s)
        });

        if (!adkResponse.ok) {
            const errText = await adkResponse.text();
            console.error('[Gateway] Shape3D pipeline error:', adkResponse.status, errText);
            return res.status(502).json({ error: 'Shape3D pipeline error', detail: errText.slice(0, 200) });
        }

        const data = await adkResponse.json();
        console.log(`[Gateway] Shape3D pipeline done: ${data.total_generated || 0} objects generated`);
        return res.json(data);
    } catch (err) {
        console.error('[Gateway] Shape3D pipeline proxy error:', err);
        return res.status(500).json({ error: 'Internal gateway error', detail: err.message });
    }
});

// ── WebSocket /ws — Narrator Live API Proxy ──
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (clientWs, req) => {
    console.log('[Gateway] WS client connected:', req.socket.remoteAddress);

    // Connect to the ADK sidecar WebSocket endpoint
    const adkWsUrl = ADK_SERVICE_URL.replace(/^http/, 'ws') + '/ws';

    try {
        const serverWs = new WsWebSocket(adkWsUrl);

        serverWs.on('open', () => {
            console.log('[Gateway] Connected to ADK WebSocket');
        });

        serverWs.on('message', (data) => {
            if (clientWs.readyState === WsWebSocket.OPEN) {
                clientWs.send(data);
            }
        });

        serverWs.on('close', () => {
            clientWs.close();
        });

        serverWs.on('error', (err) => {
            console.error('[Gateway] ADK WS error:', err.message);
            clientWs.close();
        });

        clientWs.on('message', (data) => {
            if (serverWs.readyState === WsWebSocket.OPEN) {
                serverWs.send(data);
            }
        });

        clientWs.on('close', () => {
            serverWs.close();
        });
    } catch (err) {
        console.error('[Gateway] WS connection failed:', err);
        clientWs.close();
    }
});

// ── Start ──
server.listen(PORT, () => {
    console.log(`[DataVerse Gateway] Running on http://localhost:${PORT}`);
    console.log(`[DataVerse Gateway] ADK Service: ${ADK_SERVICE_URL}`);
});
