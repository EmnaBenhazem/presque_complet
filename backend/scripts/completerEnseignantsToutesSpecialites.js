/**
 * Complète, pour TOUTES les spécialités de TOUS les établissements, les
 * affectations enseignant ↔ matière, afin qu'aucun compte étudiant ou
 * enseignant n'ait de données manquantes.
 *
 * Règles (mêmes que la réorganisation des spécialités de démo) :
 *   - Chaque matière CŒUR d'une spécialité est confiée à un enseignant de
 *     DOMAINE de l'établissement (1 enseignant = 1 spécialité).
 *   - Les matières TRANSVERSALES sont confiées à des enseignants TRANSVERSAUX
 *     dédiés de l'établissement (un par grand groupe).
 *
 * Réutilise en priorité les enseignants EXISTANTS et libres de l'établissement ;
 * n'en crée de nouveaux que si le vivier est épuisé.
 *
 * Additif & idempotent : ne touche pas aux matières déjà affectées, donc
 * préserve le travail déjà réalisé sur les spécialités de démo.
 *
 * Usage : node backend/scripts/completerEnseignantsToutesSpecialites.js
 */
const sequelize = require("../config/database");
const bcrypt = require("bcrypt");

const TRANSVERSAL_GROUPS = {
  "Langues et Communication": [
    "Anglais Technique 1", "Anglais Technique 2",
    "Techniques d'Expression et de Communication 1",
    "Techniques d'Expression et de Communication 2",
  ],
  "Méthodologie et Outils": [
    "Méthodologie de Travail Universitaire",
    "Culture et Compétences Numériques", "Statistiques Appliquées",
  ],
  "Droit et Éthique": [
    "Droit et Législation", "Éthique et Déontologie Professionnelle",
  ],
  "Entrepreneuriat et Projet": [
    "Entrepreneuriat et Innovation", "Gestion de Projet",
    "Projet Personnel et Professionnel",
  ],
};
const NAME_TO_GROUP = {};
for (const [g, noms] of Object.entries(TRANSVERSAL_GROUPS)) noms.forEach((n) => (NAME_TO_GROUP[n] = g));
const GROUPS = Object.keys(TRANSVERSAL_GROUPS);

const PRENOMS = ["Sami","Leila","Anis","Rim","Mongi","Fatma","Hela","Mouna","Nizar","Sana","Walid","Sonia","Karim","Olfa","Hedi","Ramzi","Ines","Mehdi","Dorra","Fehmi","Sabrine","Mourad","Yosra","Slim"];
const NOMS = ["Mejri","Ferchichi","Khalil","Nasri","Saidani","Chedly","Bouzgarrou","Rekik","Hammami","Khelifi","Gabsi","Toumi","Sassi","Lahmar","Najjar","Ouni","Brahmi","Aouadi","Gader","Hamza"];

let createdCount = 0;
const usedCins = new Set();
function genCin() {
  let c;
  do { c = String(40000000 + Math.floor(Math.random() * 50000000)); } while (usedCins.has(c));
  usedCins.add(c);
  return c;
}

async function createTeacher(t, { idEtab, specialite }, emailDomain) {
  const hash = await bcrypt.hash("Enseignant2024", 10);
  createdCount += 1;
  const n = createdCount;
  const prenom = PRENOMS[n % PRENOMS.length];
  const nom = NOMS[(n * 7) % NOMS.length];
  const num = `USR-ENS-AUTO-${Date.now()}-${n}`;
  const numE = `ENS-AUTO-${Date.now()}-${n}`;
  const email = `${prenom}.${nom}.auto${n}.${Date.now()}@${emailDomain}`
    .normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, "").toLowerCase();
  await sequelize.query(
    `INSERT INTO utilisateur (numero_utilisateur, nom, prenom, email, mot_de_passe, type_utilisateur, statut, date_creation)
     VALUES ($1,$2,$3,$4,$5,'ENSEIGNANT','ACTIF',NOW())`,
    { bind: [num, nom, prenom, email, hash], type: sequelize.QueryTypes.INSERT, transaction: t }
  );
  await sequelize.query(
    `INSERT INTO enseignant (numero_utilisateur, numero_enseignant, cin, id_etablissement_principal, specialite, grade, date_recrutement)
     VALUES ($1,$2,$3,$4,$5,'Assistant','2021-09-01')`,
    { bind: [num, numE, genCin(), idEtab, specialite], type: sequelize.QueryTypes.INSERT, transaction: t }
  );
  return num;
}

