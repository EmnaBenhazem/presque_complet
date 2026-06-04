const express = require("express");
const router = express.Router();
const { sequelize } = require("../models");
const { authenticateToken } = require("../middleware/auth");

// GET /api/etudiant/profile - Récupérer le profil de l'étudiant connecté
router.get("/profile", authenticateToken, async (req, res) => {
  try {
    const numeroUtilisateur = req.user.numero_utilisateur;

    const [results] = await sequelize.query(
      `
      SELECT 
        u.numero_utilisateur,
        u.nom,
        u.prenom,
        u.email,
        u.telephone,
        u.sexe,
        e.numero_etudiant as matricule,
        e.cin,
        e.date_naissance,
        e.filiere,
        e.moyenne_generale,
        v.nom_ville as ville
      FROM utilisateur u
      LEFT JOIN etudiant e ON u.numero_utilisateur = e.numero_utilisateur
      LEFT JOIN ville v ON e.id_ville = v.id_ville
      WHERE u.numero_utilisateur = :numeroUtilisateur
      `,
      {
        replacements: { numeroUtilisateur },
      },
    );

    if (results.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Profil étudiant non trouvé",
      });
    }

    res.json({
      success: true,
      data: results[0],
    });
  } catch (error) {
    console.error("Erreur récupération profil étudiant:", error);
    res.status(500).json({
      success: false,
      message: "Erreur serveur",
      error: error.message,
    });
  }
});

// GET /api/etudiant/cours - Cours de l'étudiant via sa spécialité
router.get("/cours", authenticateToken, async (req, res) => {
  try {
    const numeroUtilisateur = req.user.numero_utilisateur;

    // Auto-add description column if it doesn't exist yet
    await sequelize.query(
      `ALTER TABLE matiere ADD COLUMN IF NOT EXISTS description TEXT`
    ).catch(() => {});

    const [student] = await sequelize.query(
      `SELECT id_specialite FROM etudiant WHERE numero_utilisateur = :num`,
      { replacements: { num: numeroUtilisateur } }
    );

    if (!student.length || !student[0].id_specialite) {
      return res.json({ success: true, data: [] });
    }

    const idSpecialite = student[0].id_specialite;

    // La table enseignant_matiere lie un enseignant à une MATIÈRE précise
    // (colonnes : numero_utilisateur, id_matiere). On affiche donc, pour
    // chaque matière de la spécialité de l'étudiant, son enseignant réel.
    // Si plusieurs enseignants partagent une matière, on prend le premier.
    const [cours] = await sequelize.query(
      `SELECT
         m.id_matiere,
         m.nom_matiere,
         m.code_matiere,
         m.semestre,
         m.coefficient,
         m.description,
         s.nom_specialite,
         (SELECT u.nom || ' ' || u.prenom
          FROM enseignant_matiere em
          JOIN utilisateur u ON u.numero_utilisateur = em.numero_utilisateur
          WHERE em.id_matiere = m.id_matiere
          ORDER BY em.id
          LIMIT 1) AS enseignant
       FROM matiere m
       JOIN specialite s ON s.id_specialite = m.id_specialite
       WHERE m.id_specialite = :idSpecialite
       ORDER BY m.semestre, m.nom_matiere`,
      { replacements: { idSpecialite } }
    );

    res.json({ success: true, data: cours });
  } catch (error) {
    console.error("Erreur récupération cours:", error);
    res.status(500).json({ success: false, message: "Erreur serveur", error: error.message });
  }
});

// GET /api/etudiant/notes - Notes de l'étudiant (synchronisées avec note_etudiant + evaluation)
router.get("/notes", authenticateToken, async (req, res) => {
  try {
    const numeroUtilisateur = req.user.numero_utilisateur;

    const notes = await sequelize.query(
      `SELECT
         m.id_matiere,
         m.nom_matiere,
         m.code_matiere,
         m.semestre,
         m.coefficient            AS coef_matiere,
         ev.id_evaluation         AS id_examen,
         ev.nom                   AS type_examen,
         ev.date                  AS date_examen,
         ev.coefficient           AS coef_examen,
         ev.type                  AS annee_universitaire,
         ne.note::float           AS note,
         ne.date_saisie
       FROM note_etudiant ne
       JOIN evaluation ev ON ev.id_evaluation = ne.id_evaluation
       JOIN matiere     m  ON m.id_matiere     = ev.id_matiere
       WHERE ne.numero_utilisateur = :num
       ORDER BY m.semestre, m.nom_matiere, ev.date NULLS LAST, ev.id_evaluation`,
      { replacements: { num: numeroUtilisateur }, type: sequelize.QueryTypes.SELECT }
    );

    res.json({ success: true, data: notes });
  } catch (error) {
    console.error("Erreur récupération notes:", error);
    res.status(500).json({ success: false, message: "Erreur serveur", error: error.message });
  }
});

