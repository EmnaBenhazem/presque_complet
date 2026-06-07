const express = require("express");
const router = express.Router();
const sequelize = require("../config/database");
const { authenticateToken, authorize } = require("../middleware/auth");

// Établissement principal de l'enseignant
const getEtablissement = async (num) => {
  const rows = await sequelize.query(
    `SELECT id_etablissement_principal AS etab FROM enseignant WHERE numero_utilisateur = :num`,
    { replacements: { num }, type: sequelize.QueryTypes.SELECT }
  );
  return rows[0]?.etab ?? null;
};

/**
 * US-055 — Dashboard enseignant (statistiques par matière + groupe).
 *
 * GET /api/dashboard/enseignant?matiere_id=28&groupe=G1
 *
 * - 401 si pas de token, 403 si le rôle n'est pas ENSEIGNANT
 * - 403 si la matière n'est pas affectée à l'enseignant connecté
 * - 200 OK : { stats:{ moyenne, mediane, ecart_type, nb_etudiants },
 *              distribution:[{tranche,nombre}], etudiants_a_risque:[...] }
 */
router.get("/enseignant", authenticateToken, authorize("ENSEIGNANT"), async (req, res) => {
  try {
    const ens = req.user.numero_utilisateur;
    const matiereId = parseInt(req.query.matiere_id);
    const groupe = req.query.groupe || null;

    if (!matiereId) {
      return res.status(400).json({ success: false, message: "matiere_id est requis" });
    }

    // Règle métier : 403 si la matière n'est pas affectée à cet enseignant
    const owns = await sequelize.query(
      `SELECT 1 FROM enseignant_matiere WHERE numero_utilisateur = :ens AND id_matiere = :mid`,
      { replacements: { ens, mid: matiereId }, type: sequelize.QueryTypes.SELECT }
    );
    if (!owns.length) {
      return res.status(403).json({
        success: false,
        message: "Accès refusé : cette matière ne vous est pas affectée",
      });
    }

    const etab = await getEtablissement(ens);

    // Moyenne pondérée de chaque étudiant DANS cette matière (filtrée par groupe)
    const rows = await sequelize.query(
      `SELECT ne.numero_utilisateur, u.nom, u.prenom, e.groupe,
              SUM(ne.note * COALESCE(ev.coefficient, 1))
                / NULLIF(SUM(COALESCE(ev.coefficient, 1)), 0) AS moy_mat
       FROM note_etudiant ne
       JOIN evaluation  ev ON ev.id_evaluation     = ne.id_evaluation
       JOIN etudiant    e  ON e.numero_utilisateur  = ne.numero_utilisateur
       JOIN utilisateur u  ON u.numero_utilisateur  = ne.numero_utilisateur
       WHERE ev.id_matiere = :mid AND ne.note IS NOT NULL
         AND (:grp::varchar  IS NULL OR e.groupe          = :grp)
         AND (:etab::integer IS NULL OR e.id_etablissement = :etab)
       GROUP BY ne.numero_utilisateur, u.nom, u.prenom, e.groupe`,
      { replacements: { mid: matiereId, grp: groupe, etab }, type: sequelize.QueryTypes.SELECT }
    );

    const vals = rows.map((r) => parseFloat(r.moy_mat)).filter((v) => !isNaN(v));
    const n = vals.length;
    const round2 = (x) => Math.round(x * 100) / 100;

    let moyenne = 0, mediane = 0, ecart_type = 0;
    if (n > 0) {
      moyenne = round2(vals.reduce((a, b) => a + b, 0) / n);
      const sorted = [...vals].sort((a, b) => a - b);
      mediane = round2(n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2);
      const variance = vals.reduce((a, b) => a + (b - moyenne) ** 2, 0) / n; // écart-type population
      ecart_type = round2(Math.sqrt(variance));
    }

    // Distribution des notes par tranches
    const tranches = [
      { tranche: "<8", min: -Infinity, max: 8 },
      { tranche: "8-10", min: 8, max: 10 },
      { tranche: "10-12", min: 10, max: 12 },
      { tranche: "12-14", min: 12, max: 14 },
      { tranche: "14-16", min: 14, max: 16 },
      { tranche: "16-20", min: 16, max: Infinity },
    ];
    const distribution = tranches.map((t) => ({
      tranche: t.tranche,
      nombre: vals.filter((v) => v >= t.min && v < t.max).length,
    }));

    // Étudiants à risque (moyenne matière < 10)
    const etudiants_a_risque = rows
      .filter((r) => parseFloat(r.moy_mat) < 10)
      .map((r) => ({
        numero_utilisateur: r.numero_utilisateur,
        nom: r.nom,
        prenom: r.prenom,
        groupe: r.groupe,
        moyenne: round2(parseFloat(r.moy_mat)),
      }))
      .sort((a, b) => a.moyenne - b.moyenne);

    return res.json({
      success: true,
      data: {
        matiere_id: matiereId,
        groupe,
        stats: { moyenne, mediane, ecart_type, nb_etudiants: n },
        distribution,
        etudiants_a_risque,
      },
    });
  } catch (error) {
    console.error("Erreur dashboard enseignant (US-055):", error);
    return res.status(500).json({ success: false, message: "Erreur serveur", error: error.message });
  }
});

module.exports = router;
