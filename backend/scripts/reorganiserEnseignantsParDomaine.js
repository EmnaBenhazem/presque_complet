/**
 * Réorganise les affectations enseignant ↔ matière pour les rendre logiques :
 *
 *  1. Chaque enseignant de DOMAINE n'appartient qu'à UNE seule spécialité et
 *     n'enseigne que ses matières « métier » (cœur de domaine).
 *  2. Les matières TRANSVERSALES (Anglais, Droit, Méthodologie, Entrepreneuriat…)
 *     sont confiées à des enseignants TRANSVERSAUX dédiés, créés par
 *     établissement (un par grand groupe transversal). Ces enseignants couvrent
 *     plusieurs spécialités — c'est leur rôle.
 *  3. Une spécialité qui se retrouverait sans enseignant de domaine reçoit un
 *     nouvel enseignant dédié.
 *
 * Ne touche qu'aux spécialités « actives » (celles qui ont déjà des enseignants).
 * Idempotent : reconstruit proprement les liens enseignant_matiere de ces
 * spécialités à chaque exécution.
 *
 * Usage : node backend/scripts/reorganiserEnseignantsParDomaine.js
 */
const sequelize = require("../config/database");
const bcrypt = require("bcrypt");

// ── Matières transversales : nom → groupe (= domaine de l'enseignant transversal)
const TRANSVERSAL_GROUPS = {
  "Langues et Communication": [
    "Anglais Technique 1",
    "Anglais Technique 2",
    "Techniques d'Expression et de Communication 1",
    "Techniques d'Expression et de Communication 2",
  ],
  "Méthodologie et Outils": [
    "Méthodologie de Travail Universitaire",
    "Culture et Compétences Numériques",
    "Statistiques Appliquées",
  ],
  "Droit et Éthique": [
    "Droit et Législation",
    "Éthique et Déontologie Professionnelle",
  ],
  "Entrepreneuriat et Projet": [
    "Entrepreneuriat et Innovation",
    "Gestion de Projet",
    "Projet Personnel et Professionnel",
  ],
};
const NAME_TO_GROUP = {};
for (const [g, noms] of Object.entries(TRANSVERSAL_GROUPS)) noms.forEach((n) => (NAME_TO_GROUP[n] = g));
const TRANSVERSAL_NAMES = Object.keys(NAME_TO_GROUP);

// Noms réalistes pour les enseignants transversaux, par établissement.
const NOMS_TRANSVERSAUX = {
  "Langues et Communication": [
    { nom: "Mejri", prenom: "Sourour", grade: "Maître Assistant" },
    { nom: "Ferchichi", prenom: "Leila", grade: "Assistant" },
    { nom: "Hamza", prenom: "Nizar", grade: "Maître Assistant" },
  ],
  "Méthodologie et Outils": [
    { nom: "Khalil", prenom: "Anis", grade: "Assistant" },
    { nom: "Nasri", prenom: "Walid", grade: "Maître Assistant" },
    { nom: "Brahmi", prenom: "Sana", grade: "Assistant" },
  ],
  "Droit et Éthique": [
    { nom: "Saidani", prenom: "Rim", grade: "Maître de Conférences" },
    { nom: "Chedly", prenom: "Mongi", grade: "Maître de Conférences" },
    { nom: "Aouadi", prenom: "Fatma", grade: "Maître Assistant" },
  ],
  "Entrepreneuriat et Projet": [
    { nom: "Bouzgarrou", prenom: "Hela", grade: "Maître Assistant" },
    { nom: "Rekik", prenom: "Sami", grade: "Assistant" },
    { nom: "Gader", prenom: "Mouna", grade: "Maître Assistant" },
  ],
};

// Noms réalistes pour les enseignants de domaine créés au besoin.
const NOMS_DOMAINE = [
  { nom: "Hammami", prenom: "Sabrine", grade: "Maître Assistant" },
  { nom: "Khelifi", prenom: "Mourad", grade: "Maître de Conférences" },
  { nom: "Gabsi", prenom: "Hedi", grade: "Maître Assistant" },
  { nom: "Toumi", prenom: "Olfa", grade: "Assistant" },
  { nom: "Sassi", prenom: "Ramzi", grade: "Maître Assistant" },
  { nom: "Lahmar", prenom: "Ibtissem", grade: "Assistant" },
  { nom: "Najjar", prenom: "Fehmi", grade: "Maître de Conférences" },
  { nom: "Ouni", prenom: "Dorra", grade: "Maître Assistant" },
];

let seqId = 0;
const usedCins = new Set();
async function nextCin() {
  // CIN unique à 8 chiffres
  let cin;
  do {
    cin = String(40000000 + Math.floor(Math.random() * 50000000));
  } while (usedCins.has(cin));
  usedCins.add(cin);
  return cin;
}