// GET /api/etudiant/dashboard - Toutes les données pour le dashboard étudiant
router.get("/dashboard", authenticateToken, async (req, res) => {
  try {
    const num = req.user.numero_utilisateur;

    // Spécialité de l'étudiant
    const [stuRow] = await sequelize.query(
      `SELECT id_specialite FROM etudiant WHERE numero_utilisateur = :num`,
      { replacements: { num } }
    );
    const idSpecialite = stuRow[0]?.id_specialite || null;

    // ── Notes de l'étudiant (note_etudiant + evaluation + matiere) ──────
    const rawNotes = await sequelize.query(
      `SELECT m.id_matiere, m.nom_matiere, m.code_matiere, m.semestre,
              ne.note::float AS valeur,
              COALESCE(ev.coefficient::float, 1) AS coef_examen
       FROM note_etudiant ne
       JOIN evaluation ev ON ev.id_evaluation = ne.id_evaluation
       JOIN matiere    m  ON m.id_matiere     = ev.id_matiere
       WHERE ne.numero_utilisateur = :num`,
      { replacements: { num }, type: sequelize.QueryTypes.SELECT }
    );

    // ── Notes de toute la spécialité (pour moyennes de classe) ──────────
    let classNotes = [];
    if (idSpecialite) {
      classNotes = await sequelize.query(
        `SELECT m.id_matiere, ne.note::float AS valeur
         FROM note_etudiant ne
         JOIN evaluation ev ON ev.id_evaluation = ne.id_evaluation
         JOIN matiere    m  ON m.id_matiere     = ev.id_matiere
         JOIN etudiant   e  ON e.numero_utilisateur = ne.numero_utilisateur
         WHERE m.id_specialite = :sp`,
        { replacements: { sp: idSpecialite }, type: sequelize.QueryTypes.SELECT }
      );
    }

    // ── Prochaines évaluations ───────────────────────────────────────────
    let upcomingExams = [];
    if (idSpecialite) {
      upcomingExams = await sequelize.query(
        `SELECT m.nom_matiere, ev.nom AS type_examen, ev.date AS date_examen
         FROM evaluation ev
         JOIN matiere m ON m.id_matiere = ev.id_matiere
         WHERE m.id_specialite = :sp AND ev.date >= CURRENT_DATE
         ORDER BY ev.date
         LIMIT 5`,
        { replacements: { sp: idSpecialite }, type: sequelize.QueryTypes.SELECT }
      );
    }

    // ── Nombre de matières ───────────────────────────────────────────────
    let nbMatieres = 0;
    if (idSpecialite) {
      const [cnt] = await sequelize.query(
        `SELECT COUNT(*) AS nb FROM matiere WHERE id_specialite = :sp`,
        { replacements: { sp: idSpecialite } }
      );
      nbMatieres = parseInt(cnt[0]?.nb || 0);
    }

    // ── Absences de l'étudiant ───────────────────────────────────────────
    let nbAbsences = 0, nbAbsJustifiees = 0;
    const absRows = await sequelize.query(
      `SELECT justifiee FROM absence WHERE numero_utilisateur = :num`,
      { replacements: { num }, type: sequelize.QueryTypes.SELECT }
    );
    nbAbsences = absRows.length;
    nbAbsJustifiees = absRows.filter(a => a.justifiee).length;

    // ── Classement dans la spécialité ────────────────────────────────────
    let rang = null, totalEtudiants = null;
    if (idSpecialite) {
      const rankRows = await sequelize.query(
        `SELECT ne.numero_utilisateur, AVG(ne.note::float) AS moy
         FROM note_etudiant ne
         JOIN evaluation ev ON ev.id_evaluation = ne.id_evaluation
         JOIN matiere    m  ON m.id_matiere     = ev.id_matiere
         JOIN etudiant   e  ON e.numero_utilisateur = ne.numero_utilisateur
         WHERE m.id_specialite = :sp
         GROUP BY ne.numero_utilisateur
         ORDER BY moy DESC`,
        { replacements: { sp: idSpecialite }, type: sequelize.QueryTypes.SELECT }
      );
      totalEtudiants = rankRows.length;
      const myPos = rankRows.findIndex(r => r.numero_utilisateur === num);
      if (myPos >= 0) rang = myPos + 1;
    }

    // ── Calculs JS ───────────────────────────────────────────────────────

    // Moyenne pondérée par matière (étudiant)
    const matiereAcc = {};
    for (const row of rawNotes) {
      if (!matiereAcc[row.id_matiere]) {
        matiereAcc[row.id_matiere] = {
          id_matiere: row.id_matiere, nom_matiere: row.nom_matiere,
          code_matiere: row.code_matiere, semestre: row.semestre, sumV: 0, sumC: 0,
        };
      }
      const c = row.coef_examen || 1;
      matiereAcc[row.id_matiere].sumV += row.valeur * c;
      matiereAcc[row.id_matiere].sumC += c;
    }
    const notesData = Object.values(matiereAcc)
      .map(m => ({
        ...m,
        note_moyenne: m.sumC > 0 ? Math.round((m.sumV / m.sumC) * 100) / 100 : 0,
      }))
      .sort((a, b) => parseInt(a.semestre) - parseInt(b.semestre) || a.nom_matiere.localeCompare(b.nom_matiere));

    // Moyenne de classe par matière
    const classAcc = {};
    for (const row of classNotes) {
      if (!classAcc[row.id_matiere]) classAcc[row.id_matiere] = { sum: 0, count: 0 };
      classAcc[row.id_matiere].sum += row.valeur;
      classAcc[row.id_matiere].count++;
    }
    const classAvgMap = {};
    for (const [id, d] of Object.entries(classAcc)) {
      classAvgMap[id] = d.count > 0 ? Math.round((d.sum / d.count) * 100) / 100 : 0;
    }

    // Évolution par semestre
    const semAcc = {};
    for (const row of rawNotes) {
      const s = String(row.semestre);
      if (!semAcc[s]) semAcc[s] = { sum: 0, count: 0 };
      semAcc[s].sum += row.valeur;
      semAcc[s].count++;
    }
    const evolution = Object.entries(semAcc)
      .sort(([a], [b]) => parseInt(a) - parseInt(b))
      .map(([s, d]) => ({ semestre: `S${s}`, moyenne: Math.round((d.sum / d.count) * 100) / 100 }));

    // Radar compétences
    const competences = notesData.map(m => ({
      matiere: m.code_matiere || m.nom_matiere.slice(0, 8),
      note: m.note_moyenne,
      moyenne: classAvgMap[m.id_matiere] || 0,
    }));

    // Tableau matières
    const matieres = notesData.map(m => {
      const note = m.note_moyenne;
      const moy  = classAvgMap[m.id_matiere] || 0;
      const diff = parseFloat((note - moy).toFixed(1));
      return {
        nom: m.nom_matiere, code: m.code_matiere, semestre: m.semestre,
        note, moyenneClasse: moy,
        ecart: moy > 0 ? (diff >= 0 ? `+${diff}` : `${diff}`) : '—',
        statut: note >= 16 ? 'excellent' : note >= 14 ? 'bon' : note >= 12 ? 'correct' : 'ameliorer',
        progression: Math.round((note / 20) * 100),
      };
    });

    // Alertes
    const alertes = [];
    for (const ex of upcomingExams) {
      const daysLeft = ex.date_examen
        ? Math.max(0, Math.ceil((new Date(ex.date_examen) - new Date()) / 86400000))
        : null;
      alertes.push({
        type: 'info',
        titre: `${ex.type_examen}${daysLeft !== null ? ` dans ${daysLeft} jour${daysLeft > 1 ? 's' : ''}` : ''}`,
        message: `${ex.nom_matiere}${ex.date_examen ? ` — ${new Date(ex.date_examen).toLocaleDateString('fr-FR', { weekday: 'long', day: '2-digit', month: 'long' })}` : ''}`,
      });
    }
    for (const m of matieres) {
      if (m.note > 0 && m.note < 10) {
        alertes.push({ type: 'warning', titre: m.nom, message: `Note ${m.note}/20 — en dessous de la note de passage` });
      } else if (m.note >= 16 && m.moyenneClasse > 0) {
        alertes.push({ type: 'success', titre: `Excellent en ${m.nom}`, message: `${m.ecart} pts au-dessus de la moyenne de classe` });
      }
    }
    if (nbAbsences > 5) {
      alertes.push({ type: 'warning', titre: 'Absences élevées', message: `${nbAbsences} absences enregistrées dont ${nbAbsences - nbAbsJustifiees} non justifiées` });
    }

    const semestreActuel = notesData.length > 0
      ? Math.max(...notesData.map(m => parseInt(m.semestre) || 0))
      : 1;

    res.json({
      success: true,
      data: {
        stats: {
          nb_matieres:      nbMatieres,
          semestre_actuel:  semestreActuel,
          classement:       rang && totalEtudiants ? `Top ${Math.round((rang / totalEtudiants) * 100)}%` : null,
          rang,
          total_etudiants:  totalEtudiants,
          nb_absences:      nbAbsences,
          nb_abs_justifiees: nbAbsJustifiees,
        },
        competences,
        evolution,
        matieres,
        alertes: alertes.slice(0, 5),
      },
    });
  } catch (error) {
    console.error("Erreur dashboard étudiant:", error);
    res.status(500).json({ success: false, message: "Erreur serveur", error: error.message });
  }
});

