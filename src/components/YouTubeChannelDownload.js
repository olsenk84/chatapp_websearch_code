import { useState } from 'react';
import './YouTubeChannelDownload.css';

const API = process.env.REACT_APP_API_URL || '';

export default function YouTubeChannelDownload({ username, onLogout }) {
  const [channelUrl, setChannelUrl] = useState('');
  const [maxVideos, setMaxVideos] = useState(10);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');

  const handleDownload = async () => {
    const url = channelUrl.trim();
    const count = Math.min(100, Math.max(1, Number(maxVideos) || 10));
    if (!url) {
      setError('Please enter a YouTube channel URL.');
      return;
    }

    setError('');
    setLoading(true);
    setProgress(0);
    try {
      const res = await fetch(`${API}/api/youtube/channel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelUrl: url, maxVideos: count }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || res.statusText);
      }
      if (res.headers.get('content-type')?.includes('text/event-stream')) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let currentEvent = null;
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop() || '';
          for (const line of lines) {
            if (line.startsWith('event: ')) currentEvent = line.slice(7).trim();
            if (line.startsWith('data: ') && currentEvent) {
              try {
                const data = JSON.parse(line.slice(6));
                if (currentEvent === 'progress' && typeof data.progress === 'number') {
                  setProgress(data.progress);
                } else if (currentEvent === 'done') {
                  const jsonString = JSON.stringify(
                    { channelId: data.channelId, channelTitle: data.channelTitle, fetchedAt: data.fetchedAt, videoCount: data.videoCount, videos: data.videos },
                    null,
                    2
                  );
                  const blob = new Blob([jsonString], { type: 'application/json' });
                  const blobUrl = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = blobUrl;
                  a.download = `youtube-channel-${data.channelId || 'data'}-${new Date().toISOString().slice(0, 10)}.json`;
                  a.click();
                  URL.revokeObjectURL(blobUrl);
                  setProgress(100);
                } else if (currentEvent === 'error') {
                  throw new Error(data.error || 'Download failed');
                }
              } catch (e) {
                if (e instanceof SyntaxError) continue;
                throw e;
              }
              currentEvent = null;
            }
          }
        }
      } else {
        const data = await res.json();
        setProgress(90);
        const jsonString = JSON.stringify(data, null, 2);
        const blob = new Blob([jsonString], { type: 'application/json' });
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = `youtube-channel-${data.channelId || 'data'}-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(blobUrl);
        setProgress(100);
      }
    } catch (err) {
      setError(err.message || 'Download failed');
      setProgress(0);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="youtube-download-layout">
      <aside className="youtube-sidebar">
        <h1 className="youtube-sidebar-title">YouTube Channel Download</h1>
        <div className="youtube-sidebar-footer">
          <span className="youtube-sidebar-username">{username}</span>
          <button onClick={onLogout} className="youtube-sidebar-logout">
            Log out
          </button>
        </div>
      </aside>
      <main className="youtube-main">
        <div className="youtube-card">
          <h2 className="youtube-card-title">Download channel data</h2>
          <p className="youtube-card-desc">
            Enter a YouTube channel URL to fetch video metadata (title, views, likes, comments, etc.) and save it as a JSON file.
          </p>
          <div className="youtube-form">
            <label className="youtube-label">YouTube channel URL</label>
            <input
              type="url"
              className="youtube-input"
              placeholder="https://www.youtube.com/channel/UC... or https://www.youtube.com/@username"
              value={channelUrl}
              onChange={(e) => setChannelUrl(e.target.value)}
              disabled={loading}
            />
            <label className="youtube-label">Max videos (1–100)</label>
            <input
              type="number"
              className="youtube-input youtube-input-num"
              min={1}
              max={100}
              value={maxVideos}
              onChange={(e) => setMaxVideos(Math.min(100, Math.max(1, parseInt(e.target.value, 10) || 10)))}
              disabled={loading}
            />
            {error && <p className="youtube-error">{error}</p>}
            <div className="youtube-progress-wrap">
              <p className="youtube-progress-label">
                {loading ? `Downloading… ${progress}%` : progress >= 100 ? 'Complete' : 'Ready'}
              </p>
              <div className="youtube-progress-bar">
                <div className="youtube-progress-fill" style={{ width: `${progress}%` }} />
              </div>
            </div>
            <button
              type="button"
              className="youtube-btn"
              onClick={handleDownload}
              disabled={loading || !channelUrl.trim()}
            >
              {loading ? 'Downloading…' : 'Download Channel Data'}
            </button>
          </div>
          <p className="youtube-hint">
            Requires YOUTUBE_API_KEY in the server .env. Get a key at{' '}
            <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noopener noreferrer">
              Google Cloud Console
            </a>
            . Transcripts are not included (API limitation).
          </p>
        </div>
      </main>
    </div>
  );
}
