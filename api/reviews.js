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

function extractReviews(html) {
  const cleaned = html.replace(/\n|\r|\t/g, ' ');
  const blocks = [
    ...cleaned.matchAll(/business-review-view[^]*?(?=business-review-view|footer|<\/body>)/g)
  ].map(match => match[0]);

  const reviews = [];

  for (const block of blocks) {
    const author =
      pick(block, [
        /business-review-view__author[^>]*>(.*?)</i,
        /orgpage-header-review__author[^>]*>(.*?)</i
      ]) || 'Аноним';

    const date =
      pick(block, [
        /business-review-view__date[^>]*>(.*?)</i
      ]) || '';

    const text =
      pick(block, [
        /business-review-view__body-text[^>]*>(.*?)</i,
        /span[^>]*class="[^"]*spoiler-view__text[^"]*"[^>]*>(.*?)</i
      ]) || '';

    const ratingRaw =
      pick(block, [
        /rating[^>]*aria-label="([^"]+)"/i,
        /business-rating-badge-view__rating-text[^>]*>(.*?)</i
      ]) || '5';

    const review = {
      author: htmlToText(author),
      date: htmlToText(date),
      text: htmlToText(text),
      rating: normalizeRating(htmlToText(ratingRaw))
    };

    if (review.text && review.text.length > 20) {
      reviews.push(review);
    }
  }

  return uniqueByText(reviews).slice(0, 8);
}

function pick(source, patterns) {
  for (const pattern of patterns) {
    const match = source.match(pattern);
    if (match && match[1]) return match[1];
  }
  return '';
}

function htmlToText(value) {
  return value
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeRating(value) {
  const match = value.match(/([1-5](?:[.,]\d)?)/);
  return match ? match[1].replace(',', '.') : '5';
}

function uniqueByText(items) {
  const seen = new Set();
  return items.filter(item => {
    const key = item.text.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
