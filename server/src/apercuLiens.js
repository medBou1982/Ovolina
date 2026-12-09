// Aperçu des liens partagés (Facebook, WhatsApp, X, LinkedIn…) : ces réseaux ne lisent pas le JavaScript,
// le serveur ajoute donc directement dans la page le titre, le résumé et la photo de la recette, du produit ou de l'article.
import fs from 'node:fs';
import { query } from './db.js';

const echapper = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const court = (s, n = 200) => { const t = String(s ?? '').replace(/[#*_>\-\n\r]+/g, ' ').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

let cache = { mtime: 0, html: '' };
function lireIndex(fichier) {
  const m = fs.statSync(fichier).mtimeMs;
  if (m !== cache.mtime) cache = { mtime: m, html: fs.readFileSync(fichier, 'utf8') };
  return cache.html;
}

async function infos(chemin) {
  let m = chemin.match(/^\/recettes\/([^/]+)\/?$/);
  if (m) {
    const { rows } = await query('SELECT titre, resume, image FROM recettes WHERE slug = $1 AND actif', [decodeURIComponent(m[1])]);
    if (rows[0]) return { titre: `${rows[0].titre} – Recette Ovolina`, description: rows[0].resume || `Recette ${rows[0].titre} avec les œufs Ovolina.`, image: rows[0].image, type: 'article' };
  }
  m = chemin.match(/^\/produits\/([^/]+)\/?$/);
  if (m) {
    const { rows } = await query('SELECT nom, resume, image FROM produits WHERE slug = $1 AND actif', [decodeURIComponent(m[1])]);
    if (rows[0]) return { titre: `Œufs ${rows[0].nom} – Ovolina`, description: rows[0].resume, image: rows[0].image, type: 'product' };
  }
  m = chemin.match(/^\/blog\/([^/]+)\/?$/);
  if (m) {
    const { rows } = await query('SELECT titre, extrait, contenu, image FROM articles WHERE slug = $1 AND publie AND publie_le <= NOW()', [decodeURIComponent(m[1])]);
    if (rows[0]) return { titre: `${rows[0].titre} – Ovolina`, description: rows[0].extrait || rows[0].contenu, image: rows[0].image, type: 'article' };
  }
  return null;
}

export async function pageAvecApercu(req, fichierIndex) {
  const html = lireIndex(fichierIndex);
  let i = null;
  try { i = await infos(req.path); } catch { /* base indisponible : page normale */ }
  const origine = `${req.protocol}://${req.get('host')}`;
  const titre = i?.titre || 'Ovolina – Bien Sûr Bnina';
  const description = court(i?.description || 'Ovolina : production, conditionnement et distribution d’œufs frais de qualité en Tunisie.');
  const image = new URL(i?.image || '/images/heros.webp', origine).href;
  const metas = [
    `<meta property="og:site_name" content="Ovolina" />`,
    `<meta property="og:locale" content="fr_FR" />`,
    `<meta property="og:type" content="${i?.type || 'website'}" />`,
    `<meta property="og:title" content="${echapper(titre)}" />`,
    `<meta property="og:description" content="${echapper(description)}" />`,
    `<meta property="og:url" content="${echapper(origine + req.path)}" />`,
    `<meta property="og:image" content="${echapper(image)}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<link rel="canonical" href="${echapper(origine + req.path)}" />`
  ].join('\n    ');
  let page = html.replace('</head>', `    ${metas}\n  </head>`);
  if (i) {
    page = page.replace(/<title>[^<]*<\/title>/, `<title>${echapper(titre)}</title>`)
      .replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${echapper(description)}"`);
  }
  return page;
}
