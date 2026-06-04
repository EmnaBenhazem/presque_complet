/**
 * Affecte un cours à TOUS les enseignants encore sans matière, pour qu'aucun
 * compte enseignant n'affiche un dashboard vide (co-enseignement).
 *
 * Règle conservée : 1 enseignant = 1 seule spécialité (domaine). Chaque
 * enseignant surnuméraire devient co-enseignant des matières CŒUR d'une
 * spécialité de son établissement (la moins dotée en enseignants), ce qui
 * équilibre la charge. La vue étudiant /cours continue d'afficher l'enseignant
 * d'origine (ORDER BY em.id LIMIT 1), donc l'affichage côté étudiant est
 * inchangé.
 *
 * Idempotent : ne traite que les enseignants ayant 0 matière.
 *
 * Usage : node backend/scripts/affecterProfsSurnumeraires.js
 */
const sequelize = require("../config/database");

const GROUPS = ["Langues et Communication", "Méthodologie et Outils", "Droit et Éthique", "Entrepreneuriat et Projet"];
const TRANSVERSAL_NAMES = [
  "Anglais Technique 1", "Anglais Technique 2",
  "Techniques d'Expression et de Communication 1", "Techniques d'Expression et de Communication 2",
  "Méthodologie de Travail Universitaire", "Culture et Compétences Numériques", "Statistiques Appliquées",
  "Droit et Législation", "Éthique et Déontologie Professionnelle",
  "Entrepreneuriat et Innovation", "Gestion de Projet", "Projet Personnel et Professionnel",
];
const TRANSVERSAL_SET = new Set(TRANSVERSAL_NAMES);

