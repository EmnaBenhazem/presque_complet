require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'db_siapet',
  user: process.env.DB_USER || 'postgres',
  password: String(process.env.DB_PASSWORD || ''),
});

const APPLY = process.argv.includes('--apply'); // sans --apply => dry-run (aucune insertion)

// ── Normalisation (minuscules, sans accents) pour la détection de domaine ──
const norm = (s) =>
  (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

// ── Pools de matières par domaine ────────────────────────────────────────
// Chaque matière : [nom, coefficient, semestre]
// L'ordre des domaines compte : le premier dont un mot-clé matche l'emporte.
const DOMAINS = [
  {
    nom: 'Réseaux & Sécurité',
    keys: ['reseau', 'securite', 'cyber', 'cryptograph', 'telecom', 'telecommunication'],
    matieres: [
      ['Architecture des Réseaux', 3, 1],
      ['Administration Systèmes et Services', 2.5, 1],
      ['Protocoles et Communication', 2, 1],
      ['Sécurité des Réseaux', 3, 2],
      ['Cryptographie et Protocoles Sécurisés', 2.5, 2],
      ['Audit et Supervision de Sécurité', 2, 2],
    ],
  },
  {
    nom: 'Systèmes Embarqués & IoT',
    keys: ['embarque', 'iot', 'objets connectes', 'microcontroleur', 'temps reel'],
    matieres: [
      ['Systèmes Embarqués et Microcontrôleurs', 3, 1],
      ['Programmation Temps Réel', 2.5, 1],
      ['Capteurs et Électronique Numérique', 2, 1],
      ['IoT et Protocoles de Communication', 3, 2],
      ['Conception de Systèmes Numériques', 2.5, 2],
      ['Projets de Systèmes Connectés', 2, 2],
    ],
  },
  {
    nom: 'Informatique / Génie Logiciel',
    keys: ['informatique', 'logiciel', 'genie logiciel', 'intelligence artificielle',
      'science des donnees', 'big data', 'programmation', 'web', 'mobile',
      'devops', 'exigences', 'integration continue'],
    matieres: [
      ['Algorithmique et Structures de Données', 3, 1],
      ['Programmation Orientée Objet', 3, 1],
      ['Bases de Données', 2.5, 1],
      ['Développement Web et Mobile', 2.5, 2],
      ['Génie Logiciel et Méthodes Agiles', 2, 2],
      ['Systèmes d\'Information et Cloud', 2, 2],
    ],
  },
  {
    nom: 'Génie Électrique / Électronique',
    keys: ['electrique', 'electronique', 'automatique', 'automatisme', 'robotique',
      'mecatronique', 'energie', 'energetique', 'systemes de production'],
    matieres: [
      ['Circuits et Mesures Électriques', 3, 1],
      ['Électronique Analogique', 2.5, 1],
      ['Automatique et Asservissements', 2, 1],
      ['Électronique de Puissance', 3, 2],
      ['Machines et Énergie Électrique', 2.5, 2],
      ['Régulation Industrielle', 2, 2],
    ],
  },
  {
    nom: 'Génie Mécanique',
    keys: ['mecanique', 'productique', 'fabrication', 'maintenance', 'materiaux',
      'genie industriel', 'thermique'],
    matieres: [
      ['Mécanique des Solides', 3, 1],
      ['Conception et Dessin Industriel', 2.5, 1],
      ['Résistance des Matériaux', 2, 1],
      ['Fabrication et Usinage', 3, 2],
      ['Thermodynamique Appliquée', 2.5, 2],
      ['Maintenance Industrielle', 2, 2],
    ],
  },
  {
    nom: 'Génie Civil / Architecture',
    keys: ['genie civil', 'batiment', 'construction', 'architecture', 'travaux publics', 'urbanisme'],
    matieres: [
      ['Résistance des Matériaux et Structures', 3, 1],
      ['Topographie et Dessin Technique', 2.5, 1],
      ['Matériaux de Construction', 2, 1],
      ['Béton Armé et Charpentes', 3, 2],
      ['Conception et Projet de Construction', 2.5, 2],
      ['Gestion de Chantier', 2, 2],
    ],
  },
  {
    nom: 'Mathématiques',
    keys: ['mathematique', 'statistique', 'actuariat', 'modelisation', 'algebre', 'geometrie', 'analyse numerique'],
    matieres: [
      ['Analyse Mathématique', 3, 1],
      ['Algèbre Linéaire', 3, 1],
      ['Probabilités', 2.5, 1],
      ['Statistique Inférentielle', 2.5, 2],
      ['Analyse Numérique', 2, 2],
      ['Modélisation Mathématique', 2, 2],
    ],
  },
  {
    nom: 'Physique',
    keys: ['physique', 'astrophysique', 'optique'],
    matieres: [
      ['Mécanique du Point', 3, 1],
      ['Électromagnétisme', 3, 1],
      ['Thermodynamique', 2.5, 1],
      ['Optique et Ondes', 2.5, 2],
      ['Physique Quantique', 2, 2],
      ['Travaux Pratiques de Physique', 2, 2],
    ],
  },
  {
    nom: 'Chimie',
    keys: ['chimie', 'chimique', 'procedes'],
    matieres: [
      ['Chimie Générale', 3, 1],
      ['Chimie Organique', 3, 1],
      ['Chimie Analytique', 2.5, 1],
      ['Chimie Physique', 2.5, 2],
      ['Procédés et Génie Chimique', 2, 2],
      ['Travaux Pratiques de Chimie', 2, 2],
    ],
  },
  {
    nom: 'Biologie / Biotechnologie',
    keys: ['biolog', 'biotechnolog', 'genetique', 'microbien', 'sciences de la vie'],
    matieres: [
      ['Biologie Cellulaire et Moléculaire', 3, 1],
      ['Biochimie', 3, 1],
      ['Microbiologie', 2.5, 1],
      ['Génétique', 2.5, 2],
      ['Biotechnologie Appliquée', 2, 2],
      ['Travaux Pratiques de Biologie', 2, 2],
    ],
  },
  {
    nom: 'Santé / Biomédical',
    keys: ['biomedical', 'sante', 'infirmier', 'pharma', 'medical', 'medecine', 'kinesi',
      'radiolog', 'odontolog', 'sage-femme', 'soins', 'obstetric', 'paramedical', 'dentaire'],
    matieres: [
      ['Anatomie et Physiologie', 3, 1],
      ['Microbiologie et Immunologie', 2.5, 1],
      ['Hygiène et Santé Publique', 2, 1],
      ['Pathologie et Sémiologie', 3, 2],
      ['Pharmacologie', 2.5, 2],
      ['Pratique Clinique Encadrée', 2, 2],
    ],
  },
  {
    nom: 'Agronomie',
    keys: ['agronom', 'agricole', 'oleicole', 'horticol', 'agroalimentaire',
      'vegetal', 'animal', 'elevage', 'grandes cultures'],
    matieres: [
      ['Agronomie Générale', 3, 1],
      ['Sciences du Sol', 2.5, 1],
      ['Productions Végétales', 2, 1],
      ['Productions Animales', 3, 2],
      ['Protection des Cultures', 2.5, 2],
      ['Gestion d\'Exploitation Agricole', 2, 2],
    ],
  },
  {
    nom: 'Sciences de la Terre & Environnement',
    keys: ['geologie', 'geologique', 'sedimentolog', 'hydrogeolog', 'hydraulique', 'geotechnique',
      'sciences de la terre', 'environnement', 'toxicolog', 'ecolog', 'ressources en eau'],
    matieres: [
      ['Géologie Générale', 3, 1],
      ['Sciences de l\'Environnement', 2.5, 1],
      ['Cartographie et Télédétection', 2, 1],
      ['Hydrologie et Ressources en Eau', 3, 2],
      ['Écologie et Biodiversité', 2.5, 2],
      ['Gestion des Risques Environnementaux', 2, 2],
    ],
  },
  {
    nom: 'Langues Étrangères',
    keys: ['allemand', 'espagnol', 'italien', 'langues etrangeres', 'langues appliquees'],
    matieres: [
      ['Grammaire et Vocabulaire', 2, 1],
      ['Compréhension et Expression Orale', 2, 1],
      ['Civilisation et Culture', 2, 1],
      ['Expression Écrite Avancée', 2, 2],
      ['Traduction et Interprétariat', 2, 2],
      ['Langue de Spécialité', 1.5, 2],
    ],
  },
  {
    nom: 'Droit',
    keys: ['droit', 'juridique', 'judiciaire', 'notariat'],
    matieres: [
      ['Introduction au Droit', 3, 1],
      ['Droit Civil', 3, 1],
      ['Droit Constitutionnel', 2.5, 1],
      ['Droit Pénal', 2.5, 2],
      ['Droit Administratif', 2, 2],
      ['Droit des Affaires', 2, 2],
    ],
  },
  {
    nom: 'Finance / Comptabilité',
    keys: ['finance', 'comptab', 'audit', 'banque', 'marches financiers', 'fiscal'],
    matieres: [
      ['Comptabilité Générale', 3, 1],
      ['Mathématiques Financières', 2.5, 1],
      ['Microéconomie', 2, 1],
      ['Comptabilité Analytique', 3, 2],
      ['Analyse Financière', 2.5, 2],
      ['Fiscalité et Audit', 2, 2],
    ],
  },
  {
    nom: 'Économie',
    keys: ['economie', 'economique', 'macroeconomie'],
    matieres: [
      ['Microéconomie', 3, 1],
      ['Macroéconomie', 3, 1],
      ['Statistique Économique', 2.5, 1],
      ['Économie du Développement', 2.5, 2],
      ['Économétrie', 2, 2],
      ['Politiques Économiques', 2, 2],
    ],
  },
  {
    nom: 'Marketing / Commerce',
    keys: ['marketing', 'commerce', 'vente', 'e-commerce', 'commercial', 'distribution'],
    matieres: [
      ['Fondements du Marketing', 3, 1],
      ['Comportement du Consommateur', 2.5, 1],
      ['Techniques de Vente', 2, 1],
      ['Marketing Digital', 3, 2],
      ['Études de Marché', 2.5, 2],
      ['Commerce International', 2, 2],
    ],
  },
  {
    nom: 'Management / Gestion',
    keys: ['management', 'gestion', 'grh', 'ressources humaines',
      'administration des affaires', 'business', 'logistique', 'qualite'],
    matieres: [
      ['Principes de Management', 3, 1],
      ['Gestion des Ressources Humaines', 2.5, 1],
      ['Comptabilité de Gestion', 2, 1],
      ['Management Stratégique', 3, 2],
      ['Gestion de Projet', 2.5, 2],
      ['Management de la Qualité', 2, 2],
    ],
  },
  {
    nom: 'Langue & Littérature Arabes',
    keys: ['arabe', 'arabes'],
    matieres: [
      ['Grammaire et Syntaxe Arabe', 2, 1],
      ['Littérature Arabe Classique', 2, 1],
      ['Histoire et Civilisation Arabe', 2, 1],
      ['Littérature Arabe Moderne', 2, 2],
      ['Linguistique et Stylistique', 2, 2],
      ['Critique Littéraire', 1.5, 2],
    ],
  },
  {
    nom: 'Langue & Littérature Anglaises',
    keys: ['anglais', 'anglaises', 'english'],
    matieres: [
      ['Grammaire Anglaise', 2, 1],
      ['Littérature Anglaise', 2, 1],
      ['Compréhension et Expression Orale', 2, 1],
      ['Linguistique Anglaise', 2, 2],
      ['Civilisation Anglo-Saxonne', 2, 2],
      ['Traduction', 1.5, 2],
    ],
  },
  {
    nom: 'Langue & Littérature Françaises',
    keys: ['francais', 'francaises', 'francophone'],
    matieres: [
      ['Grammaire et Linguistique Française', 2, 1],
      ['Littérature Française', 2, 1],
      ['Expression Écrite et Orale', 2, 1],
      ['Littérature Francophone', 2, 2],
      ['Stylistique et Rhétorique', 2, 2],
      ['Traduction et Version', 1.5, 2],
    ],
  },
  {
    nom: 'Histoire',
    keys: ['histoire', 'historique', 'archives', 'memoire nationale'],
    matieres: [
      ['Histoire Ancienne et Médiévale', 2, 1],
      ['Méthodologie Historique', 1.5, 1],
      ['Sources et Archives', 2, 1],
      ['Histoire Moderne et Contemporaine', 2, 2],
      ['Géopolitique Contemporaine', 2, 2],
      ['Patrimoine et Mémoire', 1.5, 2],
    ],
  },
  {
    nom: 'Géographie',
    keys: ['geographie', 'geographique', 'territoire', 'amenagement', 'cartographie', 'sig', 'teledetection'],
    matieres: [
      ['Géographie Physique', 2, 1],
      ['Cartographie et SIG', 2, 1],
      ['Géographie Humaine', 2, 1],
      ['Aménagement du Territoire', 2, 2],
      ['Géographie Urbaine et Rurale', 2, 2],
      ['Environnement et Risques', 1.5, 2],
    ],
  },
  {
    nom: 'Philosophie',
    keys: ['philosophie', 'ethique', 'epistemologie'],
    matieres: [
      ['Histoire de la Philosophie', 2, 1],
      ['Logique et Épistémologie', 1.5, 1],
      ['Philosophie Générale', 2, 1],
      ['Éthique et Philosophie Morale', 2, 2],
      ['Philosophie Politique', 2, 2],
      ['Esthétique', 1.5, 2],
    ],
  },
  {
    nom: 'Psychologie',
    keys: ['psychologie', 'psycholog', 'clinique'],
    matieres: [
      ['Psychologie Générale', 2.5, 1],
      ['Psychologie du Développement', 2, 1],
      ['Méthodes en Psychologie', 2, 1],
      ['Psychologie Clinique', 2.5, 2],
      ['Psychologie Sociale', 2, 2],
      ['Psychopathologie', 2, 2],
    ],
  },
  {
    nom: 'Sociologie',
    keys: ['sociologie', 'sociolog', 'social', 'anthropolog', 'demographie'],
    matieres: [
      ['Théories Sociologiques', 2.5, 1],
      ['Méthodes d\'Enquête', 2, 1],
      ['Sociologie Générale', 2, 1],
      ['Sociologie des Organisations', 2.5, 2],
      ['Sociologie Urbaine et Rurale', 2, 2],
      ['Anthropologie Sociale', 2, 2],
    ],
  },
  {
    nom: 'Arts & Design',
    keys: ['arts', 'art ', 'design', 'plastique', 'audiovisuel', 'multimedia', 'theatre',
      'dramatique', 'musique', 'cinema', 'mode', 'sculpture', 'ceramique', 'animation',
      'museolog', 'patrimoine', 'effets speciaux'],
    matieres: [
      ['Histoire de l\'Art', 2, 1],
      ['Dessin et Expression Plastique', 2.5, 1],
      ['Théorie des Couleurs et Composition', 2, 1],
      ['Création et Projet Artistique', 2.5, 2],
      ['Infographie et Outils Numériques', 2, 2],
      ['Atelier de Réalisation', 2, 2],
    ],
  },
  {
    nom: 'Sport / EPS',
    keys: ['sport', 'physique et sportive', 'eps', 'activites physiques', 'staps'],
    matieres: [
      ['Anatomie et Physiologie de l\'Effort', 2.5, 1],
      ['Théorie de l\'Entraînement', 2, 1],
      ['Pédagogie des APS', 2, 1],
      ['Physiologie du Sport', 2.5, 2],
      ['Biomécanique', 2, 2],
      ['Pratique et Encadrement Sportif', 2, 2],
    ],
  },
  {
    nom: 'Tourisme / Hôtellerie',
    keys: ['tourisme', 'hotelier', 'hotellerie', 'restauration', 'guidage'],
    matieres: [
      ['Introduction au Tourisme', 2.5, 1],
      ['Techniques d\'Accueil', 2, 1],
      ['Géographie Touristique', 2, 1],
      ['Gestion Hôtelière', 2.5, 2],
      ['Marketing Touristique', 2, 2],
      ['Langues Appliquées au Tourisme', 2, 2],
    ],
  },
  {
    nom: 'Communication / Médias',
    keys: ['communication', 'media', 'medias', 'journalisme', 'information et communication'],
    matieres: [
      ['Théories de la Communication', 2.5, 1],
      ['Techniques de Rédaction', 2, 1],
      ['Communication d\'Entreprise', 2, 1],
      ['Communication Digitale et Médias', 2.5, 2],
      ['Production Audiovisuelle', 2, 2],
      ['Relations Publiques', 2, 2],
    ],
  },
  {
    nom: 'Éducation / Enseignement',
    keys: ['education', 'enseignement', 'pedagog', 'didactique', 'prescolaire', 'primaire'],
    matieres: [
      ['Sciences de l\'Éducation', 2.5, 1],
      ['Psychologie de l\'Apprentissage', 2, 1],
      ['Didactique Générale', 2, 1],
      ['Pédagogie et Méthodes d\'Enseignement', 2.5, 2],
      ['Évaluation des Apprentissages', 2, 2],
      ['Stage Pédagogique Encadré', 2, 2],
    ],
  },
];

// ── Domaine générique (fallback) ──────────────────────────────────────────
const genericMatieres = (nom) => [
  [`Fondements de ${nom}`, 3, 1],
  ['Méthodologie et Recherche Documentaire', 2, 1],
  ['Outils Informatiques et Bureautique', 1.5, 1],
  [`Approfondissement en ${nom}`, 3, 2],
  ['Langues et Communication', 2, 2],
  ['Culture et Environnement Professionnel', 1.5, 2],
];

const detectDomain = (nomSpec) => {
  const n = norm(nomSpec);
  for (const d of DOMAINS) {
    if (d.keys.some((k) => n.includes(k))) return d;
  }
  return null;
};

// Abréviation 3 lettres à partir d'un nom de matière
const abbr = (nom) => {
  const words = norm(nom).replace(/[^a-z ]/g, '').split(/\s+/).filter(Boolean);
  let a = words.map((w) => w[0]).join('').toUpperCase();
  if (a.length < 3 && words[0]) a = (words[0].toUpperCase() + 'XX').slice(0, 3);
  return a.slice(0, 4);
};

// Construit la liste finale des matières (domaine + 1 matière propre à la spécialité)
const buildMatieres = (spec) => {
  const dom = detectDomain(spec.nom_specialite);
  const base = dom ? dom.matieres : genericMatieres(spec.nom_specialite);
  const list = base.map(([nom, coef, sem]) => ({ nom, coef, sem }));
  // Matière spécifique à la spécialité (séminaire de spécialisation)
  list.push({ nom: `Séminaire de Spécialisation : ${spec.nom_specialite}`.slice(0, 200), coef: 1.5, sem: 2 });
  // Codes uniques au sein de la spécialité (préfixe = id spécialité => unique global)
  return list.map((m, i) => ({
    ...m,
    code: `${abbr(m.nom)}-${spec.id_specialite}-${i + 1}`.slice(0, 50),
    domaine: dom ? dom.nom : 'Générique',
  }));
};

async function run() {
  const client = await pool.connect();
  try {
    const { rows: specs } = await client.query(`
      SELECT s.id_specialite, s.nom_specialite
      FROM specialite s
      WHERE NOT EXISTS (SELECT 1 FROM matiere m WHERE m.id_specialite = s.id_specialite)
      ORDER BY s.id_specialite
    `);

    console.log(`Spécialités sans matière : ${specs.length}`);
    console.log(`Mode : ${APPLY ? 'APPLY (insertion)' : 'DRY-RUN (aucune insertion)'}\n`);

    // Statistiques de couverture des domaines
    const domCount = {};
    const genericNames = [];
    let totalRows = 0;
    for (const s of specs) {
      const mats = buildMatieres(s);
      totalRows += mats.length;
      const d = mats[0].domaine;
      domCount[d] = (domCount[d] || 0) + 1;
      if (d === 'Générique') genericNames.push(s.nom_specialite);
    }

    // Aperçu d'un échantillon varié
    if (!APPLY) {
      const sampleIds = [1, 4, 5, 9, 10, 15, 18, 21, 24]; // lettres, langues, philo, psycho, éco, finance, marketing, gestion
      const { rows: sample } = await client.query(
        `SELECT id_specialite, nom_specialite FROM specialite WHERE id_specialite = ANY($1::int[]) ORDER BY id_specialite`,
        [sampleIds]
      );
      for (const s of sample) {
        const mats = buildMatieres(s);
        console.log(`\n● [${s.id_specialite}] ${s.nom_specialite}  →  domaine: ${mats[0].domaine}`);
        for (const m of mats) {
          console.log(`    S${m.sem}  ${m.code.padEnd(16)} coef ${m.coef}  ${m.nom}`);
        }
      }
      console.log('\n── Couverture des domaines ──');
      Object.entries(domCount).sort((a, b) => b[1] - a[1]).forEach(([d, c]) => console.log(`  ${String(c).padStart(4)}  ${d}`));
      if (process.argv.includes('--generic')) {
        console.log('\n── Spécialités en domaine générique ──');
        genericNames.forEach((n) => console.log(`  · ${n}`));
      }
      console.log(`\nTotal matières à insérer : ${totalRows}`);
      console.log('\n(DRY-RUN) Relancer avec --apply pour insérer.');
      return;
    }

    // Insertion réelle
    let inserted = 0;
    await client.query('BEGIN');
    for (const s of specs) {
      const mats = buildMatieres(s);
      for (const m of mats) {
        const r = await client.query(
          `INSERT INTO matiere (nom_matiere, code_matiere, coefficient, id_specialite, semestre, annee_universitaire)
           VALUES ($1, $2, $3, $4, $5, '2024-2025')`,
          [m.nom, m.code, m.coef, s.id_specialite, m.sem]
        );
        inserted += r.rowCount;
      }
    }
    await client.query('COMMIT');
    console.log(`✓ ${inserted} matières insérées pour ${specs.length} spécialités.`);
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Erreur :', e.message);
    process.exitCode = 1;
  } finally {
    client.release();
    pool.end();
  }
}

run();
