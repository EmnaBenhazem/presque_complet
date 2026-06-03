-- ============================================================
-- CORRECTION GLOBALE : accord specialites / matieres
-- ============================================================

-- ── 453 : Lettres Arabes pour l'Enseignement ────────────────
-- Probleme : matières de grammaire française et expression française
-- Correction : renommer en matières arabes coherentes

UPDATE matiere SET
  nom_matiere  = 'Grammaire et Syntaxe Arabe',
  code_matiere = 'GSA-S1'
WHERE id_matiere = 1;  -- etait "Grammaire et Stylistique Française S1"

UPDATE matiere SET
  nom_matiere  = 'Grammaire et Syntaxe Arabe',
  code_matiere = 'GSA-S2'
WHERE id_matiere = 2;  -- etait "Grammaire et Stylistique Française S2"

UPDATE matiere SET
  nom_matiere  = 'Litterature Arabe Classique',
  code_matiere = 'LAC-S1'
WHERE id_matiere = 5;  -- etait "Expression Ecrite Professionnelle S1"

UPDATE matiere SET
  nom_matiere  = 'Litterature Arabe Classique',
  code_matiere = 'LAC-S2'
WHERE id_matiere = 6;  -- etait "Expression Ecrite Professionnelle S2"

UPDATE matiere SET
  nom_matiere  = 'Histoire et Civilisation Arabe',
  code_matiere = 'HCA-S1'
WHERE id_matiere = 3;  -- etait "Traduction Français-Arabe S1"

UPDATE matiere SET
  nom_matiere  = 'Histoire et Civilisation Arabe',
  code_matiere = 'HCA-S2'
WHERE id_matiere = 4;  -- etait "Traduction Français-Arabe S2"


-- ── 455 : Langue et Communication Professionnelle (MASTER) ──
-- Probleme : matières de traduction spécialisée (relève plutot de Lettres)
-- Correction : matières de communication professionnelle

UPDATE matiere SET
  nom_matiere  = 'Communication d Entreprise',
  code_matiere = 'CDE-S1'
WHERE id_matiere = 7;  -- etait "Traduction Specialisee S1"

UPDATE matiere SET
  nom_matiere  = 'Communication d Entreprise',
  code_matiere = 'CDE-S2'
WHERE id_matiere = 8;  -- etait "Traduction Specialisee S2"

UPDATE matiere SET
  nom_matiere  = 'Redaction et Expression Professionnelle',
  code_matiere = 'REP-S1'
WHERE id_matiere = 9;  -- etait "Terminologie et Lexicographie S1"

UPDATE matiere SET
  nom_matiere  = 'Redaction et Expression Professionnelle',
  code_matiere = 'REP-S2'
WHERE id_matiere = 10; -- etait "Terminologie et Lexicographie S2"

UPDATE matiere SET
  nom_matiere  = 'Communication Digitale et Medias',
  code_matiere = 'CDM-S1'
WHERE id_matiere = 11; -- etait "Pratique de la Traduction S1"

UPDATE matiere SET
  nom_matiere  = 'Communication Digitale et Medias',
  code_matiere = 'CDM-S2'
WHERE id_matiere = 12; -- etait "Pratique de la Traduction S2"


-- ── 457 : Histoire Moderne et Contemporaine ─────────────────
-- OK : Histoire XXe Siecle, Geopolitique, Methodologie Historique
-- Aucun changement necessaire


-- ── 462 : Philosophie Generale et Ethique ───────────────────
-- OK : Histoire Philosophie, Ethique Morale, Logique Epistemologie
-- Aucun changement necessaire


-- ── VERIFICATION FINALE ─────────────────────────────────────
SELECT
  s.id_specialite,
  s.nom_specialite,
  n.type_niveau,
  m.id_matiere,
  m.nom_matiere,
  m.code_matiere,
  m.semestre
FROM specialite s
JOIN niveau n ON s.id_niveau = n.id_niveau
JOIN matiere m ON m.id_specialite = s.id_specialite
ORDER BY s.nom_specialite, m.semestre, m.nom_matiere;