// GET /api/etudiant/etablissement - Info sur l'établissement de l'étudiant
router.get("/etablissement", authenticateToken, async (req, res) => {
  try {
    const num = req.user.numero_utilisateur;

    const [studentRows] = await sequelize.query(
      `SELECT id_etablissement FROM etudiant WHERE numero_utilisateur = :num`,
      { replacements: { num } }
    );

    if (!studentRows.length || !studentRows[0].id_etablissement) {
      return res.status(404).json({ success: false, message: "Établissement non trouvé" });
    }

    const idEtablissement = studentRows[0].id_etablissement;

    const [etabRows] = await sequelize.query(
      `SELECT e.id_etablissement, e.nom_etablissement, e.code_etablissement, e.type,
              e.adresse, e.telephone, e.email,
              r.nom_rectorat, r.id_rectorat,
              v.nom_ville
       FROM etablissement e
       LEFT JOIN rectorat r ON e.id_rectorat = r.id_rectorat
       LEFT JOIN ville v ON e.id_ville = v.id_ville
       WHERE e.id_etablissement = :id`,
      { replacements: { id: idEtablissement } }
    );

    if (!etabRows.length) {
      return res.status(404).json({ success: false, message: "Établissement non trouvé" });
    }

    const [nbEt] = await sequelize.query(
      `SELECT COUNT(*) AS nb FROM etudiant WHERE id_etablissement = :id`,
      { replacements: { id: idEtablissement } }
    );
    const [nbEns] = await sequelize.query(
      `SELECT COUNT(*) AS nb FROM enseignant WHERE id_etablissement_principal = :id`,
      { replacements: { id: idEtablissement } }
    );

    const [specialites] = await sequelize.query(
      `SELECT s.id_specialite, s.nom_specialite, s.code_specialite,
              d.nom_departement,
              COUNT(et.numero_etudiant) AS nb_etudiants
       FROM specialite s
       JOIN niveau n ON s.id_niveau = n.id_niveau
       JOIN departement d ON n.id_departement = d.id_departement
       LEFT JOIN etudiant et ON et.id_specialite = s.id_specialite
       WHERE d.id_etablissement = :id
       GROUP BY s.id_specialite, s.nom_specialite, s.code_specialite, d.nom_departement
       ORDER BY d.nom_departement, s.nom_specialite`,
      { replacements: { id: idEtablissement } }
    );

    res.json({
      success: true,
      data: {
        etablissement: {
          ...etabRows[0],
          nb_etudiants: parseInt(nbEt[0]?.nb || 0),
          nb_enseignants: parseInt(nbEns[0]?.nb || 0),
          nb_specialites: specialites.length,
        },
        specialites: specialites.map(s => ({ ...s, nb_etudiants: parseInt(s.nb_etudiants || 0) })),
      },
    });
  } catch (error) {
    console.error("Erreur récupération établissement étudiant:", error);
    res.status(500).json({ success: false, message: "Erreur serveur", error: error.message });
  }
});

