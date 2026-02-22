// ═══════════════════════════════════════════════
//  EduIslam Forum Backend — Node/Express
//  npm install && node server.js
// ═══════════════════════════════════════════════
const express = require('express');
const cors    = require('cors');
const fs      = require('fs');
const path    = require('path');
const { v4: uuidv4 } = require('uuid');

// ── Config ─────────────────────────────────────
const PORT          = process.env.PORT || 3000;
const FORUM_API_KEY = process.env.FORUM_API_KEY || 'CHANGE_ME_SIMPLE_SECRET'; // ← même valeur que dans le HTML
const DB_FILE       = path.join(__dirname, 'forum_data.json');

// ── Persistence helpers ─────────────────────────
function loadDB() {
  try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); }
  catch (_) { return { posts: [] }; }
}
function saveDB(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

// ── Express setup ───────────────────────────────
const app = express();
app.use(cors());          // autorise les requêtes depuis n'importe quel domaine
app.use(express.json());

// ── Auth middleware ─────────────────────────────
function checkKey(req, res, next) {
  const key = req.headers['x-forum-key'];
  if (key !== FORUM_API_KEY) return res.status(401).json({ error: 'Unauthorized' });
  next();
}

// ── Routes ──────────────────────────────────────

// GET /forum/posts
app.get('/forum/posts', checkKey, (req, res) => {
  const db = loadDB();
  res.json(db.posts);
});

// POST /forum/posts
app.post('/forum/posts', checkKey, (req, res) => {
  const { title, body, category, authorId, authorName, authorEmoji } = req.body;
  if (!title || !body) return res.status(400).json({ error: 'title and body required' });
  const db = loadDB();
  const post = {
    id:          'p_' + uuidv4(),
    title,
    body,
    category:    category || 'question',
    authorId:    authorId || 'anon',
    authorName:  authorName || 'Apprenant',
    authorEmoji: authorEmoji || '🧑',
    createdAt:   new Date().toISOString(),
    likes:       0,
    likedBy:     [],
    replies:     []
  };
  db.posts.unshift(post);
  saveDB(db);
  res.status(201).json(post);
});

// POST /forum/posts/:id/reply
app.post('/forum/posts/:id/reply', checkKey, (req, res) => {
  const { body, authorId, authorName, authorEmoji, isAI } = req.body;
  if (!body) return res.status(400).json({ error: 'body required' });
  const db   = loadDB();
  const post = db.posts.find(p => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found' });
  post.replies.push({
    id:          'r_' + uuidv4(),
    body,
    authorId:    authorId || 'anon',
    authorName:  authorName || 'Apprenant',
    authorEmoji: authorEmoji || '🧑',
    createdAt:   new Date().toISOString(),
    isAI:        !!isAI
  });
  saveDB(db);
  res.json(post);
});

// POST /forum/posts/:id/like  (toggle)
app.post('/forum/posts/:id/like', checkKey, (req, res) => {
  const { userId } = req.body;
  if (!userId) return res.status(400).json({ error: 'userId required' });
  const db   = loadDB();
  const post = db.posts.find(p => p.id === req.params.id);
  if (!post) return res.status(404).json({ error: 'Post not found' });
  if (!post.likedBy) post.likedBy = [];
  const idx = post.likedBy.indexOf(userId);
  if (idx === -1) { post.likedBy.push(userId); post.likes++; }
  else            { post.likedBy.splice(idx, 1); post.likes = Math.max(0, post.likes - 1); }
  saveDB(db);
  res.json(post);
});

// DELETE /forum/posts/:id
app.delete('/forum/posts/:id', checkKey, (req, res) => {
  const db = loadDB();
  const before = db.posts.length;
  db.posts = db.posts.filter(p => p.id !== req.params.id);
  if (db.posts.length === before) return res.status(404).json({ error: 'Post not found' });
  saveDB(db);
  res.json({ deleted: req.params.id });
});

// ── Start ───────────────────────────────────────
app.listen(PORT, () => {
  console.log(`✅ EduIslam Forum API running on port ${PORT}`);
  console.log(`   FORUM_API_KEY = "${FORUM_API_KEY}"`);
});
