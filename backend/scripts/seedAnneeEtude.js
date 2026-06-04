/**
 * Ajoute et renseigne etudiant.annee_etude : l'année courante de l'étudiant
 * dans son cursus (1..duree_annees du niveau).
 *
 *   - Licence (3 ans)            → 1, 2 ou 3  → L1 / L2 / L3
 *   - Master (2 ans)             → 1 ou 2     → M1 / M2
 *   - Cycle préparatoire (2 ans) → 1 ou 2
 *   - etc.
 *
 * Répartition déterministe via md5(numero_utilisateur) (stable, reproductible).
 * Idempotent : ne renseigne que les étudiants sans année d'étude.
 *
 * Usage : node backend/scripts/seedAnneeEtude.js
 */
const sequelize = require("../config/database");

async function run() {
  await sequelize.query(`ALTER TABLE etudiant ADD COLUMN IF NOT EXISTS annee_etude INTEGER`).catch(() => {});

  console.log("→ Attribution de l'année d'étude (1..durée du niveau)…");
  await sequelize.query(
    `UPDATE etudiant e
     SET annee_etude = 1 + (get_byte(decode(md5(e.numero_utilisateur), 'hex'), 0)
                            % GREATEST(1, COALESCE(n.duree_annees, 3)))
     FROM specialite s
     JOIN niveau n ON n.id_niveau = s.id_niveau
     WHERE s.id_specialite = e.id_specialite
       AND e.annee_etude IS NULL`,
    { type: sequelize.QueryTypes.UPDATE }
  );
  // Filet de sécurité : les rares étudiants sans niveau résolu → année 1
  await sequelize.query(`UPDATE etudiant SET annee_etude = 1 WHERE annee_etude IS NULL`).catch(() => {});

  const dist = await sequelize.query(
    `SELECT n.type_niveau, e.annee_etude, COUNT(*)::int nb
     FROM etudiant e
     JOIN specialite s ON s.id_specialite = e.id_specialite
     JOIN niveau n ON n.id_niveau = s.id_niveau
     GROUP BY n.type_niveau, e.annee_etude
     ORDER BY n.type_niveau, e.annee_etude`,
    { type: sequelize.QueryTypes.SELECT }
  );
  console.log("✓ Terminé. Répartition (niveau / année) :");
  console.table(dist);
}

run()
  .then(() => sequelize.close())
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("✗ Échec :", err.message);
    sequelize.close().finally(() => process.exit(1));
  });
