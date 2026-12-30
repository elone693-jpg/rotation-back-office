// Ancien outil fermé : efface ce qu'il a laissé dans ce navigateur, puis ouvre AgenceManager.
// Le stockage est partagé par tous les sites de elone693-jpg.github.io : une faille sur l'un d'eux
// suffirait à lire la clé d'accès GitHub et les absences restées ici.
(() => {
  const CIBLE = 'https://elone693-jpg.github.io/agence-manager/#/backoffice';
  const LS = 'rotation-bo-v1';
  const partir = () => location.replace(CIBLE);
  const effacerDonnees = () => { for (const s of ['', '-ui', '-moi']) localStorage.removeItem(LS + s); };

  let brut = null;
  try {
    // La clé d'accès ne sert plus à rien ici : effacée dans tous les cas.
    localStorage.removeItem(LS + '-gh');
    brut = localStorage.getItem(LS);
    // Copie locale effacée seulement si l'ancien outil l'avait marquée comme envoyée (dirty === false).
    let envoyee = brut === null;
    try { envoyee ||= JSON.parse(brut).__meta.dirty === false; } catch { /* illisible : on la garde */ }
    if (envoyee) { effacerDonnees(); partir(); return; }
  } catch { partir(); return; }   // stockage indisponible : rien à effacer

  // Des modifications n'ont peut-être jamais quitté cet appareil : la personne décide.
  const $ = id => document.getElementById(id);
  $('reste').hidden = false;
  $('telecharger').addEventListener('click', () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([brut], { type: 'application/json' }));
    a.download = 'rotation-back-office-copie-locale.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
  $('effacer').addEventListener('click', () => {
    if (!$('confirmer').checked) { $('confirmer').focus(); return; }
    effacerDonnees(); partir();
  });
})();
