/**
 * Recalcule etudiant.moyenne_generale à partir des notes réelles, pour que le
 * champ stocké (dashboards) corresponde EXACTEMENT à la moyenne dérivée des
 * notes (pages de notes).
 *
 * Formule (moyenne générale académique) :
 *   moyenne_matière = Σ(note × coef_évaluation) / Σ(coef_évaluation)
 *   moyenne_générale = Σ(moyenne_matière × coef_matière) / Σ(coef_matière)
 *
 * Usage : node backend/scripts/recalculerMoyennesGenerales.js
 */
const sequelize = require("../config/database");

async function run() {
  console.log("→ Recalcul des moyennes générales à partir des notes…");
  const res = await sequelize.query(
    `UPDATE etudiant e
     SET moyenne_generale = sub.moy
     FROM (
       SELECT mm.numero_utilisateur,
              ROUND((SUM(mm.moy_mat * mm.coef_mat) / NULLIF(SUM(mm.coef_mat), 0))::numeric, 2) AS moy
       FROM (
         SELECT ne.numero_utilisateur,
                m.id_matiere,
                COALESCE(m.coefficient, 1) AS coef_mat,
                SUM(ne.note * COALESCE(ev.coefficient, 1))
                  / NULLIF(SUM(COALESCE(ev.coefficient, 1)), 0) AS moy_mat
         FROM note_etudiant ne
         JOIN evaluation ev ON ev.id_evaluation = ne.id_evaluation
         JOIN matiere m     ON m.id_matiere     = ev.id_matiere
         WHERE ne.note IS NOT NULL
         GROUP BY ne.numero_utilisateur, m.id_matiere, m.coefficient
       ) mm
       GROUP BY mm.numero_utilisateur
     ) sub
     WHERE e.numero_utilisateur = sub.numero_utilisateur`,
    { type: sequelize.QueryTypes.UPDATE }
  );

  // Vérification : écart résiduel stockée vs recalculée (doit être ~0)
  const [chk] = await sequelize.query(
    `SELECT ROUND(AVG(ABS(stockee - calculee))::numeric, 4) AS ecart_moyen,
            MAX(ABS(stockee - calculee)) AS ecart_max, COUNT(*)::int AS n
     FROM (
       SELECT e.moyenne_generale AS stockee,
              SUM(mm.moy_mat * mm.coef_mat) / NULLIF(SUM(mm.coef_mat),0) AS calculee
       FROM etudiant e
       JOIN (
         SELECT ne.numero_utilisateur, m.id_matiere, COALESCE(m.coefficient,1) coef_mat,
                SUM(ne.note*COALESCE(ev.coefficient,1))/NULLIF(SUM(COALESCE(ev.coefficient,1)),0) moy_mat
         FROM note_etudiant ne
         JOIN evaluation ev ON ev.id_evaluation=ne.id_evaluation
         JOIN matiere m ON m.id_matiere=ev.id_matiere
         GROUP BY ne.numero_utilisateur, m.id_matiere, m.coefficient
       ) mm ON mm.numero_utilisateur=e.numero_utilisateur
       WHERE e.moyenne_generale IS NOT NULL
       GROUP BY e.numero_utilisateur, e.moyenne_generale
       LIMIT 5000
     ) t`,
    { type: sequelize.QueryTypes.SELECT }
  );

  console.log(`✓ Moyennes recalculées.`);
  console.log(`  Écart résiduel moyen : ${chk.ecart_moyen} pt | max : ${chk.ecart_max} pt (sur ${chk.n})`);
}

run()
  .then(() => sequelize.close())
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("✗ Échec :", err.message);
    console.error(err);
    sequelize.close().finally(() => process.exit(1));
  });
