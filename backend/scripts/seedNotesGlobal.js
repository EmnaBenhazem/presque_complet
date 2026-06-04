/**
 * Peuple la page des notes : crée des évaluations et des notes pour TOUS les
 * étudiants, afin que « Mes notes » (étudiant) et la « Gestion des Notes »
 * (enseignant) ne soient plus vides.
 *
 *   - 2 évaluations par matière (Devoir Surveillé coef 1, Examen Final coef 2).
 *   - Une note par (étudiant, évaluation) des matières de SA spécialité,
 *     générée autour de sa moyenne_generale (± bruit), bornée 0–20, arrondie
 *     au quart de point → les notes restent cohérentes avec la moyenne affichée
 *     dans le dashboard.
 *
 * Tout est fait en SQL (INSERT … SELECT), donc rapide même sur ~2,7 M de notes.
 * Idempotent : ne recrée pas une évaluation/note déjà présente.
 *
 * Usage : node backend/scripts/seedNotesGlobal.js
 */
const sequelize = require("../config/database");

async function ensureTables() {
  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS evaluation (
      id_evaluation SERIAL PRIMARY KEY,
      id_matiere    INTEGER NOT NULL,
      nom           VARCHAR(200) NOT NULL,
      type          VARCHAR(100) DEFAULT 'Devoir Surveillé',
      date          DATE,
      coefficient   NUMERIC(4,2) DEFAULT 1,
      date_creation TIMESTAMP DEFAULT NOW()
    )`);
  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS note_etudiant (
      id_note            SERIAL PRIMARY KEY,
      id_evaluation      INTEGER NOT NULL REFERENCES evaluation(id_evaluation) ON DELETE CASCADE,
      numero_utilisateur VARCHAR(50) NOT NULL,
      note               NUMERIC(4,2),
      date_saisie        TIMESTAMP DEFAULT NOW(),
      UNIQUE(id_evaluation, numero_utilisateur)
    )`);
}

async function run() {
  await ensureTables();

  // 1. Deux évaluations par matière (uniquement celles qui n'en ont pas).
  console.log("→ Création des évaluations (2 par matière)…");
  const evalRes = await sequelize.query(
    `INSERT INTO evaluation (id_matiere, nom, type, date, coefficient)
     SELECT m.id_matiere, x.nom, x.type, x.dte, x.coef
     FROM matiere m
     CROSS JOIN (VALUES
        ('Devoir Surveillé', 'Devoir Surveillé', DATE '2025-11-20', 1.0),
        ('Examen Final',     'Examen Final',     DATE '2026-01-12', 2.0)
     ) AS x(nom, type, dte, coef)
     WHERE NOT EXISTS (SELECT 1 FROM evaluation ev WHERE ev.id_matiere = m.id_matiere)`,
    { type: sequelize.QueryTypes.INSERT }
  );
  const [{ nbe }] = await sequelize.query(`SELECT COUNT(*)::int nbe FROM evaluation`, { type: sequelize.QueryTypes.SELECT });
  console.log(`  Évaluations totales : ${nbe}`);

  // 2. Notes pour chaque (étudiant, évaluation de sa spécialité) manquante.
  //    note ≈ moyenne_generale ± 2.5, bornée 0–20, arrondie à 0.25.
  console.log("→ Génération des notes (cohérentes avec moyenne_generale)…");
  const noteRes = await sequelize.query(
    `INSERT INTO note_etudiant (id_evaluation, numero_utilisateur, note)
     SELECT ev.id_evaluation, e.numero_utilisateur,
            GREATEST(0, LEAST(20,
              ROUND( ((COALESCE(e.moyenne_generale, 10) + (random() * 5 - 2.5))::numeric) * 4 ) / 4
            ))
     FROM etudiant e
     JOIN matiere m    ON m.id_specialite = e.id_specialite
     JOIN evaluation ev ON ev.id_matiere   = m.id_matiere
     WHERE NOT EXISTS (
       SELECT 1 FROM note_etudiant ne
       WHERE ne.id_evaluation = ev.id_evaluation
         AND ne.numero_utilisateur = e.numero_utilisateur
     )`,
    { type: sequelize.QueryTypes.INSERT }
  );

  const [{ nbn }] = await sequelize.query(`SELECT COUNT(*)::int nbn FROM note_etudiant`, { type: sequelize.QueryTypes.SELECT });
  const [{ nbs }] = await sequelize.query(
    `SELECT COUNT(DISTINCT numero_utilisateur)::int nbs FROM note_etudiant`,
    { type: sequelize.QueryTypes.SELECT }
  );
  console.log(`\n✓ Terminé.`);
  console.log(`  Notes totales : ${nbn}`);
  console.log(`  Étudiants ayant des notes : ${nbs}`);

  // Vérif cohérence : écart moyen entre moyenne calculée et moyenne_generale
  const [chk] = await sequelize.query(
    `SELECT ROUND(AVG(ABS(calc - moyenne_generale))::numeric, 2) AS ecart_moyen
     FROM (
       SELECT e.numero_utilisateur, e.moyenne_generale,
              SUM(ne.note * ev.coefficient) / NULLIF(SUM(ev.coefficient),0) AS calc
       FROM etudiant e
       JOIN note_etudiant ne ON ne.numero_utilisateur = e.numero_utilisateur
       JOIN evaluation ev    ON ev.id_evaluation = ne.id_evaluation
       WHERE e.moyenne_generale IS NOT NULL
       GROUP BY e.numero_utilisateur, e.moyenne_generale
       LIMIT 5000
     ) t`,
    { type: sequelize.QueryTypes.SELECT }
  );
  console.log(`  Écart moyen |moyenne calculée − moyenne_generale| ≈ ${chk.ecart_moyen} pt (échantillon)`);
}

run()
  .then(() => sequelize.close())
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("✗ Échec :", err.message);
    console.error(err);
    sequelize.close().finally(() => process.exit(1));
  });
