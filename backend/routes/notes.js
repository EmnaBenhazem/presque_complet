const express = require("express");
const router = express.Router();
const sequelize = require("../config/database");
const { authenticateToken } = require("../middleware/auth");

/**
 * US-045 — Saisie d'une note.
 *
 * POST /api/notes
 * Body : { id_evaluation, id_etudiant (= numero_utilisateur), note }
 *
 * - 400 Bad Request si la note n'est pas dans [0, 20]
 * - 404 si l'évaluation ou l'étudiant n'existe pas
 * - 201 Created + recalcul automatique de la moyenne générale de l'étudiant
 */
router.post("/", authenticateToken, async (req, res) => {
  try {
    const { id_evaluation, note } = req.body || {};
    const idEtudiant = req.body?.id_etudiant || req.body?.numero_utilisateur;

    // Champs requis
    if (!id_evaluation || !idEtudiant) {
      return res.status(400).json({ success: false, message: "id_evaluation et id_etudiant sont requis" });
    }

    // Validation de la note : nombre dans [0, 20]
    const noteVal = parseFloat(note);
    if (note === null || note === undefined || note === "" || isNaN(noteVal)) {
      return res.status(400).json({ success: false, message: "La note est requise et doit être un nombre" });
    }
    if (noteVal < 0 || noteVal > 20) {
      return res.status(400).json({ success: false, message: "La note doit être comprise entre 0 et 20" });
    }

    // L'évaluation existe ?
    const [ev] = await sequelize.query(
      `SELECT id_evaluation, id_matiere FROM evaluation WHERE id_evaluation = :idEv`,
      { replacements: { idEv: parseInt(id_evaluation) }, type: sequelize.QueryTypes.SELECT }
    );
    if (!ev) {
      return res.status(404).json({ success: false, message: "Évaluation introuvable" });
    }

    // L'étudiant existe ?
    const [etu] = await sequelize.query(
      `SELECT numero_utilisateur FROM etudiant WHERE numero_utilisateur = :num`,
      { replacements: { num: String(idEtudiant) }, type: sequelize.QueryTypes.SELECT }
    );
    if (!etu) {
      return res.status(404).json({ success: false, message: "Étudiant introuvable" });
    }

    // Upsert de la note
    await sequelize.query(
      `INSERT INTO note_etudiant (id_evaluation, numero_utilisateur, note)
       VALUES (:idEv, :num, :note)
       ON CONFLICT (id_evaluation, numero_utilisateur)
       DO UPDATE SET note = EXCLUDED.note, date_saisie = NOW()`,
      { replacements: { idEv: parseInt(id_evaluation), num: String(idEtudiant), note: noteVal }, type: sequelize.QueryTypes.INSERT }
    );

    // Recalcul automatique de la moyenne générale de CET étudiant
    // moyenne_matière = Σ(note × coef_éval) / Σ(coef_éval)
    // moyenne_générale = Σ(moyenne_matière × coef_matière) / Σ(coef_matière)
    await sequelize.query(
      `UPDATE etudiant e
       SET moyenne_generale = sub.moy
       FROM (
         SELECT mm.numero_utilisateur,
                ROUND((SUM(mm.moy_mat * mm.coef_mat) / NULLIF(SUM(mm.coef_mat), 0))::numeric, 2) AS moy
         FROM (
           SELECT ne.numero_utilisateur,
                  COALESCE(m.coefficient, 1) AS coef_mat,
                  SUM(ne.note * COALESCE(ev.coefficient, 1))
                    / NULLIF(SUM(COALESCE(ev.coefficient, 1)), 0) AS moy_mat
           FROM note_etudiant ne
           JOIN evaluation ev ON ev.id_evaluation = ne.id_evaluation
           JOIN matiere m     ON m.id_matiere     = ev.id_matiere
           WHERE ne.note IS NOT NULL AND ne.numero_utilisateur = :num
           GROUP BY ne.numero_utilisateur, m.id_matiere, m.coefficient
         ) mm
         GROUP BY mm.numero_utilisateur
       ) sub
       WHERE e.numero_utilisateur = sub.numero_utilisateur`,
      { replacements: { num: String(idEtudiant) }, type: sequelize.QueryTypes.UPDATE }
    );

    // Récupérer la moyenne recalculée
    const [maj] = await sequelize.query(
      `SELECT moyenne_generale FROM etudiant WHERE numero_utilisateur = :num`,
      { replacements: { num: String(idEtudiant) }, type: sequelize.QueryTypes.SELECT }
    );

    return res.status(201).json({
      success: true,
      message: "Note enregistrée avec succès",
      note: { id_evaluation: parseInt(id_evaluation), id_etudiant: String(idEtudiant), note: noteVal },
      moyenne_generale: maj ? parseFloat(maj.moyenne_generale) : null,
    });
  } catch (error) {
    console.error("Erreur saisie note:", error);
    return res.status(500).json({ success: false, message: "Erreur serveur", error: error.message });
  }
});

module.exports = router;
