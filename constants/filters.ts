export const NIVEAUX = [
  { label: 'Maternelle', value: 'maternelle' },
  { label: 'CP', value: 'cp' },
  { label: 'CE1', value: 'ce1' },
  { label: 'CE2', value: 'ce2' },
  { label: 'CM1', value: 'cm1' },
  { label: 'CM2', value: 'cm2' },
  { label: '6ème', value: '6eme' },
  { label: '5ème', value: '5eme' },
  { label: '4ème', value: '4eme' },
  { label: '3ème', value: '3eme' },
  { label: 'Lycée', value: 'lycee' },
];

export const MATIERES = [
  { label: 'Français', value: 'francais' },
  { label: 'Mathématiques', value: 'maths' },
  { label: 'Histoire-Géo', value: 'hist-geo' },
  { label: 'Sciences', value: 'sciences' },
  { label: 'Anglais', value: 'anglais' },
  { label: 'EPS', value: 'eps' },
  { label: 'Arts', value: 'arts' },
  { label: 'EMC', value: 'emc' },
];

export const TYPES_LIVRE = [
  { label: 'Manuel', value: 'manuel' },
  { label: 'Roman', value: 'roman' },
  { label: 'Album', value: 'album' },
  { label: 'Documentaire', value: 'documentaire' },
  { label: 'Outil pédagogique', value: 'outil' },
];

export const ETATS = [
  { label: 'Excellent', value: 'excellent' },
  { label: 'Bon', value: 'bon' },
  { label: 'Moyen', value: 'moyen' },
];

export const GEO_RANGES = [
  { label: '20 km', value: 20 },
  { label: '50 km', value: 50 },
  { label: '100 km', value: 100 },
  { label: '200 km', value: 200 },
];

export const NIVEAU_LABELS: Record<string, string> = Object.fromEntries(
  NIVEAUX.map((n) => [n.value, n.label])
);

export const MATIERE_LABELS: Record<string, string> = Object.fromEntries(
  MATIERES.map((m) => [m.value, m.label])
);

export const TYPE_LABELS: Record<string, string> = Object.fromEntries(
  TYPES_LIVRE.map((t) => [t.value, t.label])
);

export const ETAT_LABELS: Record<string, string> = Object.fromEntries(
  ETATS.map((e) => [e.value, e.label])
);
