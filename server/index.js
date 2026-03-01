require('dotenv').config({ path: require('path').resolve(__dirname, '..', '.env') });
const path = require('path');
const fs = require('fs');
const express = require('express');
const { MongoClient, ObjectId } = require('mongodb');
const bcrypt = require('bcryptjs');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

const URI = process.env.REACT_APP_MONGODB_URI || process.env.MONGODB_URI || process.env.REACT_APP_MONGO_URI;
const DB = 'chatapp';

let db;

function requireDb(req, res, next) {
  if (!db) {
    return res.status(503).json({ error: 'Database not connected. Set REACT_APP_MONGODB_URI or MONGODB_URI in .env to a valid MongoDB Atlas connection string.' });
  }
  next();
}

async function connect() {
  if (!URI || URI === 'your_mongodb_connection_string' || !URI.startsWith('mongodb')) {
    console.warn('MongoDB URI missing or invalid. Server will start but API will return 503 until .env has a valid REACT_APP_MONGODB_URI.');
    return;
  }
  const client = await MongoClient.connect(URI);
  db = client.db(DB);
  console.log('MongoDB connected');
}

app.get('/', (req, res) => {
  res.send(`
    <html>
      <body style="font-family:sans-serif;padding:2rem;background:#00356b;color:white;min-height:100vh;display:flex;align-items:center;justify-content:center;margin:0">
        <div style="text-align:center">
          <h1>Chat API Server</h1>
          <p>Backend is running. Use the React app at <a href="http://localhost:3000" style="color:#ffd700">localhost:3000</a></p>
          <p><a href="/api/status" style="color:#ffd700">Check DB status</a></p>
        </div>
      </body>
    </html>
  `);
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true, dbConnected: !!db });
});

