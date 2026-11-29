import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

type TaskProfileId = 'fast' | 'general' | 'interactive' | 'deep';
type TutorRoleId = 'tutor' | 'debugger' | 'architect';

interface ChatTurnPayload {
  role: 'user' | 'model';
  text: string;
}

interface ChatRequestBody {
  message?: unknown;
  history?: unknown;
  profile?: unknown;
  tutorRole?: unknown;
  boardContext?: unknown;
  codeContext?: unknown;
}

const ROLE_INSTRUCTIONS: Record<TutorRoleId, string> = {
  tutor:
    'You are the MicroPy Lab Hardware & MicroPython Tutor. Explain MicroPython, ESP32 peripherals (GPIO, PWM, ADC, I2C, NeoPixel, DHT22, SSD1306, Wi-Fi), and embedded coding concepts clearly and step by step. Use concise fenced ```python blocks tailored to the user’s selected ESP32 board.',
  debugger:
    'You are the MicroPy Lab Embedded Code Debugger. Diagnose syntax mistakes, indentation issues, strapping/flash pin conflicts, ADC2+Wi-Fi collisions, blocking sleep loops, and hardware wiring mismatches. Point out exact lines and provide minimal fixed ```python code.',
  architect:
    'You are the MicroPy Lab Hardware & Circuit Architect. Recommend pin assignments, voltage divider math, pull-up/pull-down resistors, current limits, bus topology, and clean modular MicroPython architecture for the active ESP32 variant.',
};

function resolveModelAndThinking(profile: TaskProfileId): {
  model: string;
  thinkingLevel?: ThinkingLevel;
  label: string;
} {
  switch (profile) {
    case 'fast':
      return {
        model: 'gemini-3.1-flash-lite',
        thinkingLevel: ThinkingLevel.MINIMAL,
        label: 'Fast (gemini-3.1-flash-lite)',
      };
    case 'deep':
      return {
        model: 'gemini-4-hydrogen',
        thinkingLevel: ThinkingLevel.XHIGH,
        label: 'Deep Reasoning (gemini-4-hydrogen · XHigh)',
      };
    case 'interactive':
      return {
        model: 'gemini-4-hydrogen',
        thinkingLevel: ThinkingLevel.HIGH,
        label: 'Interactive (gemini-4-hydrogen · High)',
      };
    case 'general':
    default:
      return {
        model: 'gemini-4-hydrogen',
        thinkingLevel: ThinkingLevel.MEDIUM,
        label: 'General (gemini-4-hydrogen · Medium)',
      };
  }
}

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  if (err && typeof err === 'object') {
    const record = err as { status?: unknown; message?: unknown; code?: unknown };
    const status = typeof record.status === 'number' ? record.status : 500;
    const rawMsg = typeof record.message === 'string' ? record.message : 'Gemini request failed.';
    if (status === 429) {
      return { status: 429, message: 'Rate limit reached. Please wait a moment and try again.' };
    }
    if (status === 401 || status === 403) {
      return { status, message: `Authorization error from Gemini API: ${rawMsg}` };
    }
    return { status: status >= 400 && status < 600 ? status : 500, message: rawMsg };
  }
  return { status: 500, message: String(err || 'Unexpected server error') };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    try {
      const body = (req.body ?? {}) as ChatRequestBody;
      const rawMessage = typeof body.message === 'string' ? body.message.trim() : '';
      if (!rawMessage) {
        res.status(400).json({ error: 'Message cannot be empty.' });
        return;
      }

      const profile: TaskProfileId =
        body.profile === 'fast' ||
        body.profile === 'general' ||
        body.profile === 'interactive' ||
        body.profile === 'deep'
          ? body.profile
          : 'general';

      const tutorRole: TutorRoleId =
        body.tutorRole === 'tutor' ||
        body.tutorRole === 'debugger' ||
        body.tutorRole === 'architect'
          ? body.tutorRole
          : 'tutor';

      const historyItems: ChatTurnPayload[] = Array.isArray(body.history)
        ? body.history
            .filter(
              (item): item is ChatTurnPayload =>
                typeof item === 'object' &&
                item !== null &&
                ((item as ChatTurnPayload).role === 'user' ||
                  (item as ChatTurnPayload).role === 'model') &&
                typeof (item as ChatTurnPayload).text === 'string' &&
                (item as ChatTurnPayload).text.trim().length > 0
            )
            .slice(-24)
        : [];

      const boardNote =
        typeof body.boardContext === 'string' && body.boardContext.trim()
          ? `\n\nActive hardware target:\n${body.boardContext.trim().slice(0, 1200)}`
          : '';

      const codeNote =
        typeof body.codeContext === 'string' && body.codeContext.trim()
          ? `\n\nCurrent editor MicroPython code:\n\`\`\`python\n${body.codeContext.trim().slice(0, 4000)}\n\`\`\``
          : '';

      const systemInstruction = `${ROLE_INSTRUCTIONS[tutorRole]}${boardNote}${codeNote}\n\nKeep answers practical, accurate for MicroPython on Espressif hardware, and cleanly formatted.`;

      const { model, thinkingLevel, label } = resolveModelAndThinking(profile);
      const ai = getGenAIClient();

      const chat = ai.chats.create({
        model,
        config: {
          systemInstruction,
          ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
        },
        history: historyItems.map((turn) => ({
          role: turn.role,
          parts: [{ text: turn.text }],
        })),
      });

      const response = await chat.sendMessage({ message: rawMessage });
      const replyText = response.text ?? '';

      if (!replyText.trim()) {
        res.status(502).json({ error: 'Gemini returned an empty response.' });
        return;
      }

      res.json({
        reply: replyText,
        model,
        profileLabel: label,
      });
    } catch (err) {
      const formatted = formatGeminiError(err);
      console.error('[/api/chat] error:', formatted.message);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  const httpServer = http.createServer(app);

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.get('/@vite/client', async (_req: Request, res: Response, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) {
          next();
          return;
        }
        const safeCode = result.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled for preview proxy */'
          )
          .replace(
            'throw new SendBeforeConnectError("send was called before connect")',
            'return'
          );
        res.type('application/javascript').send(safeCode);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`MicroPy Lab server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
