import { useState } from 'react';

// Boutons de partage sur les réseaux sociaux (aucun script externe : de simples liens)
const RESEAUX = [
  {
    nom: 'Facebook', couleur: '#1877F2',
    lien: (u) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}`,
    icone: <path d="M14 8h3V4h-3c-2.8 0-4.5 1.8-4.5 4.6V11H7v4h2.5v9h4v-9H16l.6-4h-3.1V8.9c0-.6.3-.9.9-.9z" />
  },
  {
    nom: 'WhatsApp', couleur: '#25D366',
    lien: (u, t) => `https://wa.me/?text=${encodeURIComponent(`${t} ${u}`)}`,
    icone: <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.3-.5.1-1 .1-1.7-.1a13 13 0 0 1-1.5-.6 12 12 0 0 1-4.6-4.1c-.4-.5-.9-1.4-.9-2.3s.5-1.4.7-1.6c.2-.2.4-.3.6-.3h.4c.1 0 .3 0 .5.4l.7 1.6c.1.1.1.3 0 .4l-.2.4-.3.4c-.1.1-.2.3-.1.5.1.2.6 1 1.3 1.6.9.8 1.6 1 1.8 1.1.2.1.4.1.5-.1l.7-.9c.2-.2.3-.2.5-.1l1.6.8c.2.1.4.2.4.3.1.1.1.6-.1 1.1z" />
  },
  {
    nom: 'Pinterest', couleur: '#E60023',
    lien: (u, t, img) => `https://pinterest.com/pin/create/button/?url=${encodeURIComponent(u)}&description=${encodeURIComponent(t)}${img ? `&media=${encodeURIComponent(img)}` : ''}`,
    icone: <path d="M12 2a10 10 0 0 0-3.6 19.3c-.1-.8-.2-2 0-2.9l1.2-5s-.3-.6-.3-1.5c0-1.4.8-2.4 1.8-2.4.9 0 1.3.6 1.3 1.4 0 .9-.5 2.1-.8 3.3-.2 1 .5 1.8 1.5 1.8 1.8 0 3.1-1.9 3.1-4.6 0-2.4-1.7-4.1-4.2-4.1-2.9 0-4.5 2.1-4.5 4.4 0 .9.3 1.8.8 2.3l.1.4-.3 1.1c0 .2-.2.3-.4.2-1.3-.6-2.1-2.5-2.1-4 0-3.3 2.4-6.3 6.9-6.3 3.6 0 6.4 2.6 6.4 6 0 3.6-2.3 6.5-5.4 6.5-1.1 0-2.1-.6-2.4-1.2l-.7 2.5c-.2.9-.9 2.1-1.3 2.8A10 10 0 1 0 12 2z" />
  },
  {
    nom: 'X', couleur: '#000',
    lien: (u, t) => `https://twitter.com/intent/tweet?url=${encodeURIComponent(u)}&text=${encodeURIComponent(t)}`,
    icone: <path d="M17.8 3h3.1l-6.8 7.7 8 10.3h-6.2l-4.9-6.3L5.4 21H2.3l7.3-8.3L2 3h6.4l4.4 5.8zm-1.1 16.2h1.7L7.4 4.7H5.6z" />
  }
];

export default function Partage({ titre, image }) {
  const [copie, setCopie] = useState(false);
  const url = typeof window !== 'undefined' ? window.location.href.split('#')[0] : '';
  const img = image ? new URL(image, url).href : '';
  const texte = `${titre} – une recette Ovolina`;

  const copier = async () => {
    try { await navigator.clipboard.writeText(url); }
    catch {
      const t = document.createElement('textarea'); t.value = url; document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); } catch { /* rien */ }
      t.remove();
    }
    setCopie(true); setTimeout(() => setCopie(false), 2000);
  };
  const natif = typeof navigator !== 'undefined' && navigator.share
    ? () => navigator.share({ title: texte, url }).catch(() => {})
    : null;

  return (
    <div className="partage">
      <span className="partage-titre">Partager</span>
      {RESEAUX.map((r) => (
        <a key={r.nom} href={r.lien(url, texte, img)} target="_blank" rel="noopener noreferrer"
          className="partage-bouton" style={{ '--c': r.couleur }} aria-label={`Partager sur ${r.nom}`} title={r.nom}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">{r.icone}</svg>
        </a>
      ))}
      <button type="button" className="partage-bouton" style={{ '--c': '#004A27' }} onClick={copier}
        aria-label="Copier le lien" title={copie ? 'Lien copié !' : 'Copier le lien'}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          {copie ? <path d="M5 12l5 5L20 7" /> : <><path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1" /><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1" /></>}
        </svg>
      </button>
      {natif && (
        <button type="button" className="partage-bouton partage-natif" style={{ '--c': '#C8221A' }} onClick={natif} aria-label="Plus d'options de partage" title="Plus…">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5" /></svg>
        </button>
      )}
      {copie && <span className="partage-copie" role="status">Lien copié !</span>}
    </div>
  );
}
