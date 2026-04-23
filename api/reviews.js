function setCors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
}

export default async function handler(req, res) {
  setCors(res);

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const apiKey = process.env.ZENROWS_API_KEY;
  const targetUrl = 'https://yandex.ru/profile/90444210208?lang=ru';

  if (!apiKey) {
    return res.status(500).json({
      ok: false,
      error: 'ZENROWS_API_KEY is not configured'
    });
  }

  try {
    const apiUrl = new URL('https://api.zenrows.com/v1/');
    apiUrl.searchParams.set('apikey', apiKey);
    apiUrl.searchParams.set('url', targetUrl);
    apiUrl.searchParams.set('js_render', 'true');
    apiUrl.searchParams.set('wait', '4000');

    const response = await fetch(apiUrl.toString(), {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0'
      }
    });

    const html = await response.text();

    if (!response.ok) {
      return res.status(response.status).json({
        ok: false,
        error: 'ZenRows request failed',
        status: response.status,
        details: html.slice(0, 500)
      });
    }

    const reviews = extractReviews(html);

    res.setHeader('Cache-Control', 's-maxage=3600, stale-while-revalidate=86400');

    return res.status(200).json({
      ok: true,
      count: reviews.length,
      reviews
    });
  } catch (error) {
    return res.status(500).json({
      ok: false,
      error: 'Internal error',
      details: error instanceof Error ? error.message : String(error)
    });
  }
}