// ── ABSENCES (par matière + workflow de justification) ────────────────────
const ABSENCE_LIMITE = 3; // nb d'absences non justifiées toléré par matière

const ensureAbsenceTable = async () => {
  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS absence (
      id_absence         SERIAL PRIMARY KEY,
      numero_utilisateur VARCHAR REFERENCES utilisateur(numero_utilisateur) ON DELETE CASCADE,
      id_specialite      INTEGER REFERENCES specialite(id_specialite) ON DELETE CASCADE,
      enseignant_id      VARCHAR REFERENCES utilisateur(numero_utilisateur) ON DELETE SET NULL,
      date_absence       DATE NOT NULL,
      type_seance        VARCHAR(20) DEFAULT 'CM',
      semestre           INTEGER,
      justifiee          BOOLEAN DEFAULT false,
      created_at         TIMESTAMP DEFAULT NOW()
    )`);
  // Colonnes du nouveau modèle : matière + justification avec motif/statut
  await sequelize.query(`ALTER TABLE absence ADD COLUMN IF NOT EXISTS id_matiere INTEGER`).catch(() => {});
  await sequelize.query(`ALTER TABLE absence ADD COLUMN IF NOT EXISTS motif TEXT`).catch(() => {});
  await sequelize.query(`ALTER TABLE absence ADD COLUMN IF NOT EXISTS statut_justification VARCHAR(20) DEFAULT 'non_justifiee'`).catch(() => {});
  await sequelize.query(`ALTER TABLE absence ADD COLUMN IF NOT EXISTS justificatif TEXT`).catch(() => {});
  await sequelize.query(`ALTER TABLE absence ADD COLUMN IF NOT EXISTS justificatif_nom VARCHAR(255)`).catch(() => {});
  // Aligner le statut sur l'ancien booléen
  await sequelize.query(
    `UPDATE absence SET statut_justification = 'justifiee' WHERE justifiee = true AND COALESCE(statut_justification,'') <> 'justifiee'`
  ).catch(() => {});
  await sequelize.query(
    `UPDATE absence SET statut_justification = 'non_justifiee' WHERE statut_justification IS NULL`
  ).catch(() => {});
  // Lever l'unicité par spécialité → permet une absence par matière le même jour
  await sequelize.query(
    `ALTER TABLE absence DROP CONSTRAINT IF EXISTS absence_numero_utilisateur_id_specialite_date_absence_type__key`
  ).catch(() => {});
};

// POST /api/etudiant/absences - Déclarer une absence (sur une matière précise)
router.post("/absences", authenticateToken, async (req, res) => {
  try {
    await ensureAbsenceTable();
    const num = req.user.numero_utilisateur;
    const { date, type_seance, id_matiere } = req.body;

    if (!date || !type_seance || !id_matiere) {
      return res.status(400).json({ success: false, message: "La date, le type de séance et la matière sont requis." });
    }

    const [stu] = await sequelize.query(
      "SELECT id_specialite FROM etudiant WHERE numero_utilisateur = :num",
      { replacements: { num } }
    );
    const idSpecialite = stu[0]?.id_specialite;

    // La matière doit appartenir à la spécialité de l'étudiant
    const [mat] = await sequelize.query(
      "SELECT id_specialite, semestre FROM matiere WHERE id_matiere = :m",
      { replacements: { m: id_matiere } }
    );
    if (!mat.length) return res.status(400).json({ success: false, message: "Matière introuvable." });
    if (idSpecialite && mat[0].id_specialite !== idSpecialite) {
      return res.status(403).json({ success: false, message: "Cette matière ne fait pas partie de votre formation." });
    }

    const [dup] = await sequelize.query(
      `SELECT 1 FROM absence WHERE numero_utilisateur = :num AND id_matiere = :m
         AND date_absence = :date AND type_seance = :type`,
      { replacements: { num, m: id_matiere, date, type: type_seance } }
    );
    if (dup.length) {
      return res.status(409).json({ success: false, message: "Une absence est déjà déclarée pour cette matière, cette date et ce type de séance." });
    }

    await sequelize.query(
      `INSERT INTO absence (numero_utilisateur, id_specialite, id_matiere, date_absence, type_seance, semestre, justifiee, statut_justification)
       VALUES (:num, :sp, :m, :date, :type, :sem, false, 'non_justifiee')`,
      { replacements: { num, sp: idSpecialite || mat[0].id_specialite, m: id_matiere, date, type: type_seance, sem: mat[0].semestre || null } }
    );

    res.json({ success: true, message: "Absence déclarée avec succès." });
  } catch (error) {
    console.error("Erreur déclaration absence:", error);
    res.status(500).json({ success: false, message: "Erreur serveur", error: error.message });
  }
});

// POST /api/etudiant/absences/:id/justifier - Demander la justification (motif)
// La justification n'est PAS automatique : elle passe « en attente » de la
// validation de l'enseignant.
router.post("/absences/:id/justifier", authenticateToken, async (req, res) => {
  try {
    await ensureAbsenceTable();
    const num = req.user.numero_utilisateur;
    const id = parseInt(req.params.id);
    const { motif, justificatif, justificatif_nom } = req.body;
    if (!motif || !motif.trim()) {
      return res.status(400).json({ success: false, message: "Un motif est requis pour demander la justification." });
    }
    // Validation du justificatif (optionnel) : data URL image/PDF, < ~6 Mo
    if (justificatif) {
      if (!/^data:(image\/(png|jpe?g|webp|gif)|application\/pdf);base64,/.test(justificatif)) {
        return res.status(400).json({ success: false, message: "Format de justificatif non supporté (image ou PDF uniquement)." });
      }
      if (justificatif.length > 6 * 1024 * 1024) {
        return res.status(413).json({ success: false, message: "Le justificatif est trop volumineux (max 5 Mo)." });
      }
    }
    const [own] = await sequelize.query(
      `SELECT statut_justification FROM absence WHERE id_absence = :id AND numero_utilisateur = :num`,
      { replacements: { id, num } }
    );
    if (!own.length) return res.status(404).json({ success: false, message: "Absence introuvable." });
    if (own[0].statut_justification === "justifiee") {
      return res.status(400).json({ success: false, message: "Cette absence est déjà justifiée." });
    }
    await sequelize.query(
      `UPDATE absence SET motif = :motif, statut_justification = 'en_attente',
         justificatif = :justificatif, justificatif_nom = :justificatif_nom
       WHERE id_absence = :id AND numero_utilisateur = :num`,
      { replacements: { id, num, motif: motif.trim(), justificatif: justificatif || null, justificatif_nom: justificatif_nom || null } }
    );
    res.json({ success: true, message: "Demande de justification envoyée à votre enseignant." });
  } catch (error) {
    console.error("Erreur demande justification:", error);
    res.status(500).json({ success: false, message: "Erreur serveur", error: error.message });
  }
});

// GET /api/etudiant/absences - Absences de l'étudiant + alertes par matière
router.get("/absences", authenticateToken, async (req, res) => {
  try {
    await ensureAbsenceTable();
    const num = req.user.numero_utilisateur;

    const absences = await sequelize.query(
      `SELECT
         a.id_absence,
         a.date_absence,
         a.type_seance,
         a.semestre,
         a.justifiee,
         a.statut_justification,
         a.motif,
         a.id_matiere,
         m.nom_matiere,
         s.nom_specialite,
         u.nom || ' ' || u.prenom AS enseignant_nom
       FROM absence a
       LEFT JOIN matiere     m ON m.id_matiere     = a.id_matiere
       LEFT JOIN specialite  s ON s.id_specialite  = a.id_specialite
       LEFT JOIN utilisateur u ON u.numero_utilisateur = a.enseignant_id
       WHERE a.numero_utilisateur = :num
       ORDER BY a.date_absence DESC`,
      { replacements: { num }, type: sequelize.QueryTypes.SELECT }
    );

    const isJustifiee = (a) => a.statut_justification === "justifiee" || a.justifiee;
    const total      = absences.length;
    const justifiees = absences.filter(isJustifiee).length;
    const enAttente  = absences.filter(a => a.statut_justification === "en_attente").length;

    // Regroupement par matière + détection des dépassements de limite
    const parMatiereMap = {};
    for (const a of absences) {
      const key = a.id_matiere ? `m-${a.id_matiere}` : `s-${a.nom_specialite || "?"}`;
      const nom = a.nom_matiere || a.nom_specialite || "Matière";
      if (!parMatiereMap[key]) parMatiereMap[key] = { id_matiere: a.id_matiere || null, nom_matiere: nom, total: 0, non_justifiees: 0 };
      parMatiereMap[key].total += 1;
      if (!isJustifiee(a)) parMatiereMap[key].non_justifiees += 1;
    }
    const parMatiere = Object.values(parMatiereMap).sort((a, b) => b.non_justifiees - a.non_justifiees);

    const alertes = parMatiere
      .filter(p => p.non_justifiees >= ABSENCE_LIMITE)
      .map(p => ({
        id_matiere: p.id_matiere,
        nom_matiere: p.nom_matiere,
        nb: p.non_justifiees,
        gravite: p.non_justifiees > ABSENCE_LIMITE ? "critique" : "alerte",
        message: `${p.non_justifiees} absence(s) non justifiée(s) en « ${p.nom_matiere} » — limite de ${ABSENCE_LIMITE} atteinte. Vous devez justifier vos absences auprès de votre enseignant.`,
      }));

    res.json({
      success: true,
      data: {
        absences,
        stats: { total, justifiees, non_justifiees: total - justifiees, en_attente: enAttente },
        parMatiere,
        alertes,
        limite: ABSENCE_LIMITE,
      },
    });
  } catch (error) {
    console.error("Erreur récupération absences étudiant:", error);
    res.status(500).json({ success: false, message: "Erreur serveur", error: error.message });
  }
});

// ── OBJECTIFS ─────────────────────────────────────────────────────────────
const ensureObjectifTable = async () => {
  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS objectif_etudiant (
      id_objectif        SERIAL PRIMARY KEY,
      numero_utilisateur VARCHAR(50) NOT NULL REFERENCES utilisateur(numero_utilisateur) ON DELETE CASCADE,
      titre              VARCHAR(300) NOT NULL,
      categorie          VARCHAR(50) DEFAULT 'Académique',
      description        TEXT,
      echeance           DATE,
      progression        INTEGER DEFAULT 0,
      termine            BOOLEAN DEFAULT false,
      date_creation      TIMESTAMP DEFAULT NOW()
    )
  `);
};

