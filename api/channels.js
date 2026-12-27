// Vercel function: GET /api/channels. Reads YOUTUBE_API_KEY, cached on Vercel's CDN for 24h.
const QUERIES = ['cartoon', 'cartoons for kids', 'cartoon network', 'animated series', 'animation channel',
  'kids cartoon', 'nursery rhymes cartoon', 'funny cartoon', '3d cartoon', '2d animation cartoon',
  'classic cartoons', 'moral stories cartoon', 'superhero cartoon', 'animal cartoon',
  'kartun', 'kartun kanak-kanak', 'animasi', 'kartun melayu', 'kartun anak',
  'कार्टून', 'கார்ட்டூன்', 'কার্টুন', 'کارٹون', 'کرتون', '动画片', 'アニメ カートゥーン', '만화 애니메이션',
  'การ์ตูน', 'hoạt hình', 'dibujos animados', 'desenho animado', 'dessin animé', 'zeichentrick',
  'мультфильмы', 'çizgi film'];

async function yt(path, params) {
  const query = new URLSearchParams({ ...params, key: process.env.YOUTUBE_API_KEY });
  const r = await fetch(`https://www.googleapis.com/youtube/v3/${path}?${query}`);
  if (!r.ok) throw new Error(`YouTube ${path} ${r.status}`);
  return r.json();
}

module.exports = async (req, res) => {
  try {
    if (!process.env.YOUTUBE_API_KEY) throw new Error('YOUTUBE_API_KEY is not set');
    const found = await Promise.allSettled(QUERIES.map(q =>
      yt('search', { part: 'snippet', type: 'channel', maxResults: 50, q })));
    const ids = [...new Set(found.flatMap(f =>
      f.status === 'fulfilled' ? f.value.items.map(i => i.id.channelId) : []))];
    if (!ids.length) throw new Error(found[0].reason?.message || 'No channels returned');

    const batches = [];
    for (let n = 0; n < ids.length; n += 50) batches.push(ids.slice(n, n + 50).join(','));
    const pages = await Promise.all(batches.map(id =>
      yt('channels', { part: 'snippet,statistics', maxResults: 50, id })));

    const channels = pages.flatMap(p => p.items || []).map(({ id, snippet: s, statistics: st = {} }) => ({
      id, title: s.title, handle: s.customUrl || '', country: s.country || '',
      thumb: (s.thumbnails?.medium || s.thumbnails?.default)?.url || '',
      subscribers: st.hiddenSubscriberCount ? null : Number(st.subscriberCount || 0),
      videos: Number(st.videoCount || 0), views: Number(st.viewCount || 0)
    }));
    const partial = found.some(f => f.status === 'rejected');
    res.setHeader('Cache-Control', `public, s-maxage=${partial ? 3600 : 86400}, stale-while-revalidate=86400`);
    res.status(200).json({ updated: new Date().toISOString().slice(0, 10), channels });
  } catch (e) {
    res.setHeader('Cache-Control', 'public, s-maxage=600');
    res.status(502).json({ error: e.message });
  }
};
