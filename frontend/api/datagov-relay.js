// Vercel serverless function that relays e-NAM / Agmarknet requests to data.gov.in.
//
// Why: api.data.gov.in refuses connections from outside India, and the FastAPI
// backend runs on Render (outside India). This function runs in Vercel's Mumbai
// region (see "regions" in vercel.json), so data.gov.in accepts the request.
//
// Only the single mandi-price resource is relayed, so this cannot be used as an
// open proxy. If DATA_GOV_RELAY_TOKEN is set in Vercel, callers must send the
// same value in the X-Relay-Token header.

const UPSTREAM =
  'https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const expectedToken = (process.env.DATA_GOV_RELAY_TOKEN || '').trim();
  if (expectedToken && req.headers['x-relay-token'] !== expectedToken) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }

  const incoming = new URL(req.url, 'http://relay.local');
  const target = new URL(UPSTREAM);
  incoming.searchParams.forEach((value, key) => {
    target.searchParams.append(key, value);
  });

  try {
    const upstream = await fetch(target, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'FairFarm-Relay/1.0',
      },
      signal: AbortSignal.timeout(25000),
    });
    const body = await upstream.text();
    res.status(upstream.status);
    res.setHeader(
      'Content-Type',
      upstream.headers.get('content-type') || 'application/json',
    );
    res.setHeader('Cache-Control', 'no-store');
    res.send(body);
  } catch (err) {
    // Never echo the URL back: it contains the API key.
    res.status(502).json({
      error: 'Relay could not reach data.gov.in',
      detail: err && err.name ? err.name : 'FetchError',
    });
  }
}