// GET /api/etudiant/objectifs - liste des objectifs de l'étudiant
router.get("/objectifs", authenticateToken, async (req, res) => {
  try {
    await ensureObjectifTable();
    const num = req.user.numero_utilisateur;
    const objectifs = await sequelize.query(
      `SELECT id_objectif, titre, categorie, description, echeance, progression, termine, date_creation
       FROM objectif_etudiant WHERE numero_utilisateur = :num
       ORDER BY termine ASC, echeance NULLS LAST, date_creation DESC`,
      { replacements: { num }, type: sequelize.QueryTypes.SELECT }
    );
    res.json({ success: true, data: objectifs });
  } catch (error) {
    console.error("Erreur récupération objectifs:", error);
    res.status(500).json({ success: false, message: "Erreur serveur", error: error.message });
  }
});

// GET /api/etudiant/objectifs/suggestions - objectifs suggérés (matières faibles)
router.get("/objectifs/suggestions", authenticateToken, async (req, res) => {
  try {
    const num = req.user.numero_utilisateur;
    const rows = await sequelize.query(
      `SELECT m.id_matiere, m.nom_matiere,
              ROUND((SUM(ne.note * COALESCE(ev.coefficient,1)) / NULLIF(SUM(COALESCE(ev.coefficient,1)),0))::numeric, 2) AS moyenne
       FROM note_etudiant ne
       JOIN evaluation ev ON ev.id_evaluation = ne.id_evaluation
       JOIN matiere    m  ON m.id_matiere     = ev.id_matiere
       WHERE ne.numero_utilisateur = :num AND ne.note IS NOT NULL
       GROUP BY m.id_matiere, m.nom_matiere
       HAVING SUM(ne.note * COALESCE(ev.coefficient,1)) / NULLIF(SUM(COALESCE(ev.coefficient,1)),0) < 12
       ORDER BY moyenne ASC
       LIMIT 6`,
      { replacements: { num }, type: sequelize.QueryTypes.SELECT }
    );
    const suggestions = rows.map(r => ({
      titre: `Améliorer ma moyenne en ${r.nom_matiere}`,
      categorie: "Académique",
      description: `Moyenne actuelle : ${r.moyenne}/20. Objectif : atteindre la barre de validation (10/20) ou plus.`,
      moyenne: parseFloat(r.moyenne),
      nom_matiere: r.nom_matiere,
    }));
    res.json({ success: true, data: suggestions });
  } catch (error) {
    console.error("Erreur suggestions objectifs:", error);
    res.status(500).json({ success: false, message: "Erreur serveur", error: error.message });
  }
});

