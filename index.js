const express = require('express');
const helmet = require('helmet');
const compression = require('compression');
const path = require('path');
const fs = require('fs');

const app = express();
app.disable('x-powered-by');

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", 'https://cdnjs.cloudflare.com'],
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://cdnjs.cloudflare.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com', 'https://cdnjs.cloudflare.com'],
      imgSrc: ["'self'", 'data:', 'https://i.imgur.com'],
      connectSrc: ["'self'", 'https://api.ipify.org'],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"]
    }
  },
  crossOriginEmbedderPolicy: false
}));
app.use(compression());
app.use(express.json({ limit: '10kb' }));

let config;
try {
  config = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf-8'));
} catch (e) {
  console.error('Failed to load config.json:', e);
  process.exit(1);
}

// ---------- Visitor counter (in-memory) ----------
const visitors = { total: 0, unique: new Set() };

app.get('/api/visitors', (req, res) => {
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '')
    .toString().split(',')[0].trim();
  visitors.total += 1;
  if (ip) visitors.unique.add(ip);
  res.json({
    totalVisits: visitors.total,
    uniqueVisitors: visitors.unique.size,
    yourIp: ip || 'unknown',
    timestamp: new Date().toISOString()
  });
});

// ---------- API ----------
app.get('/api/profile', (req, res) => {
  const { name, handle, bio, skill, avatar } = config.profile;
  res.set('Cache-Control', 'public, max-age=300');
  res.json({ name, handle, bio, skill, avatar });
});

app.get('/api/tabs', (req, res) => {
  const { q, difficulty, tuning, status } = req.query;
  let tabs = [...config.tabs];

  if (q && typeof q === 'string') {
    const needle = q.toLowerCase().slice(0, 100);
    tabs = tabs.filter(t =>
      t.title.toLowerCase().includes(needle) ||
      (t.description || '').toLowerCase().includes(needle)
    );
  }
  if (difficulty && difficulty !== 'all') tabs = tabs.filter(t => t.difficulty === difficulty);
  if (tuning && tuning !== 'all') tabs = tabs.filter(t => t.tuningPreset === tuning);
  if (status && status !== 'all') tabs = tabs.filter(t => t.status === status);

  tabs.sort((a, b) => new Date(b.date) - new Date(a.date));
  res.set('Cache-Control', 'public, max-age=60');
  res.json({ tabs, total: config.tabs.length });
});

app.get('/api/tabs/:id', (req, res) => {
  const id = String(req.params.id).slice(0, 50);
  const tab = config.tabs.find(t => t.id === id);
  if (!tab) return res.status(404).json({ error: 'Tab not found' });
  res.json(tab);
});

app.get('/api/stats', (req, res) => {
  const tabs = config.tabs;
  res.json({
    totalTabs: tabs.length,
    completed: tabs.filter(t => t.status === 'completed').length,
    learning: tabs.filter(t => t.status === 'learning').length,
    paused: tabs.filter(t => t.status === 'paused').length,
    tunings: [...new Set(tabs.map(t => t.tuningPreset))].length
  });
});

// ---------- Pages ----------
app.get('/dashboard', (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'dashboard.html'))
);
app.get('/privacy', (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'privacy.html'))
);
app.get('/', (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'index.html'))
);

app.use(express.static(path.join(__dirname, 'public'), {
  maxAge: '1d',
  etag: true
}));

app.use((req, res) =>
  res.status(404).sendFile(path.join(__dirname, 'public', '404.html'))
);
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).sendFile(path.join(__dirname, 'public', '500.html'));
});

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => console.log(`🎸 ChrisFingerstyle running on http://localhost:${PORT}`));
}

module.exports = app;