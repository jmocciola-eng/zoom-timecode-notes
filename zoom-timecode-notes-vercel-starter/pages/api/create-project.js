export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  try {
    const { name = 'Zoom Notes Session', framerate = 30 } = req.body || {};
    const ET_API_KEY = process.env.EDITINGTOOLS_API_KEY;
    if (!ET_API_KEY) return res.status(500).json({ error: 'Missing EDITINGTOOLS_API_KEY env' });
    const auth = 'Basic ' + Buffer.from(`apikey:${ET_API_KEY}`).toString('base64');
    const r = await fetch('https://api.editingtools.io/v2/livenotes/project', {
      method: 'POST',
      headers: { Authorization: auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, framerate: String(framerate), type: 'live', loggerName: 'Zoom App' }),
    });
    if (!r.ok) {
      const text = await r.text();
      return res.status(500).json({ error: 'ET create failed', detail: text });
    }
    const j = await r.json();
    const { projectId, projectKey } = j.data;
    return res.json({ projectId, projectKey });
  } catch (e) {
    return res.status(500).json({ error: 'Server error', detail: String(e) });
  }
}
