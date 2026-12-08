// Mode « site en construction » : le public voit une page d'attente,
// l'équipe accède au vrai site (et à l'administration) par un lien secret.
//
// Dans server/.env :
//   CONSTRUCTION=1
//   APERCU_CLE=une-longue-cle-secrete
// Lien d'accès : https://votre-domaine/apercu/<APERCU_CLE>  (valable 30 jours sur ce navigateur)
import crypto from 'node:crypto';
import { query } from './db.js';

const COOKIE = 'ovolina_apercu';
const DUREE = 30 * 24 * 3600; // secondes

// Fichiers utilisés par la page d'attente elle-même
const LIBRES = ['/logo.png', '/favicon.svg', '/images/'];

const egal = (a, b) => {
  const x = Buffer.from(String(a)), y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

function lireCookie(req) {
  const m = (req.headers.cookie || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : '';
}

const echapper = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function coordonnees() {
  try {
    const { rows } = await query(`SELECT cle, valeur FROM parametres WHERE cle IN ('email', 'telephone')`);
    return Object.fromEntries(rows.map((r) => [r.cle, r.valeur]));
  } catch { return {}; }
}

function page({ email, telephone }) {
  const tel = telephone ? `<a href="tel:${echapper(telephone.replace(/\s/g, ''))}">${echapper(telephone)}</a>` : '';
  const mail = email ? `<a href="mailto:${echapper(email)}">${echapper(email)}</a>` : '';
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#F8C800">
<title>Ovolina – Bientôt en ligne</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Outfit:wght@700;800&family=DM+Sans:wght@400;500&family=Caveat:wght@700&display=swap">
<style>
  *{box-sizing:border-box;margin:0}
  body{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px 16px;
    font-family:'DM Sans',system-ui,sans-serif;color:#1f2a22;
    background:radial-gradient(circle at 50% 35%,#FFE066 0%,#F8C800 55%,#EDB800 100%)}
  .carte{width:100%;max-width:560px;background:#fff;border-radius:28px;padding:44px 32px 36px;text-align:center;
    box-shadow:0 24px 70px rgba(0,74,39,.22);animation:entree .8s cubic-bezier(.3,1.4,.5,1) both}
  .oeuf{width:64px;height:78px;margin:0 auto 14px;animation:balance 3s ease-in-out infinite;transform-origin:50% 90%}
  img.logo{width:200px;max-width:70%;height:auto;display:block;margin:0 auto 8px}
  .slogan{font-family:'Caveat',cursive;font-size:30px;color:#004A27;margin-bottom:22px}
  h1{font-family:'Outfit',sans-serif;font-weight:800;font-size:clamp(24px,5vw,32px);color:#004A27;line-height:1.2;margin-bottom:12px}
  p{font-size:17px;line-height:1.6;color:#4a5a4f}
  .barre{height:10px;border-radius:10px;background:#f3efe0;overflow:hidden;margin:26px auto 28px;max-width:320px}
  .barre span{display:block;height:100%;width:40%;border-radius:10px;background:linear-gradient(90deg,#F8C800,#004A27);animation:charge 2.4s ease-in-out infinite}
  .contact{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
  .contact a{display:inline-block;padding:10px 18px;border-radius:999px;background:#004A27;color:#fff;text-decoration:none;font-weight:500;font-size:15px}
  .contact a:hover{background:#00663a}
  @keyframes entree{from{opacity:0;transform:translateY(30px) scale(.96)}}
  @keyframes balance{0%,100%{transform:rotate(-6deg)}50%{transform:rotate(6deg)}}
  @keyframes charge{0%{transform:translateX(-100%)}100%{transform:translateX(250%)}}
  @media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
</head>
<body>
  <main class="carte">
    <svg class="oeuf" viewBox="0 0 64 78" aria-hidden="true"><ellipse cx="32" cy="42" rx="28" ry="34" fill="#FFF8E7" stroke="#F8C800" stroke-width="4"/><ellipse cx="22" cy="30" rx="6" ry="10" fill="#fff"/></svg>
    <img class="logo" src="/logo.png" alt="Ovolina">
    <div class="slogan">Bien sûr Bnina !</div>
    <h1>Notre nouveau site arrive bientôt</h1>
    <p>Nous préparons un tout nouvel espace pour vous présenter nos œufs, nos recettes et nos actualités.</p>
    <div class="barre"><span></span></div>
    ${tel || mail ? `<div class="contact">${tel}${mail}</div>` : ''}
  </main>
</body>
</html>`;
}

export function modeConstruction() {
  const actif = /^(1|true|oui|on)$/i.test(process.env.CONSTRUCTION || '');
  const cle = (process.env.APERCU_CLE || '').trim();
  if (!actif) return (req, res, next) => next();
  if (cle.length < 12) {
    console.warn('CONSTRUCTION=1 mais APERCU_CLE absente ou trop courte (12 caractères minimum) : site public fermé, aucun accès par lien.');
  } else {
    console.log('Mode construction actif : le public voit la page d\'attente.');
  }

  return async (req, res, next) => {
    // Lien secret : pose le cookie d'accès puis renvoie à l'accueil
    const m = req.path.match(/^\/apercu\/([^/]+)\/?$/);
    if (m) {
      if (cle.length >= 12 && egal(decodeURIComponent(m[1]), cle)) {
        res.cookie(COOKIE, cle, { maxAge: DUREE * 1000, httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/' });
        res.set('Cache-Control', 'no-store');
        return res.redirect(302, '/');
      }
    } else {
      if (cle.length >= 12 && egal(lireCookie(req), cle)) return next();
      if (LIBRES.some((p) => (p.endsWith('/') ? req.path.startsWith(p) : req.path === p))) return next();
    }

    res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex', 'Retry-After': '86400' });
    if (req.path.startsWith('/api/') || req.path.startsWith('/uploads/')) {
      return res.status(503).json({ error: 'Site en construction' });
    }
    res.status(503).type('html').send(page(await coordonnees()));
  };
}