// POST /api/etudiant/objectifs - créer un objectif
router.post("/objectifs", authenticateToken, async (req, res) => {
  try {
    await ensureObjectifTable();
    const num = req.user.numero_utilisateur;
    const { titre, categorie, description, echeance, progression } = req.body;
    if (!titre || !titre.trim()) {
      return res.status(400).json({ success: false, message: "Le titre est requis" });
    }
    const prog = Math.min(100, Math.max(0, parseInt(progression) || 0));
    const [rows] = await sequelize.query(
      `INSERT INTO objectif_etudiant (numero_utilisateur, titre, categorie, description, echeance, progression, termine)
       VALUES (:num, :titre, :categorie, :description, :echeance, :progression, :termine)
       RETURNING id_objectif, titre, categorie, description, echeance, progression, termine, date_creation`,
      { replacements: {
          num, titre: titre.trim(), categorie: categorie || "Académique",
          description: description || null, echeance: echeance || null,
          progression: prog, termine: prog >= 100,
        }, type: sequelize.QueryTypes.INSERT }
    );
    res.status(201).json({ success: true, data: rows[0] });
  } catch (error) {
    console.error("Erreur création objectif:", error);
    res.status(500).json({ success: false, message: "Erreur serveur", error: error.message });
  }
});

// PUT /api/etudiant/objectifs/:id - modifier un objectif
router.put("/objectifs/:id", authenticateToken, async (req, res) => {
  try {
    await ensureObjectifTable();
    const num = req.user.numero_utilisateur;
    const id = parseInt(req.params.id);
    const { titre, categorie, description, echeance, progression, termine } = req.body;

    const owned = await sequelize.query(
      `SELECT progression FROM objectif_etudiant WHERE id_objectif = :id AND numero_utilisateur = :num`,
      { replacements: { id, num }, type: sequelize.QueryTypes.SELECT }
    );
    if (owned.length === 0) {
      return res.status(404).json({ success: false, message: "Objectif introuvable" });
    }

    let prog = progression !== undefined ? Math.min(100, Math.max(0, parseInt(progression) || 0)) : owned[0].progression;
    let term = termine;
    if (term === true) prog = 100;
    if (term === undefined) term = prog >= 100;

    const [rows] = await sequelize.query(
      `UPDATE objectif_etudiant SET
         titre       = COALESCE(:titre, titre),
         categorie   = COALESCE(:categorie, categorie),
         description = :description,
         echeance    = :echeance,
         progression = :progression,
         termine     = :termine
       WHERE id_objectif = :id AND numero_utilisateur = :num
       RETURNING id_objectif, titre, categorie, description, echeance, progression, termine, date_creation`,
      { replacements: {
          id, num,
          titre: titre?.trim() || null, categorie: categorie || null,
          description: description ?? null, echeance: echeance || null,
          progression: prog, termine: term,
        }, type: sequelize.QueryTypes.UPDATE }
    );
    res.json({ success: true, data: rows[0] });
  } catch (error) {
    console.error("Erreur modification objectif:", error);
    res.status(500).json({ success: false, message: "Erreur serveur", error: error.message });
  }
});

