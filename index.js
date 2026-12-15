const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const config = JSON.parse(fs.readFileSync(path.join(__dirname, 'config.json'), 'utf-8'));

app.use(express.json());

// ---------- API ----------
app.get('/api/profile', (req, res) => res.json(config.profile));

app.get('/api/tabs', (req, res) => {
  const { q, difficulty, tuning, status } = req.query;
  let tabs = [...config.tabs];

  if (q) {
    const needle = q.toLowerCase();
    tabs = tabs.filter(t =>
      t.title.toLowerCase().includes(needle) ||
      (t.description || '').toLowerCase().includes(needle)
    );
  }
  if (difficulty && difficulty !== 'all') tabs = tabs.filter(t => t.difficulty === difficulty);
  if (tuning && tuning !== 'all') tabs = tabs.filter(t => t.tuningPreset === tuning);
  if (status && status !== 'all') tabs = tabs.filter(t => t.status === status);

  tabs.sort((a, b) => new Date(b.date) - new Date(a.date));
  res.json({ tabs, total: config.tabs.length });
});

app.get('/api/tabs/:id', (req, res) => {
  const tab = config.tabs.find(t => t.id === req.params.id);
  if (!tab) return res.status(404).json({ error: 'Tab not found' });
  res.json(tab);
});

app.get('/api/practice-log', (req, res) => {
  const log = [...config.practiceLog].sort((a, b) => new Date(b.date) - new Date(a.date));
  res.json(log);
});

// ---------- Pages ----------
app.get('/dashboard', (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'dashboard.html'))
);
app.get('/', (req, res) =>
  res.sendFile(path.join(__dirname, 'public', 'index.html'))
);

// ---------- Static ----------
app.use(express.static(path.join(__dirname, 'public')));

// ---------- Errors ----------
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