async function run() {
  console.log("→ Chargement des données…");

  // Spécialités actives → établissement + email domain
  const specs = await sequelize.query(
    `SELECT s.id_specialite, s.nom_specialite, d.id_etablissement,
            COALESCE(NULLIF(split_part(et.email,'@',2),''),'univ.tn') AS email_domain
     FROM specialite s
     JOIN niveau n        ON s.id_niveau = n.id_niveau
     JOIN departement d   ON n.id_departement = d.id_departement
     JOIN etablissement et ON et.id_etablissement = d.id_etablissement
     WHERE s.archived = false`,
    { type: sequelize.QueryTypes.SELECT }
  );
  const specEtab = {}, specNom = {}, etabDomain = {}, specsByEtab = {};
  for (const s of specs) {
    specEtab[s.id_specialite] = s.id_etablissement;
    specNom[s.id_specialite] = s.nom_specialite;
    etabDomain[s.id_etablissement] = s.email_domain;
    (specsByEtab[s.id_etablissement] ||= []).push(s.id_specialite);
  }

  // Matières des spécialités actives
  const mats = await sequelize.query(
    `SELECT m.id_matiere, m.id_specialite, m.nom_matiere
     FROM matiere m JOIN specialite s ON s.id_specialite = m.id_specialite
     WHERE s.archived = false`,
    { type: sequelize.QueryTypes.SELECT }
  );

  // Liens existants + comptes par enseignant + matières déjà affectées
  const links = await sequelize.query(
    `SELECT em.id_matiere, em.numero_utilisateur FROM enseignant_matiere em`,
    { type: sequelize.QueryTypes.SELECT }
  );
  const matiereLie = new Set(links.map((l) => l.id_matiere));
  const linkCount = {};
  for (const l of links) linkCount[l.numero_utilisateur] = (linkCount[l.numero_utilisateur] || 0) + 1;

  // Enseignants par établissement (+ leur specialite courante)
  const teachers = await sequelize.query(
    `SELECT numero_utilisateur, id_etablissement_principal AS etab, specialite FROM enseignant`,
    { type: sequelize.QueryTypes.SELECT }
  );
  const freePool = {};   // etab -> [num] sans aucun lien
  const transvByEtab = {}; // etab -> { group -> num } déjà en place
  const coreLinkedBySpec = {}; // spec -> Set(num) liés à une matière cœur

  for (const t of teachers) {
    if (!linkCount[t.numero_utilisateur]) (freePool[t.etab] ||= []).push(t.numero_utilisateur);
    if (GROUPS.includes(t.specialite) && linkCount[t.numero_utilisateur]) {
      (transvByEtab[t.etab] ||= {})[t.specialite] = t.numero_utilisateur;
    }
  }
  // ordre stable du pool
  for (const e of Object.keys(freePool)) freePool[e].sort();

  // Pré-groupage des matières par spécialité (cœur / transversales)
  const matsBySpec = {};
  const matSpec = {}, matName = {};
  for (const m of mats) {
    matSpec[m.id_matiere] = m.id_specialite;
    matName[m.id_matiere] = m.nom_matiere;
    const bucket = (matsBySpec[m.id_specialite] ||= { core: [], transv: [] });
    if (NAME_TO_GROUP[m.nom_matiere]) bucket.transv.push(m);
    else bucket.core.push(m);
  }
  for (const l of links) {
    const sp = matSpec[l.id_matiere];
    if (sp === undefined) continue;
    if (!NAME_TO_GROUP[matName[l.id_matiere]]) {
      (coreLinkedBySpec[sp] ||= new Set()).add(l.numero_utilisateur);
    }
  }

  const popFree = (etab) => (freePool[etab] && freePool[etab].length ? freePool[etab].shift() : null);

  const linkRows = [];   // [num, id_matiere]
  const specSet = {};    // num -> specialite à définir
  let nbEtab = 0;

  await sequelize.transaction(async (t) => {
    for (const etab of Object.keys(specsByEtab)) {
      nbEtab++;
      const domain = etabDomain[etab];
      const transv = (transvByEtab[etab] ||= {});

      // Groupes transversaux réellement nécessaires : ceux qui ont au moins
      // une matière transversale NON encore affectée dans cet établissement.
      // (Évite de créer des profs transversaux « fantômes » sans matière.)
      const neededGroups = new Set();
      for (const sp of specsByEtab[etab]) {
        for (const m of ((matsBySpec[sp] || {}).transv || [])) {
          if (!matiereLie.has(m.id_matiere)) neededGroups.add(NAME_TO_GROUP[m.nom_matiere]);
        }
      }
      for (const g of neededGroups) {
        if (!transv[g]) {
          let num = popFree(etab);
          if (!num) num = await createTeacher(t, { idEtab: parseInt(etab), specialite: g }, domain);
          transv[g] = num;
          specSet[num] = g;
        }
      }

      // Domaine : pour chaque spécialité
      for (const sp of specsByEtab[etab]) {
        let domTeachers = coreLinkedBySpec[sp] ? [...coreLinkedBySpec[sp]] : [];
        if (domTeachers.length === 0) {
          let num = popFree(etab);
          if (!num) num = await createTeacher(t, { idEtab: parseInt(etab), specialite: specNom[sp] }, domain);
          else specSet[num] = specNom[sp];
          domTeachers = [num];
        }
        // Matières de la spécialité (pré-groupées)
        const { core, transv: transvMats } = matsBySpec[sp] || { core: [], transv: [] };
        // Cœur non liées → réparties entre les profs de domaine
        let ci = 0;
        for (const m of core) {
          if (matiereLie.has(m.id_matiere)) continue;
          linkRows.push([domTeachers[ci % domTeachers.length], m.id_matiere]);
          ci++;
        }
        // Transversales non liées → prof transversal du groupe
        for (const m of transvMats) {
          if (matiereLie.has(m.id_matiere)) continue;
          linkRows.push([transv[NAME_TO_GROUP[m.nom_matiere]], m.id_matiere]);
        }
      }
    }

    // Mise à jour des specialite des enseignants réutilisés
    console.log(`→ Mise à jour specialite de ${Object.keys(specSet).length} enseignant(s)…`);
    const updEntries = Object.entries(specSet);
    for (let i = 0; i < updEntries.length; i++) {
      const [num, spec] = updEntries[i];
      await sequelize.query(`UPDATE enseignant SET specialite = $1 WHERE numero_utilisateur = $2`,
        { bind: [spec, num], type: sequelize.QueryTypes.UPDATE, transaction: t });
    }

    // Insertion en lot des liens
    console.log(`→ Insertion de ${linkRows.length} lien(s) enseignant↔matière…`);
    const BATCH = 1000;
    for (let i = 0; i < linkRows.length; i += BATCH) {
      const chunk = linkRows.slice(i, i + BATCH);
      const values = chunk.map((_, k) => `($${k * 2 + 1}, $${k * 2 + 2})`).join(", ");
      const binds = chunk.flat();
      await sequelize.query(
        `INSERT INTO enseignant_matiere (numero_utilisateur, id_matiere) VALUES ${values}
         ON CONFLICT (numero_utilisateur, id_matiere) DO NOTHING`,
        { bind: binds, type: sequelize.QueryTypes.INSERT, transaction: t }
      );
    }
  });

  console.log(`\n✓ Terminé. ${nbEtab} établissement(s) traité(s).`);
  console.log(`  Liens créés                 : ${linkRows.length}`);
  console.log(`  Enseignants créés (vivier épuisé) : ${createdCount}`);

  const [orphan] = await sequelize.query(
    `SELECT COUNT(*)::int n FROM matiere m
     JOIN specialite s ON s.id_specialite = m.id_specialite AND s.archived = false
     WHERE NOT EXISTS (SELECT 1 FROM enseignant_matiere em WHERE em.id_matiere = m.id_matiere)`,
    { type: sequelize.QueryTypes.SELECT }
  );
  console.log(`  Matières sans enseignant (doit être 0) : ${orphan.n}`);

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