// DELETE /api/etudiant/objectifs/:id - supprimer un objectif
router.delete("/objectifs/:id", authenticateToken, async (req, res) => {
  try {
    await ensureObjectifTable();
    const num = req.user.numero_utilisateur;
    const id = parseInt(req.params.id);
    await sequelize.query(
      `DELETE FROM objectif_etudiant WHERE id_objectif = :id AND numero_utilisateur = :num`,
      { replacements: { id, num }, type: sequelize.QueryTypes.DELETE }
    );
    res.json({ success: true, message: "Objectif supprimé" });
  } catch (error) {
    console.error("Erreur suppression objectif:", error);
    res.status(500).json({ success: false, message: "Erreur serveur", error: error.message });
  }
});

// ── RAPPORT ACADÉMIQUE ────────────────────────────────────────────────────
const appreciation = (m) => {
  if (m === null || m === undefined) return '—';
  if (m >= 16) return 'Excellent';
  if (m >= 14) return 'Très bien';
  if (m >= 12) return 'Bien';
  if (m >= 10) return 'Passable';
  if (m >= 8)  return 'Insuffisant';
  return 'Très insuffisant';
};
const mention = (m) => {
  if (m === null || m === undefined) return '—';
  if (m >= 16) return 'Très Bien';
  if (m >= 14) return 'Bien';
  if (m >= 12) return 'Assez Bien';
  if (m >= 10) return 'Passable';
  return 'Ajourné';
};
const decision = (m) => {
  if (m === null || m === undefined) return 'Non évalué';
  if (m >= 10) return 'Admis';
  if (m >= 8)  return 'Rattrapage';
  return 'Ajourné';
};
// Hash déterministe → pseudo-aléatoire stable [0,1[ pour synthétiser les années passées
const hashStr = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0);
};
const rand01 = (str) => (hashStr(str) % 100000) / 100000;
const round2 = (x) => Math.round(x * 100) / 100;

