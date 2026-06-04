/**
 * Enrichit la table `matiere` : chaque spécialité (non archivée) doit avoir
 * 7 matières au semestre 1 et 7 au semestre 2.
 *
 * Les matières « cœur de métier » existantes (3 en S1, 4 en S2 + séminaire)
 * sont conservées. On complète avec des UNITÉS TRANSVERSALES réalistes,
 * présentes dans la quasi-totalité des cursus LMD (langues, méthodologie,
 * numérique, entrepreneuriat, projet…), pour ne pas introduire d'incohérence
 * disciplinaire.
 *
 * Idempotent : ne dépasse jamais 7/semestre et ne réinsère pas une matière
 * dont le nom existe déjà pour la spécialité.
 *
 * Usage : node backend/scripts/enrichMatieresTransversales.js
 */
const sequelize = require("../config/database");

const CIBLE_PAR_SEMESTRE = 7;

// Pools d'unités transversales, par semestre, dans l'ordre de priorité.
// abbr → sert à fabriquer un code_matiere unique : `${abbr}-${id_specialite}`.
const POOL = {
  1: [
    { abbr: "ANG1", nom: "Anglais Technique 1", coef: 1.0, desc: "Compréhension et expression en anglais à visée professionnelle." },
    { abbr: "TEC1", nom: "Techniques d'Expression et de Communication 1", coef: 1.0, desc: "Communication écrite et orale, prise de parole." },
    { abbr: "MTU",  nom: "Méthodologie de Travail Universitaire", coef: 1.0, desc: "Méthodes de travail, recherche documentaire, organisation." },
    { abbr: "C2I",  nom: "Culture et Compétences Numériques", coef: 1.0, desc: "Bureautique, outils numériques et usages responsables (C2i)." },
    { abbr: "DRL",  nom: "Droit et Législation", coef: 1.0, desc: "Notions fondamentales de droit et cadre réglementaire." },
    { abbr: "STA",  nom: "Statistiques Appliquées", coef: 1.5, desc: "Statistiques descriptives et inférentielles appliquées." },
  ],
  2: [
    { abbr: "ANG2", nom: "Anglais Technique 2", coef: 1.0, desc: "Anglais professionnel : rédaction, présentation, terminologie." },
    { abbr: "TEC2", nom: "Techniques d'Expression et de Communication 2", coef: 1.0, desc: "Rapports, soutenances et communication professionnelle." },
    { abbr: "ENT",  nom: "Entrepreneuriat et Innovation", coef: 1.0, desc: "Création de valeur, modèle économique, esprit d'entreprendre." },
    { abbr: "GDP",  nom: "Gestion de Projet", coef: 1.5, desc: "Planification, pilotage et conduite de projet." },
    { abbr: "ETH",  nom: "Éthique et Déontologie Professionnelle", coef: 1.0, desc: "Valeurs, responsabilité et déontologie du métier." },
    { abbr: "PPP",  nom: "Projet Personnel et Professionnel", coef: 1.5, desc: "Construction du projet professionnel et préparation à l'insertion." },
  ],
};

async function run() {
  // Spécialités à traiter + leur année universitaire de référence + comptes
  const specs = await sequelize.query(
    `SELECT s.id_specialite,
            COALESCE(MAX(m.annee_universitaire), '2025-2026') AS annee
     FROM specialite s
     LEFT JOIN matiere m ON m.id_specialite = s.id_specialite
     WHERE s.archived = false
     GROUP BY s.id_specialite
     ORDER BY s.id_specialite`,
    { type: sequelize.QueryTypes.SELECT }
  );

  console.log(`→ ${specs.length} spécialités à traiter (cible ${CIBLE_PAR_SEMESTRE}/semestre)…`);

  let totalAjoutees = 0;
  let specModifiees = 0;
  let traitees = 0;

  for (const sp of specs) {
    const id = sp.id_specialite;

    // Matières existantes de la spécialité
    const existing = await sequelize.query(
      `SELECT nom_matiere, semestre FROM matiere WHERE id_specialite = $1`,
      { bind: [id], type: sequelize.QueryTypes.SELECT }
    );
    const nomsExistants = new Set(existing.map((r) => r.nom_matiere));
    const count = { 1: 0, 2: 0 };
    for (const r of existing) if (r.semestre === 1 || r.semestre === 2) count[r.semestre]++;

    const aInserer = [];
    for (const sem of [1, 2]) {
      let besoin = CIBLE_PAR_SEMESTRE - count[sem];
      if (besoin <= 0) continue;
      for (const mod of POOL[sem]) {
        if (besoin <= 0) break;
        if (nomsExistants.has(mod.nom)) continue; // évite les doublons
        nomsExistants.add(mod.nom);
        aInserer.push({
          nom: mod.nom,
          code: `${mod.abbr}-${id}`,
          coef: mod.coef,
          sem,
          annee: sp.annee,
          desc: mod.desc,
        });
        besoin--;
      }
    }

    if (aInserer.length > 0) {
      // Insert multi-lignes
      const values = [];
      const binds = [];
      aInserer.forEach((x, i) => {
        const b = i * 7;
        values.push(`($${b + 1}, $${b + 2}, $${b + 3}, $${b + 4}, $${b + 5}, $${b + 6}, $${b + 7})`);
        binds.push(x.nom, x.code, x.coef, id, x.sem, x.annee, x.desc);
      });
      await sequelize.query(
        `INSERT INTO matiere (nom_matiere, code_matiere, coefficient, id_specialite, semestre, annee_universitaire, description)
         VALUES ${values.join(", ")}`,
        { bind: binds, type: sequelize.QueryTypes.INSERT }
      );
      totalAjoutees += aInserer.length;
      specModifiees++;
    }

    traitees++;
    if (traitees % 200 === 0) console.log(`  … ${traitees}/${specs.length} spécialités traitées`);
  }

  console.log(`\n✓ Terminé. ${totalAjoutees} matière(s) ajoutée(s) sur ${specModifiees} spécialité(s).`);

  // Vérification
  const [v] = await sequelize.query(
    `SELECT
        ROUND(AVG(s1), 2) AS moy_s1,
        ROUND(AVG(s2), 2) AS moy_s2,
        MIN(s1) AS min_s1, MIN(s2) AS min_s2
     FROM (
       SELECT s.id_specialite,
              COUNT(*) FILTER (WHERE m.semestre = 1) AS s1,
              COUNT(*) FILTER (WHERE m.semestre = 2) AS s2
       FROM specialite s
       LEFT JOIN matiere m ON m.id_specialite = s.id_specialite
       WHERE s.archived = false
       GROUP BY s.id_specialite
     ) t`,
    { type: sequelize.QueryTypes.SELECT }
  );
  console.log("Vérif — moyenne S1:", v.moy_s1, "| S2:", v.moy_s2, "| min S1:", v.min_s1, "| min S2:", v.min_s2);
}

run()
  .then(() => sequelize.close())
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("✗ Échec de l'enrichissement :", err.message);
    sequelize.close().finally(() => process.exit(1));
  });