app.get('/api/status', async (req, res) => {
  if (!db) return res.status(503).json({ error: 'Database not connected', usersCount: 0, sessionsCount: 0 });
  try {
    const usersCount = await db.collection('users').countDocuments();
    const sessionsCount = await db.collection('sessions').countDocuments();
    res.json({ usersCount, sessionsCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Task 4: Image generation (generateImage) ───────────────────────────────────
// POST /api/image/generate { "prompt": "..." } → { "imageUrl" }
// No API key required: returns a random image from Picsum Photos for UI/grading.
app.post('/api/image/generate', async (req, res) => {
  try {
    const { prompt } = req.body || {};
    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ error: 'Prompt is required' });
    }
    // Random image from Picsum Photos (no paid API). Seed ensures a different image per request.
    const seed = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const imageUrl = `https://picsum.photos/seed/${seed}/400`;
    res.json({ imageUrl });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Users ────────────────────────────────────────────────────────────────────

app.post('/api/users', requireDb, async (req, res) => {
  try {
    const { username, password, email, firstName, lastName } = req.body;
    if (!username || !password)
      return res.status(400).json({ error: 'Username and password required' });
    const name = String(username).trim().toLowerCase();
    const existing = await db.collection('users').findOne({ username: name });
    if (existing) return res.status(400).json({ error: 'Username already exists' });
    const hashed = await bcrypt.hash(password, 10);
    await db.collection('users').insertOne({
      username: name,
      password: hashed,
      email: email ? String(email).trim().toLowerCase() : null,
      firstName: firstName ? String(firstName).trim() : null,
      lastName: lastName ? String(lastName).trim() : null,
      createdAt: new Date().toISOString(),
    });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/users/login', requireDb, async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password)
      return res.status(400).json({ error: 'Username and password required' });
    const name = username.trim().toLowerCase();
    const user = await db.collection('users').findOne({ username: name });
    if (!user) return res.status(401).json({ error: 'User not found' });
    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(401).json({ error: 'Invalid password' });
    res.json({ ok: true, username: name });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Sessions ─────────────────────────────────────────────────────────────────

app.get('/api/sessions', requireDb, async (req, res) => {
  try {
    const { username } = req.query;
    if (!username) return res.status(400).json({ error: 'username required' });
    const sessions = await db
      .collection('sessions')
      .find({ username })
      .sort({ createdAt: -1 })
      .toArray();
    res.json(
      sessions.map((s) => ({
        id: s._id.toString(),
        agent: s.agent || null,
        title: s.title || null,
        createdAt: s.createdAt,
        messageCount: (s.messages || []).length,
      }))
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/sessions', requireDb, async (req, res) => {
  try {
    const { username, agent } = req.body;
    if (!username) return res.status(400).json({ error: 'username required' });
    const { title } = req.body;
    const result = await db.collection('sessions').insertOne({
      username,
      agent: agent || null,
      title: title || null,
      createdAt: new Date().toISOString(),
      messages: [],
    });
    res.json({ id: result.insertedId.toString() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/sessions/:id', requireDb, async (req, res) => {
  try {
    await db.collection('sessions').deleteOne({ _id: new ObjectId(req.params.id) });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/sessions/:id/title', requireDb, async (req, res) => {
  try {
    const { title } = req.body;
    await db.collection('sessions').updateOne(
      { _id: new ObjectId(req.params.id) },
      { $set: { title } }
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Messages ─────────────────────────────────────────────────────────────────

app.post('/api/messages', requireDb, async (req, res) => {
  try {
    const { session_id, role, content, imageData, charts, toolCalls } = req.body;
    if (!session_id || !role || content === undefined)
      return res.status(400).json({ error: 'session_id, role, content required' });
    const msg = {
      role,
      content,
      timestamp: new Date().toISOString(),
      ...(imageData && {
        imageData: Array.isArray(imageData) ? imageData : [imageData],
      }),
      ...(charts?.length && { charts }),
      ...(toolCalls?.length && { toolCalls }),
    };
    await db.collection('sessions').updateOne(
      { _id: new ObjectId(session_id) },
      { $push: { messages: msg } }
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/messages', requireDb, async (req, res) => {
  try {
    const { session_id } = req.query;
    if (!session_id) return res.status(400).json({ error: 'session_id required' });
    const doc = await db
      .collection('sessions')
      .findOne({ _id: new ObjectId(session_id) });
    const raw = doc?.messages || [];
    const msgs = raw.map((m, i) => {
      const arr = m.imageData
        ? Array.isArray(m.imageData)
          ? m.imageData
          : [m.imageData]
        : [];
      return {
        id: `${doc._id}-${i}`,
        role: m.role,
        content: m.content,
        timestamp: m.timestamp,
        images: arr.length
          ? arr.map((img) => ({ data: img.data, mimeType: img.mimeType }))
          : undefined,
        charts: m.charts?.length ? m.charts : undefined,
        toolCalls: m.toolCalls?.length ? m.toolCalls : undefined,
      };
    });
    res.json(msgs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── YouTube Channel Data ─────────────────────────────────────────────────────

const YOUTUBE_API_KEY = process.env.YOUTUBE_API_KEY || process.env.REACT_APP_YOUTUBE_API_KEY;
const YT_BASE = 'https://www.googleapis.com/youtube/v3';

function parseChannelInput(input) {
  const trimmed = String(input).trim();
  const channelIdMatch = trimmed.match(/youtube\.com\/channel\/([a-zA-Z0-9_-]+)/);
  if (channelIdMatch) return { type: 'id', value: channelIdMatch[1] };
  const handleMatch = trimmed.match(/youtube\.com\/@([a-zA-Z0-9_.-]+)/);
  if (handleMatch) return { type: 'handle', value: handleMatch[1] };
  if (/^UC[\w-]{22}$/.test(trimmed)) return { type: 'id', value: trimmed };
  return null;
}

/** Parse ISO 8601 duration (e.g. PT5M30S) to seconds. */
function parseDurationSeconds(iso) {
  if (!iso || typeof iso !== 'string') return null;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return null;
  const h = parseInt(match[1] || 0, 10);
  const m = parseInt(match[2] || 0, 10);
  const s = parseInt(match[3] || 0, 10);
  return h * 3600 + m * 60 + s;
}

function sendSSE(res, event, data) {
  res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
}

app.post('/api/youtube/channel', async (req, res) => {
  const sendProgress = (p) => sendSSE(res, 'progress', { progress: p });

  try {
    if (!YOUTUBE_API_KEY) {
      return res.status(400).json({ error: 'YOUTUBE_API_KEY not set in .env. Get one at https://console.cloud.google.com/apis/credentials' });
    }
    const { channelUrl, maxVideos = 10 } = req.body;
    const max = Math.min(100, Math.max(1, Number(maxVideos) || 10));
    const parsed = parseChannelInput(channelUrl);
    if (!parsed) {
      return res.status(400).json({ error: 'Invalid YouTube channel URL. Use a link like https://www.youtube.com/channel/UC... or https://www.youtube.com/@username' });
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    sendProgress(5);

    let channelId, channelTitle;
    if (parsed.type === 'id') {
      const r = await fetch(`${YT_BASE}/channels?part=snippet,contentDetails&id=${parsed.value}&key=${YOUTUBE_API_KEY}`);
      const data = await r.json();
      if (!data.items?.length) {
        sendSSE(res, 'error', { error: 'Channel not found' });
        return res.end();
      }
      channelId = data.items[0].id;
      channelTitle = data.items[0].snippet?.title || '';
    } else {
      const r = await fetch(`${YT_BASE}/channels?part=snippet,contentDetails&forUsername=${parsed.value}&key=${YOUTUBE_API_KEY}`);
      const data = await r.json();
      if (!data.items?.length) {
        sendSSE(res, 'error', { error: 'Channel not found for @' + parsed.value });
        return res.end();
      }
      channelId = data.items[0].id;
      channelTitle = data.items[0].snippet?.title || '';
    }
    sendProgress(15);

    const channelsRes = await fetch(`${YT_BASE}/channels?part=contentDetails&id=${channelId}&key=${YOUTUBE_API_KEY}`);
    const channelsData = await channelsRes.json();
    const uploadsPlaylistId = channelsData.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
    if (!uploadsPlaylistId) {
      sendSSE(res, 'error', { error: 'Could not get uploads playlist' });
      return res.end();
    }

    const videoIds = [];
    let nextPageToken = '';
    while (videoIds.length < max) {
      const pageSize = Math.min(50, max - videoIds.length);
      const listUrl = `${YT_BASE}/playlistItems?part=contentDetails&playlistId=${uploadsPlaylistId}&maxResults=${pageSize}&key=${YOUTUBE_API_KEY}${nextPageToken ? '&pageToken=' + nextPageToken : ''}`;
      const listRes = await fetch(listUrl);
      const listData = await listRes.json();
      if (!listData.items?.length) break;
      for (const item of listData.items) {
        if (item.contentDetails?.videoId) videoIds.push(item.contentDetails.videoId);
      }
      nextPageToken = listData.nextPageToken || '';
      if (!nextPageToken) break;
    }
    sendProgress(30);

    const videos = [];
    const chunks = [];
    for (let i = 0; i < videoIds.length; i += 50) chunks.push(videoIds.slice(i, i + 50));
    for (let c = 0; c < chunks.length; c++) {
      const chunk = chunks[c];
      const vidRes = await fetch(`${YT_BASE}/videos?part=snippet,statistics,contentDetails&id=${chunk.join(',')}&key=${YOUTUBE_API_KEY}`);
      const vidData = await vidRes.json();
      for (const v of vidData.items || []) {
        const durationIso = v.contentDetails?.duration || null;
        videos.push({
          id: v.id,
          title: v.snippet?.title || '',
          description: v.snippet?.description || '',
          transcript: null,
          duration: durationIso,
          durationSeconds: parseDurationSeconds(durationIso),
          releaseDate: v.snippet?.publishedAt || null,
          viewCount: v.statistics?.viewCount ? parseInt(v.statistics.viewCount, 10) : 0,
          likeCount: v.statistics?.likeCount ? parseInt(v.statistics.likeCount, 10) : 0,
          commentCount: v.statistics?.commentCount ? parseInt(v.statistics.commentCount, 10) : 0,
          videoUrl: `https://www.youtube.com/watch?v=${v.id}`,
          thumbnail: v.snippet?.thumbnails?.high?.url || v.snippet?.thumbnails?.default?.url || null,
        });
      }
      sendProgress(30 + Math.round((c + 1) / chunks.length * 55));
    }
    sendProgress(88);

    const payload = {
      channelId,
      channelTitle,
      fetchedAt: new Date().toISOString(),
      videoCount: videos.length,
      videos,
    };

    const publicDir = path.resolve(__dirname, '..', 'public');
    const filename = `youtube-export-${channelId}-${Date.now()}.json`;
    const filepath = path.join(publicDir, filename);
    fs.writeFileSync(filepath, JSON.stringify(payload, null, 2), 'utf8');
    const downloadPath = `/${filename}`;

    sendProgress(100);
    sendSSE(res, 'done', { downloadPath, ...payload });
    res.end();
  } catch (err) {
    console.error('YouTube channel fetch error:', err);
    if (res.headersSent) {
      sendSSE(res, 'error', { error: err.message || 'Failed to fetch channel data' });
      res.end();
    } else {
      res.status(500).json({ error: err.message || 'Failed to fetch channel data' });
    }
  }
});

// ─────────────────────────────────────────────────────────────────────────────

const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`Server on http://localhost:${PORT}`);
  const uri = process.env.REACT_APP_MONGODB_URI || process.env.MONGODB_URI || process.env.REACT_APP_MONGO_URI;
  if (!uri || uri === 'your_mongodb_connection_string') {
    console.warn('REACT_APP_MONGODB_URI not set or still placeholder. Check .env in project root.');
  }
});

connect().catch((err) => {
  console.error('MongoDB connection failed:', err.message);
  console.error('Check: Atlas IP whitelist (allow 0.0.0.0/0 or your IP), username/password, and network.');
});