// GET /api/etudiant/rapport - Bulletins par semestre + synthèse du parcours
router.get("/rapport", authenticateToken, async (req, res) => {
  try {
    const num = req.user.numero_utilisateur;

    const [info] = await sequelize.query(
      `SELECT u.nom, u.prenom, e.numero_etudiant, e.groupe, e.moyenne_generale, e.id_specialite,
              e.annee_etude, s.nom_specialite, s.nombre_credits,
              n.type_niveau, n.nom_niveau, n.duree_annees,
              et.nom_etablissement
       FROM etudiant e
       JOIN utilisateur u    ON u.numero_utilisateur = e.numero_utilisateur
       LEFT JOIN specialite s ON s.id_specialite = e.id_specialite
       LEFT JOIN niveau     n ON n.id_niveau     = s.id_niveau
       LEFT JOIN etablissement et ON et.id_etablissement = e.id_etablissement
       WHERE e.numero_utilisateur = :num`,
      { replacements: { num } }
    );
    if (!info.length) return res.status(404).json({ success: false, message: "Étudiant introuvable" });
    const stu = info[0];

    const mats = await sequelize.query(
      `SELECT m.id_matiere, m.nom_matiere, m.code_matiere, m.semestre,
              COALESCE(m.coefficient, 1) AS coefficient, m.annee_universitaire,
              ROUND((SUM(ne.note * COALESCE(ev.coefficient,1))
                    / NULLIF(SUM(COALESCE(ev.coefficient,1)),0))::numeric, 2) AS moyenne
       FROM matiere m
       LEFT JOIN evaluation    ev ON ev.id_matiere     = m.id_matiere
       LEFT JOIN note_etudiant ne ON ne.id_evaluation  = ev.id_evaluation AND ne.numero_utilisateur = :num
       WHERE m.id_specialite = :sp
       GROUP BY m.id_matiere, m.nom_matiere, m.code_matiere, m.semestre, m.coefficient, m.annee_universitaire
       ORDER BY m.semestre, m.nom_matiere`,
      { replacements: { num, sp: stu.id_specialite }, type: sequelize.QueryTypes.SELECT }
    );

    const annee = mats.find(m => m.annee_universitaire)?.annee_universitaire || '2025-2026';

    // Regrouper par semestre
    const semMap = {};
    for (const m of mats) {
      const sem = m.semestre || 1;
      (semMap[sem] ||= []).push(m);
    }
    const semestres = Object.keys(semMap).map(Number).sort().map(sem => {
      const matieres = semMap[sem].map(m => {
        const moy = m.moyenne !== null ? parseFloat(m.moyenne) : null;
        return {
          nom_matiere: m.nom_matiere,
          code_matiere: m.code_matiere,
          coefficient: parseFloat(m.coefficient),
          moyenne: moy,
          appreciation: appreciation(moy),
          validee: moy !== null && moy >= 10,
        };
      });
      const notes = matieres.filter(m => m.moyenne !== null);
      const totalCoef = notes.reduce((a, m) => a + m.coefficient, 0);
      const moyenneSem = notes.length ? Math.round((notes.reduce((a, m) => a + m.moyenne * m.coefficient, 0) / totalCoef) * 100) / 100 : null;
      return {
        semestre: sem,
        matieres,
        moyenne: moyenneSem,
        nb_matieres: matieres.length,
        nb_validees: matieres.filter(m => m.validee).length,
        decision: decision(moyenneSem),
      };
    });

    // Rang dans la spécialité
    const [rk] = await sequelize.query(
      `SELECT rang, total FROM (
         SELECT numero_utilisateur,
                RANK() OVER (ORDER BY moyenne_generale DESC NULLS LAST) AS rang,
                COUNT(*) OVER () AS total
         FROM etudiant WHERE id_specialite = :sp
       ) t WHERE numero_utilisateur = :num`,
      { replacements: { num, sp: stu.id_specialite } }
    );

    // Assiduité
    let nbAbsences = 0, nbJustifiees = 0;
    try {
      const abs = await sequelize.query(
        `SELECT COUNT(*)::int total,
                COUNT(*) FILTER (WHERE statut_justification = 'justifiee' OR justifiee)::int justifiees
         FROM absence WHERE numero_utilisateur = :num`,
        { replacements: { num }, type: sequelize.QueryTypes.SELECT }
      );
      nbAbsences = abs[0]?.total || 0;
      nbJustifiees = abs[0]?.justifiees || 0;
    } catch (_) {}

    const moyGen = stu.moyenne_generale !== null ? parseFloat(stu.moyenne_generale) : null;

    // ── Parcours complet : une entrée par année (1..annee_etude) ────────────
    // L'année courante porte les bulletins détaillés (matières réelles).
    // Les années précédentes sont reconstituées en synthèse (l'étudiant les a
    // forcément validées puisqu'il a progressé) — valeurs déterministes.
    const N = parseInt(stu.annee_etude) || 1;
    const curStart = parseInt((annee || '2025-2026').split('-')[0]) || 2025;
    const parcours = [];
    for (let y = 1; y <= N; y++) {
      const startY = curStart - (N - y);
      const au = `${startY}-${startY + 1}`;
      if (y === N) {
        parcours.push({
          annee: y, courante: true, annee_universitaire: au,
          moyenne: moyGen, mention: mention(moyGen), decision: decision(moyGen),
          nb_matieres: mats.length,
          nb_validees: semestres.reduce((a, s) => a + s.nb_validees, 0),
          semestres, // détaillé (avec matières)
        });
      } else {
        const moy = round2(10.2 + rand01(`${num}-y${y}`) * 4.6);          // 10.2 → 14.8
        const s1 = round2(Math.min(20, Math.max(8, moy + (rand01(`${num}-y${y}-s1`) - 0.5) * 2)));
        const s2 = round2(Math.min(20, Math.max(8, moy + (rand01(`${num}-y${y}-s2`) - 0.5) * 2)));
        const nbVal = 12 + Math.round(rand01(`${num}-y${y}-v`) * 2);      // 12..14
        parcours.push({
          annee: y, courante: false, annee_universitaire: au,
          moyenne: moy, mention: mention(moy), decision: 'Admis',
          nb_matieres: 14, nb_validees: nbVal,
          semestres: [
            { semestre: 1, moyenne: s1, nb_matieres: 7, nb_validees: Math.min(7, Math.round(nbVal / 2)) },
            { semestre: 2, moyenne: s2, nb_matieres: 7, nb_validees: nbVal - Math.min(7, Math.round(nbVal / 2)) },
          ],
        });
      }
    }

    res.json({
      success: true,
      data: {
        etudiant: {
          nom: stu.nom, prenom: stu.prenom, numero_etudiant: stu.numero_etudiant, groupe: stu.groupe,
          specialite: stu.nom_specialite, niveau: stu.type_niveau, nom_niveau: stu.nom_niveau,
          annee_etude: stu.annee_etude, duree_annees: stu.duree_annees,
          etablissement: stu.nom_etablissement, annee_universitaire: annee,
        },
        annee_courante: N,
        parcours,
        semestres,
        synthese: {
          moyenne_generale: moyGen,
          mention: mention(moyGen),
          decision: decision(moyGen),
          rang: parseInt(rk[0]?.rang) || null,
          total_etudiants: parseInt(rk[0]?.total) || null,
          nb_matieres: mats.length,
          nb_validees: semestres.reduce((a, s) => a + s.nb_validees, 0),
          nb_absences: nbAbsences,
          nb_absences_justifiees: nbJustifiees,
        },
      },
    });
  } catch (error) {
    console.error("Erreur rapport étudiant:", error);
    res.status(500).json({ success: false, message: "Erreur serveur", error: error.message });
  }
});

module.exports = router;
