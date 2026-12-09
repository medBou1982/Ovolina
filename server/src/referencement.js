// Référencement : /robots.txt et /sitemap.xml (liste des pages publiques, générée depuis la base)
import { Router } from 'express';
import { query } from './db.js';

const router = Router();
const enConstruction = () => /^(1|true|oui|on)$/i.test(process.env.CONSTRUCTION || '');
const origine = (req) => `${req.protocol}://${req.get('host')}`;
const echapper = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
const jour = (d) => new Date(d).toISOString().slice(0, 10);

router.get('/robots.txt', (req, res) => {
  res.type('text/plain').set('Cache-Control', 'public, max-age=3600');
  // Site en construction : on demande aux moteurs de ne rien explorer pour l'instant
  if (enConstruction()) return res.send('User-agent: *\nDisallow: /\n');
  res.send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${origine(req)}/sitemap.xml\n`);
});

router.get('/sitemap.xml', async (req, res, next) => {
  try {
    const o = origine(req);
    const [p, r, a] = await Promise.all([
      query('SELECT slug, modifie_le FROM produits WHERE actif ORDER BY ordre, nom'),
      query('SELECT slug, modifie_le FROM recettes WHERE actif ORDER BY ordre, titre'),
      query('SELECT slug, modifie_le FROM articles WHERE publie AND publie_le <= NOW() ORDER BY publie_le DESC')
    ]);
    const urls = [
      { loc: '/', priorite: '1.0' },
      { loc: '/produits', priorite: '0.9' },
      { loc: '/recettes', priorite: '0.8' },
      { loc: '/blog', priorite: '0.7' },
      { loc: '/contact', priorite: '0.6' },
      ...p.rows.map((x) => ({ loc: `/produits/${x.slug}`, maj: x.modifie_le, priorite: '0.8' })),
      ...r.rows.map((x) => ({ loc: `/recettes/${x.slug}`, maj: x.modifie_le, priorite: '0.6' })),
      ...a.rows.map((x) => ({ loc: `/blog/${x.slug}`, maj: x.modifie_le, priorite: '0.6' }))
    ];
    const corps = urls.map((u) =>
      `  <url><loc>${echapper(o + u.loc)}</loc>${u.maj ? `<lastmod>${jour(u.maj)}</lastmod>` : ''}<priority>${u.priorite}</priority></url>`
    ).join('\n');
    res.type('application/xml').set('Cache-Control', 'public, max-age=3600')
      .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${corps}\n</urlset>\n`);
  } catch (e) { next(e); }
});

export default router;
