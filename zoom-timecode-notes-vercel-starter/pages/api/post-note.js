export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  try {
    const { projectId, projectKey, timecode, comment } = req.body || {};
    if (!projectId || !projectKey) return res.status(400).json({ error: 'missing project' });
    const ET_API_KEY = process.env.EDITINGTOOLS_API_KEY;
    if (!ET_API_KEY) return res.status(500).json({ error: 'Missing EDITINGTOOLS_API_KEY env' });
    const auth = 'Basic ' + Buffer.from(`apikey:${ET_API_KEY}`).toString('base64');
    const url = `https://api.editingtools.io/v2/livenotes/project/${projectId}/${projectKey}/notes`;
    const r = await fetch(url, {
      method: 'POST',
      headers: { Authorization: auth, 'Content-Type': 'application/json' },
      body: JSON.stringify({ timecode, comment, loggerName: 'Zoom App' }),
    });
    if (!r.ok) {
      const text = await r.text();
      return res.status(500).json({ error: 'ET note failed', detail: text });
    }
    return res.json({ ok: true });
  } catch (e) {
    return res.status(500).json({ error: 'Server error', detail: String(e) });
  }
}