async function createEnseignant(t, { nom, prenom, grade, specialite, idEtab }, emailDomain) {
  const hash = await bcrypt.hash("Enseignant2024", 10);
  const ts = Date.now();
  seqId += 1;
  const num = `USR-ENS-RG-${ts}-${seqId}`;
  const numE = `ENS-RG-${ts}-${seqId}`;
  const email = `${prenom}.${nom}.${seqId}@${emailDomain}`
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, "")
    .toLowerCase();
  const cin = await nextCin();

  await sequelize.query(
    `INSERT INTO utilisateur (numero_utilisateur, nom, prenom, email, mot_de_passe, type_utilisateur, statut, date_creation)
     VALUES ($1, $2, $3, $4, $5, 'ENSEIGNANT', 'ACTIF', NOW())`,
    { bind: [num, nom, prenom, email, hash], type: sequelize.QueryTypes.INSERT, transaction: t }
  );
  await sequelize.query(
    `INSERT INTO enseignant (numero_utilisateur, numero_enseignant, cin, id_etablissement_principal, specialite, grade, date_recrutement)
     VALUES ($1, $2, $3, $4, $5, $6, '2021-09-01')`,
    { bind: [num, numE, cin, idEtab, specialite, grade], type: sequelize.QueryTypes.INSERT, transaction: t }
  );
  return num;
}

async function link(t, num, idMatiere) {
  await sequelize.query(
    `INSERT INTO enseignant_matiere (numero_utilisateur, id_matiere)
     VALUES ($1, $2) ON CONFLICT (numero_utilisateur, id_matiere) DO NOTHING`,
    { bind: [num, idMatiere], type: sequelize.QueryTypes.INSERT, transaction: t }
  );
}