async function run() {
  console.log("→ Chargement…");

  // Spécialités actives + établissement
  const specs = await sequelize.query(
    `SELECT s.id_specialite, s.nom_specialite, d.id_etablissement
     FROM specialite s
     JOIN niveau n      ON s.id_niveau = n.id_niveau
     JOIN departement d ON n.id_departement = d.id_departement
     WHERE s.archived = false`,
    { type: sequelize.QueryTypes.SELECT }
  );
  const specNom = {}, specsByEtab = {};
  for (const s of specs) {
    specNom[s.id_specialite] = s.nom_specialite;
    (specsByEtab[s.id_etablissement] ||= []).push(s.id_specialite);
  }

  // Matières cœur par spécialité
  const mats = await sequelize.query(
    `SELECT m.id_matiere, m.id_specialite, m.nom_matiere
     FROM matiere m JOIN specialite s ON s.id_specialite = m.id_specialite
     WHERE s.archived = false`,
    { type: sequelize.QueryTypes.SELECT }
  );
  const coreBySpec = {};
  for (const m of mats) {
    if (TRANSVERSAL_SET.has(m.nom_matiere)) continue;
    (coreBySpec[m.id_specialite] ||= []).push(m.id_matiere);
  }

  // Nombre actuel d'enseignants de domaine par spécialité
  const links = await sequelize.query(
    `SELECT em.numero_utilisateur, m.id_specialite, m.nom_matiere
     FROM enseignant_matiere em JOIN matiere m ON m.id_matiere = em.id_matiere`,
    { type: sequelize.QueryTypes.SELECT }
  );
  const linkCount = {};
  const domTeachersBySpec = {};
  for (const l of links) {
    linkCount[l.numero_utilisateur] = (linkCount[l.numero_utilisateur] || 0) + 1;
    if (!TRANSVERSAL_SET.has(l.nom_matiere)) {
      (domTeachersBySpec[l.id_specialite] ||= new Set()).add(l.numero_utilisateur);
    }
  }
  const domCount = {};
  for (const sp of Object.keys(coreBySpec)) domCount[sp] = (domTeachersBySpec[sp]?.size) || 0;

  // Enseignants sans aucune matière, par établissement
  const teachers = await sequelize.query(
    `SELECT numero_utilisateur, id_etablissement_principal AS etab FROM enseignant`,
    { type: sequelize.QueryTypes.SELECT }
  );
  const surnumByEtab = {};
  for (const t of teachers) {
    if (!linkCount[t.numero_utilisateur]) (surnumByEtab[t.etab] ||= []).push(t.numero_utilisateur);
  }

  const linkRows = [];
  const specSet = {};
  let nbAffectes = 0, nbSansSpecialite = 0;

  for (const [etab, profs] of Object.entries(surnumByEtab)) {
    const spList = specsByEtab[etab];
    if (!spList || spList.length === 0) { nbSansSpecialite += profs.length; continue; }
    profs.sort();
    for (const num of profs) {
      // Spécialité la moins dotée de l'établissement
      let target = spList[0];
      for (const sp of spList) if ((domCount[sp] || 0) < (domCount[target] || 0)) target = sp;
      domCount[target] = (domCount[target] || 0) + 1;
      specSet[num] = specNom[target];
      for (const idMat of (coreBySpec[target] || [])) linkRows.push([num, idMat]);
      nbAffectes++;
    }
  }

  console.log(`→ ${nbAffectes} enseignant(s) à affecter, ${linkRows.length} lien(s) à créer…`);

  await sequelize.transaction(async (t) => {
    // specialite des enseignants
    const entries = Object.entries(specSet);
    for (let i = 0; i < entries.length; i++) {
      await sequelize.query(`UPDATE enseignant SET specialite = $1 WHERE numero_utilisateur = $2`,
        { bind: [entries[i][1], entries[i][0]], type: sequelize.QueryTypes.UPDATE, transaction: t });
    }
    // liens en lot
    const BATCH = 1000;
    for (let i = 0; i < linkRows.length; i += BATCH) {
      const chunk = linkRows.slice(i, i + BATCH);
      const values = chunk.map((_, k) => `($${k * 2 + 1}, $${k * 2 + 2})`).join(", ");
      await sequelize.query(
        `INSERT INTO enseignant_matiere (numero_utilisateur, id_matiere) VALUES ${values}
         ON CONFLICT (numero_utilisateur, id_matiere) DO NOTHING`,
        { bind: chunk.flat(), type: sequelize.QueryTypes.INSERT, transaction: t }
      );
    }
  });

  console.log(`\n✓ Terminé.`);
  console.log(`  Enseignants affectés          : ${nbAffectes}`);
  console.log(`  Liens créés                   : ${linkRows.length}`);
  if (nbSansSpecialite) console.log(`  Profs dans un étab. sans spécialité (non affectés) : ${nbSansSpecialite}`);

  const [vide] = await sequelize.query(
    `SELECT COUNT(*)::int n FROM enseignant e
     WHERE NOT EXISTS (SELECT 1 FROM enseignant_matiere em WHERE em.numero_utilisateur = e.numero_utilisateur)
       AND e.id_etablissement_principal IN (
         SELECT DISTINCT d.id_etablissement FROM specialite s
         JOIN niveau n ON s.id_niveau=n.id_niveau JOIN departement d ON n.id_departement=d.id_departement
         WHERE s.archived=false)`,
    { type: sequelize.QueryTypes.SELECT }
  );
  console.log(`  Enseignants encore sans cours (étab. avec spécialités) : ${vide.n}`);

  const [multi] = await sequelize.query(
    `SELECT COUNT(*)::int n FROM (
       SELECT em.numero_utilisateur
       FROM enseignant_matiere em JOIN matiere m ON m.id_matiere = em.id_matiere
       JOIN enseignant e ON e.numero_utilisateur = em.numero_utilisateur
       WHERE e.specialite NOT IN ('${GROUPS.join("','")}')
       GROUP BY em.numero_utilisateur HAVING COUNT(DISTINCT m.id_specialite) > 1
     ) x`,
    { type: sequelize.QueryTypes.SELECT }
  );
  console.log(`  Profs de domaine sur >1 spécialité (doit être 0) : ${multi.n}`);
}

run()
  .then(() => sequelize.close())
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("✗ Échec :", err.message);
    console.error(err);
    sequelize.close().finally(() => process.exit(1));
  });
