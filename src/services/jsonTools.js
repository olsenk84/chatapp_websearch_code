/**
 * Get a flat array of items from JSON data (e.g. YouTube channel response or plain array).
 */
export function getArrayFromJsonData(data) {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (data.videos && Array.isArray(data.videos)) return data.videos;
  if (data.items && Array.isArray(data.items)) return data.items;
  if (data.data && Array.isArray(data.data)) return data.data;
  return [data];
}

/**
 * Resolve field name to an actual key on the objects (case-insensitive, supports viewCount / view_count).
 */
function resolveField(obj, fieldName) {
  if (!obj || typeof obj !== 'object') return null;
  const keys = Object.keys(obj);
  if (keys.includes(fieldName)) return fieldName;
  const norm = (s) => String(s).toLowerCase().replace(/[\s_-]+/g, '');
  const target = norm(fieldName);
  return keys.find((k) => norm(k) === target) || fieldName;
}

/**
 * Extract numeric values for a field from an array of objects.
 */
function numericValues(arr, fieldName) {
  if (!Array.isArray(arr) || !arr.length) return [];
  const key = resolveField(arr[0], fieldName);
  const vals = [];
  for (const item of arr) {
    const v = item?.[key];
    if (v === null || v === undefined) continue;
    const n = typeof v === 'number' ? v : Number(v);
    if (!Number.isNaN(n)) vals.push(n);
  }
  return vals;
}