async function run() {
  // 1. Spécialités actives (avec enseignants) + établissement + email domain
  const specs = await sequelize.query(
    `SELECT DISTINCT m.id_specialite, s.nom_specialite, d.id_etablissement,
            split_part(et.email, '@', 2) AS email_domain
     FROM enseignant_matiere em
     JOIN matiere m       ON m.id_matiere = em.id_matiere
     JOIN specialite s    ON s.id_specialite = m.id_specialite
     JOIN niveau n        ON s.id_niveau = n.id_niveau
     JOIN departement d   ON n.id_departement = d.id_departement
     JOIN etablissement et ON et.id_etablissement = d.id_etablissement
     ORDER BY d.id_etablissement, m.id_specialite`,
    { type: sequelize.QueryTypes.SELECT }
  );
  const specInfo = {};
  const etabs = {};
  for (const s of specs) {
    specInfo[s.id_specialite] = s;
    (etabs[s.id_etablissement] ||= { domain: s.email_domain || "univ.tn", specs: [] }).specs.push(s.id_specialite);
  }
  const activeSpecs = Object.keys(specInfo).map(Number);
  console.log(`→ ${activeSpecs.length} spécialités actives, ${Object.keys(etabs).length} établissement(s).`);

  // 2. Matières des spécialités actives (core vs transversale)
  const mats = await sequelize.query(
    `SELECT id_matiere, id_specialite, nom_matiere FROM matiere WHERE id_specialite = ANY($1::int[])`,
    { bind: [activeSpecs], type: sequelize.QueryTypes.SELECT }
  );
  const coreBySpec = {};     // spec -> [idMatiere]
  const transvBySpec = {};   // spec -> [{idMatiere, group}]
  activeSpecs.forEach((sp) => { coreBySpec[sp] = []; transvBySpec[sp] = []; });
  for (const m of mats) {
    if (NAME_TO_GROUP[m.nom_matiere]) transvBySpec[m.id_specialite].push({ id: m.id_matiere, group: NAME_TO_GROUP[m.nom_matiere] });
    else coreBySpec[m.id_specialite].push(m.id_matiere);
  }

  // 3. Enseignants existants candidats par spécialité (via leurs matières CŒUR actuelles)
  const cur = await sequelize.query(
    `SELECT DISTINCT em.numero_utilisateur, m.id_specialite
     FROM enseignant_matiere em
     JOIN matiere m ON m.id_matiere = em.id_matiere
     WHERE m.id_specialite = ANY($1::int[])
       AND m.nom_matiere <> ALL($2::text[])`,
    { bind: [activeSpecs, TRANSVERSAL_NAMES], type: sequelize.QueryTypes.SELECT }
  );
  const teacherSpecs = {};   // teacher -> Set(spec)
  const candidates = {};     // spec -> Set(teacher)
  activeSpecs.forEach((sp) => (candidates[sp] = new Set()));
  for (const r of cur) {
    (teacherSpecs[r.numero_utilisateur] ||= new Set()).add(r.id_specialite);
    candidates[r.id_specialite].add(r.numero_utilisateur);
  }

  // 4. Affectation domaine : 1 enseignant = 1 spécialité, chaque spécialité couverte
  const specOfTeacher = {};
  const teachersOfSpec = {};
  activeSpecs.forEach((sp) => (teachersOfSpec[sp] = []));

  // Phase 1 — couverture (spécialités les plus contraintes d'abord)
  const order = [...activeSpecs].sort((a, b) => candidates[a].size - candidates[b].size);
  for (const sp of order) {
    if (teachersOfSpec[sp].length > 0) continue;
    const cands = [...candidates[sp]]
      .filter((tt) => !(tt in specOfTeacher))
      .sort((a, b) => teacherSpecs[a].size - teacherSpecs[b].size);
    if (cands.length > 0) {
      specOfTeacher[cands[0]] = sp;
      teachersOfSpec[sp].push(cands[0]);
    }
  }
  // Phase 2 — enseignants restants placés dans une de leurs spécialités candidates
  for (const tt of Object.keys(teacherSpecs)) {
    if (tt in specOfTeacher) continue;
    const cs = [...teacherSpecs[tt]].sort((a, b) => teachersOfSpec[a].length - teachersOfSpec[b].length);
    specOfTeacher[tt] = cs[0];
    teachersOfSpec[cs[0]].push(tt);
  }

  let nbDomCrees = 0, nbTransvCrees = 0, nbLiens = 0;

  await sequelize.transaction(async (t) => {
    // 5. Reset : on efface tous les liens des spécialités actives
    await sequelize.query(
      `DELETE FROM enseignant_matiere WHERE id_matiere IN (
         SELECT id_matiere FROM matiere WHERE id_specialite = ANY($1::int[]))`,
      { bind: [activeSpecs], type: sequelize.QueryTypes.DELETE, transaction: t }
    );

    // 6. Mise à jour du champ specialite des enseignants de domaine + création des manquants
    let domIdx = 0;
    for (const sp of activeSpecs) {
      const info = specInfo[sp];
      if (teachersOfSpec[sp].length === 0) {
        // Aucune candidature → créer un enseignant de domaine dédié
        const persona = NOMS_DOMAINE[domIdx % NOMS_DOMAINE.length];
        domIdx++;
        const num = await createEnseignant(t, {
          nom: persona.nom, prenom: persona.prenom, grade: persona.grade,
          specialite: info.nom_specialite, idEtab: info.id_etablissement,
        }, etabs[info.id_etablissement].domain);
        teachersOfSpec[sp].push(num);
        nbDomCrees++;
      } else {
        // Aligner le champ specialite des profs conservés
        for (const num of teachersOfSpec[sp]) {
          await sequelize.query(
            `UPDATE enseignant SET specialite = $1 WHERE numero_utilisateur = $2`,
            { bind: [info.nom_specialite, num], type: sequelize.QueryTypes.UPDATE, transaction: t }
          );
        }
      }
      // 7. Répartir les matières cœur entre les profs de domaine de la spécialité
      const profs = teachersOfSpec[sp];
      const core = coreBySpec[sp];
      for (let i = 0; i < core.length; i++) {
        await link(t, profs[i % profs.length], core[i]);
        nbLiens++;
      }
    }

    // 8. Enseignants transversaux par établissement + affectation des matières transversales
    let personaIdx = {};
    for (const [idEtab, { domain, specs: spList }] of Object.entries(etabs)) {
      const transvTeacher = {}; // group -> num
      for (const group of Object.keys(TRANSVERSAL_GROUPS)) {
        const pool = NOMS_TRANSVERSAUX[group];
        const idx = (personaIdx[group] = (personaIdx[group] || 0));
        personaIdx[group]++;
        const persona = pool[idx % pool.length];
        const num = await createEnseignant(t, {
          nom: persona.nom, prenom: persona.prenom, grade: persona.grade,
          specialite: group, idEtab: parseInt(idEtab),
        }, domain);
        transvTeacher[group] = num;
        nbTransvCrees++;
      }
      // Lier les matières transversales de chaque spécialité de l'établissement
      for (const sp of spList) {
        for (const { id, group } of transvBySpec[sp]) {
          await link(t, transvTeacher[group], id);
          nbLiens++;
        }
      }
    }
  });

  console.log(`\n✓ Terminé.`);
  console.log(`  Enseignants de domaine créés   : ${nbDomCrees}`);
  console.log(`  Enseignants transversaux créés : ${nbTransvCrees}`);
  console.log(`  Liens enseignant↔matière       : ${nbLiens}`);

  // 9. Vérifications
  const verifSpec = await sequelize.query(
    `SELECT em.numero_utilisateur, COUNT(DISTINCT m.id_specialite) AS nb_spec
     FROM enseignant_matiere em JOIN matiere m ON m.id_matiere = em.id_matiere
     WHERE m.nom_matiere <> ALL($1::text[])
     GROUP BY em.numero_utilisateur HAVING COUNT(DISTINCT m.id_specialite) > 1`,
    { bind: [TRANSVERSAL_NAMES], type: sequelize.QueryTypes.SELECT }
  );
  console.log(`  Profs de domaine sur >1 spécialité (doit être 0) : ${verifSpec.length}`);

  const orphan = await sequelize.query(
    `SELECT COUNT(*)::int n FROM matiere m
     WHERE m.id_specialite = ANY($1::int[])
       AND NOT EXISTS (SELECT 1 FROM enseignant_matiere em WHERE em.id_matiere = m.id_matiere)`,
    { bind: [activeSpecs], type: sequelize.QueryTypes.SELECT }
  );
  console.log(`  Matières sans enseignant (doit être 0) : ${orphan[0].n}`);
}

run()
  .then(() => sequelize.close())
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("✗ Échec :", err.message);
    console.error(err);
    sequelize.close().finally(() => process.exit(1));
  });
