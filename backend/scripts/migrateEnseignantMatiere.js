/**
 * Migration : enseignant_matiere lie désormais l'enseignant à une MATIÈRE
 * (colonne id_matiere) au lieu d'une SPÉCIALITÉ (colonne id_specialite).
 *
 * Modèle cible :
 *   enseignant ──(enseignant_matiere)──> matiere ──(id_specialite)──> specialite
 *
 * La spécialité d'un enseignant reste dérivable : DISTINCT des id_specialite
 * des matières qu'il enseigne.
 *
 * Migration des données :
 *   - chaque ancienne ligne (enseignant, spécialité) devient
 *     (enseignant, chaque matière de cette spécialité) ;
 *   - on complète avec les affectations précises déjà présentes dans
 *     enseignant_cours (enseignant, matière).
 *
 * Idempotent : détecte si la table est déjà au nouveau format et ne fait rien.
 *
 * Usage : node backend/scripts/migrateEnseignantMatiere.js
 */
const sequelize = require("../config/database");

async function columnExists(table, column) {
  const rows = await sequelize.query(
    `SELECT 1 FROM information_schema.columns
     WHERE table_name = $1 AND column_name = $2`,
    { bind: [table, column], type: sequelize.QueryTypes.SELECT }
  );
  return rows.length > 0;
}

async function run() {
  const hasMatiere = await columnExists("enseignant_matiere", "id_matiere");
  const hasSpecialite = await columnExists("enseignant_matiere", "id_specialite");

  if (hasMatiere && !hasSpecialite) {
    console.log("✓ enseignant_matiere est déjà au nouveau format (id_matiere). Rien à faire.");
    return;
  }
  if (!hasSpecialite) {
    throw new Error("Structure inattendue : ni id_specialite ni id_matiere exploitable.");
  }

  console.log("→ Migration de enseignant_matiere (id_specialite → id_matiere)…");

  await sequelize.transaction(async (t) => {
    const q = (sql) => sequelize.query(sql, { transaction: t });

    // 1. Nouvelle table
    await q(`
      CREATE TABLE enseignant_matiere_new (
        id                 SERIAL PRIMARY KEY,
        numero_utilisateur VARCHAR(50) NOT NULL
          REFERENCES utilisateur(numero_utilisateur) ON DELETE CASCADE,
        id_matiere         INTEGER NOT NULL
          REFERENCES matiere(id_matiere) ON DELETE CASCADE,
        UNIQUE (numero_utilisateur, id_matiere)
      )
    `);

    // 2. Expansion spécialité → matières
    await q(`
      INSERT INTO enseignant_matiere_new (numero_utilisateur, id_matiere)
      SELECT DISTINCT em.numero_utilisateur, m.id_matiere
      FROM enseignant_matiere em
      JOIN matiere m ON m.id_specialite = em.id_specialite
      ON CONFLICT (numero_utilisateur, id_matiere) DO NOTHING
    `);

    // 2b. Affectations précises déjà connues (enseignant_cours)
    await q(`
      INSERT INTO enseignant_matiere_new (numero_utilisateur, id_matiere)
      SELECT DISTINCT ec.numero_utilisateur, ec.id_matiere
      FROM enseignant_cours ec
      JOIN matiere m     ON m.id_matiere = ec.id_matiere
      JOIN enseignant en ON en.numero_utilisateur = ec.numero_utilisateur
      ON CONFLICT (numero_utilisateur, id_matiere) DO NOTHING
    `);

    // 3. Bascule
    await q(`DROP TABLE enseignant_matiere`);
    await q(`ALTER TABLE enseignant_matiere_new RENAME TO enseignant_matiere`);
    await q(`ALTER SEQUENCE enseignant_matiere_new_id_seq RENAME TO enseignant_matiere_id_seq`);
  });

  const [{ nb }] = await sequelize.query(
    `SELECT COUNT(*)::int AS nb FROM enseignant_matiere`,
    { type: sequelize.QueryTypes.SELECT }
  );
  console.log(`✓ Migration terminée. ${nb} liaison(s) enseignant↔matière.`);
}

run()
  .then(() => sequelize.close())
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("✗ Échec de la migration :", err.message);
    sequelize.close().finally(() => process.exit(1));
  });