function median(sorted) {
  const len = sorted.length;
  if (len === 0) return NaN;
  const mid = Math.floor(len / 2);
  return len % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function fmt(n) {
  if (typeof n !== 'number' || Number.isNaN(n)) return n;
  return Math.round(n * 1e6) / 1e6;
}

/**
 * Task 7: Chat Tool — compute_stats_json(data, field).
 * Computes descriptive statistics for a numeric field in an array of video objects (e.g. Task 2 JSON).
 * Handles missing field, missing values, and non-numeric values safely.
 *
 * @param {Array<object>|object} data - Array of video objects, or object with .videos / .items / .data
 * @param {string} field - Field name (e.g. 'viewCount', 'view_count', 'likeCount')
 * @returns {{ mean, median, std, min, max, count?, field?, error? }}
 */
export function compute_stats_json(data, field) {
  const fieldName = field == null || String(field).trim() === '' ? null : String(field).trim();
  if (!fieldName) {
    return {
      mean: null,
      median: null,
      std: null,
      min: null,
      max: null,
      error: 'Missing or empty field. Provide a field name such as viewCount, likeCount, commentCount.',
    };
  }

  const arr = Array.isArray(data) ? data : getArrayFromJsonData(data);
  if (!Array.isArray(arr) || arr.length === 0) {
    return {
      mean: null,
      median: null,
      std: null,
      min: null,
      max: null,
      error: 'No data array provided or array is empty.',
    };
  }

  const vals = numericValues(arr, fieldName);
  if (vals.length === 0) {
    const sample = arr[0];
    const keys = sample && typeof sample === 'object' ? Object.keys(sample).join(', ') : 'none';
    return {
      mean: null,
      median: null,
      std: null,
      min: null,
      max: null,
      error: `No numeric values found for field "${fieldName}". Sample keys: ${keys}. Use a key like viewCount, likeCount, commentCount.`,
    };
  }

  const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
  const sorted = [...vals].sort((a, b) => a - b);
  const variance = vals.reduce((a, b) => a + (b - mean) ** 2, 0) / vals.length;
  const std = Math.sqrt(variance);
  return {
    mean: fmt(mean),
    median: fmt(median(sorted)),
    std: fmt(std),
    min: Math.min(...vals),
    max: Math.max(...vals),
    count: vals.length,
    field: fieldName,
  };
}

// ── Task 4: generateImage(prompt) ─────────────────────────────────────────────
/** Call backend image generation API; returns result for display in chat. */
export async function generateImage(prompt) {
  if (!prompt || typeof prompt !== 'string' || !String(prompt).trim()) {
    return { _imageGenerated: false, error: 'Prompt is required.' };
  }
  try {
    const base = window.location.origin;
    const res = await fetch(`${base}/api/image/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: String(prompt).trim() }),
    });
    const data = await res.json();
    if (!res.ok) return { _imageGenerated: false, error: data.error || res.statusText };
    return {
      _imageGenerated: true,
      prompt: String(prompt).trim(),
      imageUrl: data.imageUrl || (data.imageBase64 ? `data:${data.mimeType || 'image/png'};base64,${data.imageBase64}` : null),
    };
  } catch (err) {
    return { _imageGenerated: false, error: err.message };
  }
}

// ── Task 5: plot_metric_vs_time(data, metric) ──────────────────────────────────
/** Build chart data from video array: time (x) vs metric (y). Returns payload for MetricVsTimeChart. */
function resolveTimeKey(obj) {
  if (!obj || typeof obj !== 'object') return null;
  const keys = ['releaseDate', 'publishedAt', 'date', 'published_at', 'release_date'];
  for (const k of keys) {
    if (obj[k] != null) return k;
  }
  return Object.keys(obj).find((k) => /date|time|published|release/i.test(k)) || null;
}

export function plot_metric_vs_time(data, metric) {
  const arr = Array.isArray(data) ? data : getArrayFromJsonData(data);
  if (!arr?.length) return { _chartType: 'metricVsTime', error: 'No data to plot.', data: [], metric: metric || '' };
  const metricKey = resolveField(arr[0], metric || 'viewCount');
  const timeKey = resolveTimeKey(arr[0]);
  if (!timeKey) return { _chartType: 'metricVsTime', error: 'No date/time field found in data.', data: [], metric: metricKey };
  const chartData = arr
    .map((item) => {
      const rawTime = item[timeKey];
      const timeStr = rawTime == null ? '' : String(rawTime);
      const date = timeStr ? new Date(timeStr) : null;
      const timeLabel = date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString() : timeStr;
      const rawVal = item[metricKey];
      const num = typeof rawVal === 'number' ? rawVal : Number(rawVal);
      const value = Number.isNaN(num) ? 0 : num;
      return { time: timeLabel, timestamp: date?.getTime() ?? 0, value, name: timeLabel };
    })
    .sort((a, b) => a.timestamp - b.timestamp);
  return { _chartType: 'metricVsTime', data: chartData, metric: metricKey };
}

// ── Task 6: play_video(video_url, title?, thumbnail?, channel?) ─────────────────
/** Extract YouTube thumbnail from URL when not provided. */
function youtubeThumbnail(videoUrl) {
  if (!videoUrl || typeof videoUrl !== 'string') return null;
  const m = videoUrl.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return m ? `https://img.youtube.com/vi/${m[1]}/mqdefault.jpg` : null;
}

/**
 * Returns payload for VideoCard. Use when the user asks to play or show a specific video from the dataset.
 * Pass video_url (required) and optionally title, thumbnail, channel from the JSON.
 */
export function play_video(video_url, title, thumbnail, channel) {
  const url = video_url && typeof video_url === 'string' ? video_url.trim() : '';
  if (!url) return { _videoPlayer: false, error: 'video_url is required.' };
  const thumbnailUrl =
    thumbnail && typeof thumbnail === 'string' && thumbnail.trim()
      ? thumbnail.trim()
      : youtubeThumbnail(url);
  const channelName =
    channel && typeof channel === 'string' && channel.trim() ? String(channel).trim() : null;
  return {
    _videoPlayer: true,
    videoUrl: url,
    title: title && String(title).trim() ? String(title).trim() : 'Watch video',
    thumbnailUrl: thumbnailUrl || null,
    channelName: channelName || null,
  };
}

/**
 * Task 7 + Tasks 4–6: Tool declarations for Gemini.
 */
export const JSON_TOOL_DECLARATIONS = [
  {
    name: 'compute_stats_json',
    description:
      'Compute statistics (mean, median, standard deviation, min, max) for a numeric field in the user\'s attached JSON (e.g. YouTube video data). ' +
      'Call this whenever the user asks for "statistics", "averages", "average", "mean", "median", "min", "max", "standard deviation", or "summary numbers" on the JSON/video data. ' +
      'Use the exact field name from the JSON (e.g. viewCount, likeCount, commentCount).',
    parameters: {
      type: 'OBJECT',
      properties: {
        field: {
          type: 'STRING',
          description:
            'The numeric field to analyze (e.g. viewCount, likeCount, commentCount, view_count, like_count).',
        },
      },
      required: ['field'],
    },
  },
  {
    name: 'generateImage',
    description:
      'Generate an image from a text prompt. Call this when the user asks to create, generate, or draw an image (e.g. "generate an image of...", "draw a picture of...", "create an image"). ' +
      'Returns an image that will be displayed in the chat.',
    parameters: {
      type: 'OBJECT',
      properties: {
        prompt: {
          type: 'STRING',
          description: 'Full text description of the image to generate.',
        },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'plot_metric_vs_time',
    description:
      'Plot a line chart of the user\'s chosen metric (e.g. view_count, like_count, viewCount, likeCount) against video release dates from the attached YouTube JSON data. ' +
      'Use this tool when a user asks to see a graph, chart, or trend over time. The backend passes the video data; you pass the metric field name the user requested.',
    parameters: {
      type: 'OBJECT',
      properties: {
        metric: {
          type: 'STRING',
          description:
            'The numeric metric to plot on the y-axis (e.g. view_count, like_count, comment_count, viewCount, likeCount, commentCount).',
        },
      },
      required: ['metric'],
    },
  },
  {
    name: 'play_video',
    description:
      'Display a clickable card with the video thumbnail, title, and channel name. When clicked, the video opens in a new browser tab. ' +
      'Use the play_video tool when the user wants to watch or see a specific video from the dataset. ' +
      'Call it with the video URL from the attached JSON (e.g. videoUrl); pass title and channel from the same video object when available so the card shows the correct info.',
    parameters: {
      type: 'OBJECT',
      properties: {
        video_url: {
          type: 'STRING',
          description: 'Full URL of the video (e.g. videoUrl from the JSON). Required.',
        },
        title: {
          type: 'STRING',
          description: 'Optional video title from the JSON (e.g. title) to display on the card.',
        },
        thumbnail: {
          type: 'STRING',
          description: 'Optional thumbnail URL from the JSON. If omitted, a thumbnail is derived from the video URL.',
        },
        channel: {
          type: 'STRING',
          description: 'Optional channel name (e.g. channelTitle from the JSON) to display on the card.',
        },
      },
      required: ['video_url'],
    },
  },
];
