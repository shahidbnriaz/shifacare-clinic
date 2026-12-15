import express from 'express';
import cors from 'cors';
import { db } from './db.js';
import { authRouter } from './auth.js';
import { askJSON, aiStatus } from './ai.js';

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

app.get('/api/health', (req, res) => {
  const ok = db.prepare('SELECT 1 AS ok').get().ok === 1;
  res.json({ ok: true, db: ok ? 'ok' : 'error', ...aiStatus() });
});

app.use('/api/auth', authRouter);

// Smoke test for the AI wiring: POST /api/ai/test { "text": "..." }
app.post('/api/ai/test', async (req, res, next) => {
  try {
    const out = await askJSON(`Summarise this in one sentence and give a sentiment: ${req.body?.text || 'Hello hackathon!'}`, {
      type: 'object',
      properties: { summary: { type: 'string' }, sentiment: { type: 'string', enum: ['positive', 'neutral', 'negative'] } },
      required: ['summary', 'sentiment'],
    });
    res.json(out);
  } catch (e) { next(e); }
});

// Feature routes go here once the problem is announced.

app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || 'Server error' });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`API on http://localhost:${PORT}`));
