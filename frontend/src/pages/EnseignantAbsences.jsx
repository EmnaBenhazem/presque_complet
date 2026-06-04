import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Grid, Card, CardContent, Typography, Chip,
  Button, TextField, MenuItem, CircularProgress,
  Avatar, Tabs, Tab, Collapse, IconButton, Alert,
  Tooltip, LinearProgress,
} from '@mui/material';
import {
  EventNote, CheckCircle, ExpandMore, ExpandLess,
  DeleteOutline, Groups, ArrowBack, HowToReg, PersonOff,
  FactCheck, AttachFile, Visibility, Check, Block,
} from '@mui/icons-material';
import { Badge } from '@mui/material';
import api from '../services/api';

const C = {
  primary:   '#1A3A6B',
  secondary: '#4D9FFF',
  warning:   '#FF6B35',
  success:   '#06D6A0',
  danger:    '#EF4444',
  purple:    '#7B2CBF',
};

export default function EnseignantAbsences() {
  const navigate = useNavigate();

  const [tab, setTab] = useState(0);
  const [matieres, setMatieres]             = useState([]);
  const [matieresForm, setMatieresForm]     = useState([]);
  const [groupesParSpec, setGroupesParSpec] = useState([]);

  // Tab 0 — marquage par classe
  const [absForm, setAbsForm] = useState({
    id_specialite: '',
    id_matiere:    '',
    groupe:        '',
    date:          new Date().toISOString().slice(0, 10),
    type_seance:   'CM',
    semestre:      '',
  });
  const [classeStudents, setClasseStudents] = useState([]);
  const [absentSet,      setAbsentSet]      = useState(new Set());
  const [justifiedSet,   setJustifiedSet]   = useState(new Set());
  const [classeLoading,  setClasseLoading]  = useState(false);
  const [classeSaving,   setClasseSaving]   = useState(false);
  const [classeLoaded,   setClasseLoaded]   = useState(false);
  const [classeAlert,    setClasseAlert]    = useState(null);

  // Tab 1 — mes classes (historique)
  const [historiqueSpecialite, setHistoriqueSpecialite] = useState('');
  const [historiqueGroupe,     setHistoriqueGroupe]     = useState('');
  const [historiqueSearch,     setHistoriqueSearch]     = useState('');
  const [historique,           setHistorique]           = useState([]);
  const [historiqueLoading,    setHistoriqueLoading]    = useState(false);
  const [expandedStudent,      setExpandedStudent]      = useState(null);

  // Tab 2 — demandes de justification en attente
  const [justifications, setJustifications] = useState([]);
  const [justifLoading, setJustifLoading]   = useState(false);
  const [processingId, setProcessingId]     = useState(null);

  const loadJustifications = useCallback(async () => {
    setJustifLoading(true);
    try {
      const r = await api.get('/enseignant/dashboard/absences/justifications');
      setJustifications(r.data.data || []);
    } catch (e) { console.error(e); }
    finally { setJustifLoading(false); }
  }, []);

  const handleValiderJustif = async (idAbsence, accept) => {
    setProcessingId(idAbsence);
    try {
      await api.patch(`/enseignant/dashboard/absences/${idAbsence}/justifier`, { justifiee: accept });
      setJustifications(prev => prev.filter(j => j.id_absence !== idAbsence));
    } catch (e) { console.error(e); }
    finally { setProcessingId(null); }
  };

  const viewJustificatif = (dataUrl) => {
    try {
      const [meta, b64] = dataUrl.split(',');
      const mime = (meta.match(/:(.*?);/) || [])[1] || 'application/octet-stream';
      const bin = atob(b64);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      const url = URL.createObjectURL(new Blob([arr], { type: mime }));
      window.open(url, '_blank');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) { console.error(e); }
  };

  const loadHistorique = useCallback(async (idSpecialite) => {
    if (!idSpecialite) return;
    setHistoriqueLoading(true);
    setHistorique([]);
    try {
      const r = await api.get('/enseignant/dashboard/absences/historique', { params: { id_specialite: idSpecialite } });
      setHistorique(r.data.data || []);
    } catch (e) { console.error(e); }
    finally { setHistoriqueLoading(false); }
  }, []);

  useEffect(() => {
    api.get('/enseignant/dashboard/filters')
      .then(r => {
        const data = r.data.data || {};
        const m = data.matieres || [];
        setMatieres(m);
        setMatieresForm(data.matieresForm || []);
        setGroupesParSpec(data.groupesParSpec || []);
        if (m.length > 0) {
          setHistoriqueSpecialite(m[0].id_specialite);
          loadHistorique(m[0].id_specialite);
        }
      })
      .catch(console.error);
    loadJustifications();
  }, [loadHistorique, loadJustifications]);

  // Matières filtrées par spécialité
  const matieresFiltrees = absForm.id_specialite
    ? matieresForm.filter(m => String(m.id_specialite) === String(absForm.id_specialite))
    : matieresForm;

  // Groupes disponibles pour la spécialité sélectionnée
  const groupesDispo = absForm.id_specialite
    ? groupesParSpec.filter(g => String(g.id_specialite) === String(absForm.id_specialite))
    : [];

  const handleAbsFormChange = (field, value) => {
    setAbsForm(prev => {
      const updated = { ...prev, [field]: value };
      if (field === 'id_specialite') {
        updated.id_matiere = '';
        updated.groupe     = '';
        updated.semestre   = '';
      }
      if (field === 'id_matiere' && value) {
        const mat = matieresForm.find(m => String(m.id_matiere) === String(value));
        if (mat?.semestre) updated.semestre = String(mat.semestre);
      }
      return updated;
    });
    setClasseLoaded(false);
    setClasseStudents([]);
    setAbsentSet(new Set());
    setJustifiedSet(new Set());
    setClasseAlert(null);
  };

  const loadClasseStudents = async () => {
    if (!absForm.id_specialite || !absForm.date) return;
    setClasseLoading(true);
    setClasseLoaded(false);
    setClasseAlert(null);
    try {
      const r = await api.get('/enseignant/dashboard/absences', {
        params: {
          id_specialite: absForm.id_specialite,
          date:          absForm.date,
          type_seance:   absForm.type_seance,
          ...(absForm.groupe ? { groupe: absForm.groupe } : {}),
        },
      });
      const students = r.data.data || [];
      setClasseStudents(students);
      setAbsentSet(new Set(students.filter(s => s.absent).map(s => s.id_etudiant)));
      setJustifiedSet(new Set(students.filter(s => s.absent && s.justifiee).map(s => s.id_etudiant)));
      setClasseLoaded(true);
    } catch (e) { console.error(e); }
    finally { setClasseLoading(false); }
  };

  const toggleAbsent = (id) => {
    setAbsentSet(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
        setJustifiedSet(j => { const jn = new Set(j); jn.delete(id); return jn; });
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleJustified = (id) => {
    setJustifiedSet(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleSaveAbsences = async () => {
    setClasseSaving(true);
    setClasseAlert(null);
    try {
      await Promise.all(
        [...absentSet].map(id_etudiant =>
          api.post('/enseignant/dashboard/absences/marquer', {
            id_etudiant,
            id_specialite: parseInt(absForm.id_specialite),
            date:          absForm.date,
            type_seance:   absForm.type_seance,
            semestre:      absForm.semestre ? parseInt(absForm.semestre) : null,
            justifiee:     justifiedSet.has(id_etudiant),
          })
        )
      );
      const nbJust = [...absentSet].filter(id => justifiedSet.has(id)).length;
      setClasseAlert({
        severity: 'success',
        msg: `${absentSet.size} absence(s) enregistrée(s) — ${nbJust} justifiée(s), ${absentSet.size - nbJust} non justifiée(s).`,
      });
    } catch (e) {
      setClasseAlert({ severity: 'error', msg: "Erreur lors de l'enregistrement." });
    } finally { setClasseSaving(false); }
  };

  const handleJustifier = async (idAbsence, current, idEtudiant, absIdx) => {
    try {
      await api.patch(`/enseignant/dashboard/absences/${idAbsence}/justifier`, { justifiee: !current });
      setHistorique(prev => prev.map(s => s.id_etudiant === idEtudiant
        ? { ...s, absences: s.absences.map((a, i) => i === absIdx ? { ...a, justifiee: !current } : a) }
        : s
      ));
    } catch (e) { console.error(e); }
  };

  const handleDelete = async (idAbsence, idEtudiant, absIdx) => {
    try {
      await api.delete(`/enseignant/dashboard/absences/${idAbsence}`);
      setHistorique(prev => prev.map(s => s.id_etudiant === idEtudiant
        ? { ...s, absences: s.absences.filter((_, i) => i !== absIdx), total_absences: s.total_absences - 1 }
        : s
      ));
    } catch (e) { console.error(e); }
  };

  // Groupes disponibles pour le filtre de l'onglet "Mes classes"
  const historiqueGroupesDispo = historiqueSpecialite
    ? groupesParSpec.filter(g => String(g.id_specialite) === String(historiqueSpecialite))
    : [];

  // Historique filtré par groupe + recherche
  const filteredHistorique = historique.filter(s => {
    const matchGroupe  = !historiqueGroupe || s.groupe === historiqueGroupe;
    const matchSearch  = !historiqueSearch ||
      `${s.nom} ${s.prenom}`.toLowerCase().includes(historiqueSearch.toLowerCase()) ||
      (s.numero_etudiant || '').toLowerCase().includes(historiqueSearch.toLowerCase());
    return matchGroupe && matchSearch;
  });

  const totalAbsences   = filteredHistorique.reduce((a, s) => a + s.total_absences, 0);
  const totalJustifiees = filteredHistorique.reduce((a, s) => a + s.absences.filter(ab => ab.justifiee).length, 0);
  const totalNonJust    = totalAbsences - totalJustifiees;

  return (
    <Box sx={{ pb: 4 }}>

      {/* Header */}
      <Box sx={{
        mb: 4, p: 3, borderRadius: 3,
        background: 'linear-gradient(135deg, #EAF4FF 0%, #F8FBFF 100%)',
        border: '1px solid #E5E7EB',
        boxShadow: '0 2px 16px rgba(77,159,255,0.08)',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
      }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ width: 56, height: 56, borderRadius: 2, background: `${C.warning}18`,
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.8rem' }}>
            📋
          </Box>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 800, color: C.primary, mb: 0.3 }}>
              Gestion des absences
            </Typography>
            <Typography variant="body2" sx={{ color: '#6B7280' }}>
              Marquer les absences par classe et consulter l'historique
            </Typography>
          </Box>
        </Box>
        <Tooltip title="Retour au tableau de bord">
          <IconButton onClick={() => navigate('/dashboard/enseignant')}
            sx={{ width: 44, height: 44, borderRadius: '14px', background: '#F0F4FF',
              border: `2px solid ${C.secondary}40`, color: C.secondary,
              '&:hover': { background: `${C.secondary}18`, transform: 'translateY(-2px)' },
              transition: 'all 0.2s',
            }}>
            <ArrowBack sx={{ fontSize: 20 }} />
          </IconButton>
        </Tooltip>
      </Box>

      {/* Tabs */}
      <Card sx={{ borderRadius: 3, border: '1px solid #E5E7EB', overflow: 'visible' }}>
        <Box sx={{ borderBottom: '1px solid #F3F4F6', px: 2 }}>
          <Tabs value={tab} onChange={(_, v) => setTab(v)}
            sx={{
              '& .MuiTab-root': { textTransform: 'none', fontWeight: 700, fontSize: '0.92rem', minHeight: 56, gap: 0.8 },
              '& .Mui-selected': { color: C.warning },
              '& .MuiTabs-indicator': { background: C.warning, height: 3, borderRadius: 2 },
            }}>
            <Tab icon={<EventNote sx={{ fontSize: 19 }} />} iconPosition="start" label="Marquer une absence" />
            <Tab icon={<Groups sx={{ fontSize: 19 }} />} iconPosition="start" label="Mes classes" />
            <Tab iconPosition="start" label="Demandes de justification"
              icon={
                <Badge badgeContent={justifications.length} color="error"
                  sx={{ '& .MuiBadge-badge': { fontSize: '0.6rem', height: 16, minWidth: 16 } }}>
                  <FactCheck sx={{ fontSize: 19 }} />
                </Badge>
              } />
          </Tabs>
        </Box>

        <CardContent sx={{ p: 3 }}>

          {/* ══ TAB 0 — Marquage par classe ══ */}
          {tab === 0 && (
            <Box>
              {/* Étape 1 : Sélection session */}
              <Box sx={{ mb: 3, p: 2.5, borderRadius: '14px', background: '#F8FAFF', border: '1.5px solid #E0E7FF' }}>
                <Typography sx={{ fontWeight: 700, color: C.primary, fontSize: '0.88rem', mb: 2 }}>
                  1 — Sélectionner la session
                </Typography>
                <Grid container spacing={2} alignItems="flex-end">
                  <Grid item xs={12} sm={3}>
                    <TextField fullWidth select size="small" label="Spécialité"
                      value={absForm.id_specialite}
                      onChange={e => handleAbsFormChange('id_specialite', e.target.value)}>
                      <MenuItem value="">-- Choisir --</MenuItem>
                      {matieres.map(m => (
                        <MenuItem key={m.id_specialite} value={m.id_specialite}>{m.nom_specialite}</MenuItem>
                      ))}
                    </TextField>
                  </Grid>

                  <Grid item xs={12} sm={3}>
                    <TextField fullWidth select size="small" label="Matière"
                      value={absForm.id_matiere}
                      disabled={!absForm.id_specialite}
                      onChange={e => handleAbsFormChange('id_matiere', e.target.value)}>
                      <MenuItem value="">-- Choisir --</MenuItem>
                      {matieresFiltrees.map(m => (
                        <MenuItem key={m.id_matiere} value={m.id_matiere}>
                          {m.nom_matiere}{m.semestre ? ` — S${m.semestre}` : ''}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Grid>

                  <Grid item xs={6} sm={2}>
                    <TextField fullWidth select size="small" label="Groupe"
                      value={absForm.groupe}
                      disabled={!absForm.id_specialite}
                      onChange={e => handleAbsFormChange('groupe', e.target.value)}>
                      <MenuItem value="">Tous</MenuItem>
                      {groupesDispo.map(g => (
                        <MenuItem key={g.groupe} value={g.groupe}>
                          {g.groupe} ({g.nb_etudiants} étudiants)
                        </MenuItem>
                      ))}
                    </TextField>
                  </Grid>

                  <Grid item xs={6} sm={2}>
                    <TextField fullWidth size="small" label="Date" type="date"
                      value={absForm.date}
                      onChange={e => handleAbsFormChange('date', e.target.value)}
                      InputLabelProps={{ shrink: true }} />
                  </Grid>

                  <Grid item xs={6} sm={2}>
                    <TextField fullWidth select size="small" label="Type séance"
                      value={absForm.type_seance}
                      onChange={e => handleAbsFormChange('type_seance', e.target.value)}>
                      {['CM', 'TD', 'TP', 'Examen'].map(t => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                    </TextField>
                  </Grid>

                  <Grid item xs={12} sm={2}>
                    <Button fullWidth variant="contained" size="medium"
                      disabled={!absForm.id_specialite || !absForm.date || classeLoading}
                      onClick={loadClasseStudents}
                      sx={{
                        borderRadius: '10px', textTransform: 'none', fontWeight: 700,
                        background: C.secondary, height: 40,
                        '&:hover': { background: '#2563EB' },
                        '&:disabled': { background: '#E5E7EB' },
                      }}>
                      {classeLoading ? <CircularProgress size={18} color="inherit" /> : 'Charger →'}
                    </Button>
                  </Grid>
                </Grid>
              </Box>

              {/* État vide */}
              {!classeLoaded && !classeLoading && (
                <Box sx={{ py: 8, textAlign: 'center' }}>
                  <Typography sx={{ fontSize: '3rem', mb: 1.5 }}>🏫</Typography>
                  <Typography sx={{ fontWeight: 700, color: '#374151', fontSize: '1rem' }}>
                    Sélectionnez une spécialité et une date
                  </Typography>
                  <Typography sx={{ color: '#9CA3AF', fontSize: '0.88rem', mt: 0.5 }}>
                    La liste des étudiants s'affichera ici
                  </Typography>
                </Box>
              )}

              {classeLoaded && classeStudents.length === 0 && (
                <Box sx={{ py: 8, textAlign: 'center' }}>
                  <Typography sx={{ fontSize: '3rem', mb: 1.5 }}>📭</Typography>
                  <Typography sx={{ fontWeight: 700, color: '#374151' }}>Aucun étudiant trouvé</Typography>
                </Box>
              )}

              {/* Étape 2 : Marquer */}
              {classeLoaded && classeStudents.length > 0 && (
                <Box>
                  {/* En-tête */}
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                    <Typography sx={{ fontWeight: 700, color: C.primary, fontSize: '0.88rem' }}>
                      2 — Marquer les absences
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
                      <Chip label={`${classeStudents.length - absentSet.size} présent(s)`} size="small"
                        sx={{ background: '#D1FAE5', color: '#065F46', fontWeight: 700, fontSize: '0.75rem' }} />
                      <Chip label={`${absentSet.size} absent(s)`} size="small"
                        sx={{ background: '#FEE2E2', color: '#991B1B', fontWeight: 700, fontSize: '0.75rem' }} />
                      {justifiedSet.size > 0 && (
                        <Chip label={`${justifiedSet.size} justifiée(s)`} size="small"
                          sx={{ background: '#FEF3C7', color: '#92400E', fontWeight: 700, fontSize: '0.75rem' }} />
                      )}
                      <Button size="small" variant="text"
                        onClick={() => setAbsentSet(new Set())}
                        sx={{ fontSize: '0.75rem', textTransform: 'none', color: C.success, fontWeight: 700 }}>
                        Tout présent
                      </Button>
                      <Button size="small" variant="text"
                        onClick={() => setAbsentSet(new Set(classeStudents.map(s => s.id_etudiant)))}
                        sx={{ fontSize: '0.75rem', textTransform: 'none', color: C.danger, fontWeight: 700 }}>
                        Tout absent
                      </Button>
                    </Box>
                  </Box>

                  {/* Liste */}
                  <Box sx={{ border: '1px solid #E5E7EB', borderRadius: '12px', overflow: 'hidden', mb: 2.5 }}>
                    {classeStudents.map((s, i) => {
                      const isAbsent   = absentSet.has(s.id_etudiant);
                      const isJustifie = justifiedSet.has(s.id_etudiant);
                      return (
                        <Box key={s.id_etudiant} sx={{
                          display: 'flex', alignItems: 'center', px: 2.5, py: 1.5,
                          borderBottom: i < classeStudents.length - 1 ? '1px solid #F3F4F6' : 'none',
                          background: isAbsent ? '#FFF5F5' : i % 2 === 0 ? '#FAFAFA' : '#fff',
                          transition: 'background 0.15s',
                        }}>
                          <Avatar sx={{
                            width: 38, height: 38, fontSize: '0.8rem', fontWeight: 700, mr: 2, flexShrink: 0,
                            background: isAbsent ? '#FEE2E2' : '#EAF4FF',
                            color: isAbsent ? '#991B1B' : C.primary,
                          }}>
                            {s.nom[0]}{s.prenom[0]}
                          </Avatar>
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography sx={{ fontWeight: 700, fontSize: '0.9rem', color: isAbsent ? '#991B1B' : C.primary }}>
                              {s.nom} {s.prenom}
                            </Typography>
                            <Typography sx={{ fontSize: '0.74rem', color: '#9CA3AF' }}>{s.numero_etudiant}</Typography>
                          </Box>
                          <Chip
                            label={isAbsent ? (isJustifie ? 'ABSENT — JUSTIFIÉ' : 'ABSENT') : 'PRÉSENT'}
                            size="small"
                            sx={{
                              mr: 1.5, fontWeight: 800, fontSize: '0.68rem',
                              background: isAbsent ? (isJustifie ? '#FEF3C7' : '#FEE2E2') : '#D1FAE5',
                              color:      isAbsent ? (isJustifie ? '#92400E' : '#991B1B') : '#065F46',
                              border: `1px solid ${isAbsent ? (isJustifie ? '#FDE68A' : '#FECACA') : '#A7F3D0'}`,
                            }}
                          />
                          {isAbsent && (
                            <Tooltip title={isJustifie ? 'Annuler la justification' : 'Marquer comme justifiée'}>
                              <Button size="small" variant="outlined"
                                onClick={() => toggleJustified(s.id_etudiant)}
                                sx={{
                                  mr: 1, borderRadius: '8px', textTransform: 'none', fontWeight: 700,
                                  fontSize: '0.72rem', px: 1.2, py: 0.3, minWidth: 'unset',
                                  borderColor: isJustifie ? C.warning : '#D1D5DB',
                                  color:       isJustifie ? C.warning : '#9CA3AF',
                                  '&:hover': { borderColor: C.warning, color: C.warning, background: '#FEF3C7' },
                                }}>
                                {isJustifie ? '✓ Justifiée' : 'Justifier'}
                              </Button>
                            </Tooltip>
                          )}
                          <Button size="small"
                            variant={isAbsent ? 'outlined' : 'contained'}
                            onClick={() => toggleAbsent(s.id_etudiant)}
                            startIcon={isAbsent
                              ? <HowToReg sx={{ fontSize: '16px !important' }} />
                              : <PersonOff  sx={{ fontSize: '16px !important' }} />}
                            sx={{
                              borderRadius: '8px', textTransform: 'none', fontWeight: 700,
                              fontSize: '0.78rem', px: 1.5, py: 0.5, minWidth: 110,
                              ...(isAbsent
                                ? { borderColor: C.success, color: C.success, '&:hover': { background: '#D1FAE5' } }
                                : { background: C.danger,   '&:hover': { background: '#DC2626' } }
                              ),
                            }}>
                            {isAbsent ? 'Marquer présent' : 'Marquer absent'}
                          </Button>
                        </Box>
                      );
                    })}
                  </Box>

                  {classeAlert && (
                    <Alert severity={classeAlert.severity} sx={{ mb: 2, borderRadius: '10px', fontWeight: 600 }}
                      onClose={() => setClasseAlert(null)}>
                      {classeAlert.msg}
                    </Alert>
                  )}

                  <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <Button variant="contained" onClick={handleSaveAbsences} disabled={classeSaving}
                      startIcon={classeSaving ? <CircularProgress size={16} color="inherit" /> : <CheckCircle />}
                      sx={{
                        borderRadius: '12px', textTransform: 'none', fontWeight: 700,
                        fontSize: '0.95rem', px: 4, py: 1.2,
                        background: `linear-gradient(135deg, ${C.warning}, #D97706)`,
                        boxShadow: `0 4px 16px ${C.warning}50`,
                        '&:hover': { transform: 'translateY(-1px)', boxShadow: `0 6px 20px ${C.warning}60` },
                        transition: 'all 0.2s',
                      }}>
                      {classeSaving ? 'Enregistrement...' : `Enregistrer les absences (${absentSet.size})`}
                    </Button>
                  </Box>
                </Box>
              )}
            </Box>
          )}

          {/* ══ TAB 1 — Mes classes (historique) ══ */}
          {tab === 1 && (
            <Box>
              {/* Filtres cascade */}
              <Box sx={{ mb: 3, p: 2.5, borderRadius: '14px', background: '#F8FAFF', border: '1.5px solid #E0E7FF' }}>
                <Grid container spacing={2} alignItems="flex-end">
                  {/* Spécialité */}
                  <Grid item xs={12} sm={5} md={4}>
                    <TextField select fullWidth size="small" label="Spécialité"
                      value={historiqueSpecialite}
                      onChange={e => {
                        setHistoriqueSpecialite(e.target.value);
                        setHistoriqueGroupe('');
                        setHistoriqueSearch('');
                        setExpandedStudent(null);
                        loadHistorique(e.target.value);
                      }}>
                      <MenuItem value="">-- Choisir --</MenuItem>
                      {matieres.map(m => (
                        <MenuItem key={m.id_specialite} value={m.id_specialite}>{m.nom_specialite}</MenuItem>
                      ))}
                    </TextField>
                  </Grid>

                  {/* Groupe */}
                  <Grid item xs={6} sm={3} md={2}>
                    <TextField select fullWidth size="small" label="Groupe"
                      value={historiqueGroupe}
                      disabled={!historiqueSpecialite || historiqueGroupesDispo.length === 0}
                      onChange={e => {
                        setHistoriqueGroupe(e.target.value);
                        setExpandedStudent(null);
                      }}>
                      <MenuItem value="">Tous</MenuItem>
                      {historiqueGroupesDispo.map(g => (
                        <MenuItem key={g.groupe} value={g.groupe}>
                          {g.groupe} ({g.nb_etudiants})
                        </MenuItem>
                      ))}
                    </TextField>
                  </Grid>

                  {/* Recherche */}
                  <Grid item xs={6} sm={4} md={3}>
                    <TextField fullWidth size="small" label="Rechercher un étudiant"
                      placeholder="Nom, prénom ou matricule..."
                      value={historiqueSearch}
                      disabled={!historiqueSpecialite}
                      onChange={e => { setHistoriqueSearch(e.target.value); setExpandedStudent(null); }}
                      InputProps={{
                        startAdornment: (
                          <Box component="span" sx={{ mr: 1, color: '#9CA3AF', fontSize: '1rem' }}>🔍</Box>
                        ),
                      }}
                    />
                  </Grid>

                  {/* Reset */}
                  {(historiqueGroupe || historiqueSearch) && (
                    <Grid item xs={12} sm="auto">
                      <Button size="small" variant="text"
                        onClick={() => { setHistoriqueGroupe(''); setHistoriqueSearch(''); setExpandedStudent(null); }}
                        sx={{ textTransform: 'none', fontWeight: 700, color: C.danger, fontSize: '0.8rem' }}>
                        Réinitialiser
                      </Button>
                    </Grid>
                  )}
                </Grid>

                {/* Stats chips */}
                {historiqueSpecialite && !historiqueLoading && (
                  <Box sx={{ display: 'flex', gap: 1.5, mt: 2, flexWrap: 'wrap', alignItems: 'center' }}>
                    {historiqueLoading
                      ? <CircularProgress size={20} sx={{ color: C.warning }} />
                      : <>
                          <Chip
                            label={`${filteredHistorique.length}${historique.length !== filteredHistorique.length ? ` / ${historique.length}` : ''} étudiant(s)`}
                            sx={{ background: '#EFF6FF', color: C.primary, fontWeight: 700, fontSize: '0.78rem' }} />
                          <Chip label={`${totalAbsences} absence(s)`}
                            sx={{ background: '#FEE2E2', color: '#991B1B', fontWeight: 700, fontSize: '0.78rem' }} />
                          <Chip label={`${totalJustifiees} justifiée(s)`}
                            sx={{ background: '#D1FAE5', color: '#065F46', fontWeight: 700, fontSize: '0.78rem' }} />
                          <Chip label={`${totalNonJust} non justifiée(s)`}
                            sx={{ background: '#FEF3C7', color: '#92400E', fontWeight: 700, fontSize: '0.78rem' }} />
                        </>
                    }
                  </Box>
                )}
              </Box>

              {!historiqueSpecialite && (
                <Box sx={{ py: 10, textAlign: 'center' }}>
                  <Typography sx={{ fontSize: '3.5rem', mb: 1.5 }}>🏫</Typography>
                  <Typography sx={{ fontWeight: 700, color: '#374151' }}>Sélectionnez une classe</Typography>
                </Box>
              )}

              {historiqueLoading && (
                <Box sx={{ py: 6, textAlign: 'center' }}>
                  <CircularProgress sx={{ color: C.warning }} />
                </Box>
              )}

              {historiqueSpecialite && !historiqueLoading && filteredHistorique.length === 0 && (
                <Box sx={{ py: 10, textAlign: 'center' }}>
                  <Typography sx={{ fontSize: '3.5rem', mb: 1.5 }}>
                    {historique.length === 0 ? '✅' : '🔍'}
                  </Typography>
                  <Typography sx={{ fontWeight: 700, color: '#374151' }}>
                    {historique.length === 0 ? 'Aucune absence enregistrée' : 'Aucun étudiant correspond aux filtres'}
                  </Typography>
                </Box>
              )}

              {filteredHistorique.length > 0 && (
                <Box sx={{ border: '1px solid #E5E7EB', borderRadius: 2, overflow: 'hidden' }}>
                  {filteredHistorique.map((s, i) => {
                    const isExpanded = expandedStudent === s.id_etudiant;
                    const absColor = s.total_absences === 0 ? '#065F46' : s.total_absences <= 2 ? '#92400E' : '#991B1B';
                    const absBg    = s.total_absences === 0 ? '#D1FAE5' : s.total_absences <= 2 ? '#FEF3C7' : '#FEE2E2';
                    return (
                      <Box key={s.id_etudiant}>
                        <Box onClick={() => setExpandedStudent(isExpanded ? null : s.id_etudiant)}
                          sx={{
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                            px: 3, py: 2, cursor: 'pointer',
                            background: i % 2 === 0 ? '#FAFAFA' : '#fff',
                            borderBottom: i < filteredHistorique.length - 1 || isExpanded ? '1px solid #F3F4F6' : 'none',
                            '&:hover': { background: '#EAF4FF' },
                          }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                            <Avatar sx={{ width: 42, height: 42, fontSize: '0.85rem', fontWeight: 700,
                              background: '#EAF4FF', color: C.primary }}>
                              {s.nom[0]}{s.prenom[0]}
                            </Avatar>
                            <Box>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                                <Typography sx={{ fontWeight: 700, fontSize: '0.92rem', color: C.primary }}>
                                  {s.nom} {s.prenom}
                                </Typography>
                                {s.groupe && (
                                  <Chip label={s.groupe} size="small"
                                    sx={{ height: 18, fontSize: '0.62rem', fontWeight: 700,
                                      background: '#EDE9FE', color: C.purple }} />
                                )}
                              </Box>
                              <Typography sx={{ fontSize: '0.76rem', color: '#6B7280' }}>{s.numero_etudiant}</Typography>
                            </Box>
                          </Box>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                            <Chip label={`${s.total_absences} absence(s)`} size="small"
                              sx={{ fontWeight: 700, fontSize: '0.78rem', background: absBg, color: absColor }} />
                            {isExpanded ? <ExpandLess sx={{ color: '#9CA3AF' }} /> : <ExpandMore sx={{ color: '#9CA3AF' }} />}
                          </Box>
                        </Box>
                        <Collapse in={isExpanded}>
                          <Box sx={{ px: 3, py: 2, background: '#F8FAFF', borderBottom: '1px solid #E5E7EB' }}>
                            {s.absences.length === 0 ? (
                              <Typography sx={{ fontSize: '0.85rem', color: '#6B7280', fontStyle: 'italic' }}>
                                Aucune absence
                              </Typography>
                            ) : (
                              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                                {s.absences.map((a, ai) => (
                                  <Box key={ai} sx={{
                                    display: 'flex', alignItems: 'center', gap: 1.5,
                                    px: 2, py: 1.2, borderRadius: '10px',
                                    background: a.justifiee ? '#D1FAE5' : '#FEE2E2',
                                    border: `1px solid ${a.justifiee ? '#A7F3D0' : '#FECACA'}`,
                                  }}>
                                    <Typography sx={{ fontSize: '0.82rem', fontWeight: 700, minWidth: 72,
                                      color: a.justifiee ? '#065F46' : '#991B1B' }}>
                                      {new Date(a.date_absence).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' })}
                                    </Typography>
                                    <Chip label={a.type_seance} size="small"
                                      sx={{ height: 22, fontSize: '0.72rem', fontWeight: 700,
                                        background: 'rgba(0,0,0,0.08)', color: 'inherit' }} />
                                    <Typography sx={{ fontSize: '0.8rem', fontWeight: 600, flex: 1,
                                      color: a.justifiee ? '#065F46' : '#991B1B' }}>
                                      {a.justifiee ? '✓ Justifiée' : '✗ Non justifiée'}
                                    </Typography>
                                    <Tooltip title={a.justifiee ? 'Annuler la justification' : 'Marquer comme justifiée'}>
                                      <Button size="small" variant="outlined"
                                        onClick={() => handleJustifier(a.id_absence, a.justifiee, s.id_etudiant, ai)}
                                        sx={{
                                          borderRadius: '8px', textTransform: 'none', fontWeight: 700,
                                          fontSize: '0.75rem', py: 0.3, px: 1.5, minWidth: 'unset',
                                          borderColor: a.justifiee ? '#6B7280' : C.success,
                                          color:       a.justifiee ? '#6B7280' : C.success,
                                          '&:hover': { background: a.justifiee ? '#F3F4F6' : '#D1FAE5' },
                                        }}>
                                        {a.justifiee ? 'Annuler' : 'Justifier'}
                                      </Button>
                                    </Tooltip>
                                    <Tooltip title="Supprimer cette absence">
                                      <IconButton size="small"
                                        onClick={() => handleDelete(a.id_absence, s.id_etudiant, ai)}
                                        sx={{ borderRadius: '8px', color: '#D1D5DB',
                                          '&:hover': { color: C.danger, background: '#FEE2E2' } }}>
                                        <DeleteOutline sx={{ fontSize: 18 }} />
                                      </IconButton>
                                    </Tooltip>
                                  </Box>
                                ))}
                              </Box>
                            )}
                          </Box>
                        </Collapse>
                      </Box>
                    );
                  })}
                </Box>
              )}
            </Box>
          )}

          {/* ══ TAB 2 — Demandes de justification ══ */}
          {tab === 2 && (
            <Box>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2.5, flexWrap: 'wrap', gap: 1 }}>
                <Typography sx={{ fontWeight: 800, color: C.primary, fontSize: '0.95rem' }}>
                  Demandes en attente de validation
                </Typography>
                <Chip label={`${justifications.length} en attente`} size="small"
                  sx={{ fontWeight: 700, background: '#FEF3C7', color: '#92400E' }} />
              </Box>

              {justifLoading ? (
                <Box sx={{ py: 6, textAlign: 'center' }}><CircularProgress sx={{ color: C.warning }} /></Box>
              ) : justifications.length === 0 ? (
                <Box sx={{ py: 8, textAlign: 'center' }}>
                  <Typography sx={{ fontSize: '3rem', mb: 1 }}>✅</Typography>
                  <Typography sx={{ fontWeight: 700, color: '#374151' }}>Aucune demande en attente</Typography>
                  <Typography sx={{ color: '#9CA3AF', fontSize: '0.88rem', mt: 0.5 }}>
                    Les demandes de justification de vos étudiants apparaîtront ici.
                  </Typography>
                </Box>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {justifications.map(j => (
                    <Box key={j.id_absence} sx={{
                      display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap',
                      p: 2, borderRadius: '12px', border: '1px solid #FDE68A', background: '#FFFBEB',
                    }}>
                      <Avatar sx={{ width: 42, height: 42, fontSize: '0.85rem', fontWeight: 700, background: '#FEF3C7', color: '#92400E' }}>
                        {(j.etudiant || '?').split(' ').map(p => p[0]).slice(0, 2).join('')}
                      </Avatar>
                      <Box sx={{ flex: 1, minWidth: 200 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                          <Typography sx={{ fontWeight: 700, fontSize: '0.92rem', color: C.primary }}>{j.etudiant}</Typography>
                          {j.groupe && <Chip label={j.groupe} size="small" sx={{ height: 18, fontSize: '0.62rem', fontWeight: 700, background: '#EDE9FE', color: C.purple }} />}
                          <Chip label={j.matiere} size="small" sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700, background: '#EFF6FF', color: C.primary }} />
                        </Box>
                        <Typography sx={{ fontSize: '0.78rem', color: '#6B7280', mt: 0.3 }}>
                          {new Date(j.date_absence).toLocaleDateString('fr-FR', { weekday: 'short', day: '2-digit', month: 'long' })} · {j.type_seance}
                          {j.numero_etudiant ? ` · ${j.numero_etudiant}` : ''}
                        </Typography>
                        <Typography sx={{ fontSize: '0.82rem', color: '#374151', mt: 0.5 }}>
                          <b>Motif :</b> {j.motif || '—'}
                        </Typography>
                      </Box>

                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                        {j.justificatif ? (
                          <Button size="small" variant="outlined" startIcon={<Visibility sx={{ fontSize: '16px !important' }} />}
                            onClick={() => viewJustificatif(j.justificatif)}
                            sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '8px', fontSize: '0.74rem',
                              borderColor: `${C.secondary}60`, color: C.secondary, '&:hover': { background: `${C.secondary}10`, borderColor: C.secondary } }}>
                            Justificatif
                          </Button>
                        ) : (
                          <Chip icon={<AttachFile sx={{ fontSize: '14px !important' }} />} label="Sans pièce" size="small"
                            sx={{ fontWeight: 600, fontSize: '0.7rem', background: '#F3F4F6', color: '#9CA3AF' }} />
                        )}
                        <Button size="small" variant="contained" disabled={processingId === j.id_absence}
                          startIcon={processingId === j.id_absence ? <CircularProgress size={14} color="inherit" /> : <Check sx={{ fontSize: '16px !important' }} />}
                          onClick={() => handleValiderJustif(j.id_absence, true)}
                          sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '8px', fontSize: '0.74rem', background: C.success, '&:hover': { background: '#059669' } }}>
                          Valider
                        </Button>
                        <Button size="small" variant="outlined" disabled={processingId === j.id_absence}
                          startIcon={<Block sx={{ fontSize: '16px !important' }} />}
                          onClick={() => handleValiderJustif(j.id_absence, false)}
                          sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '8px', fontSize: '0.74rem', borderColor: `${C.danger}60`, color: C.danger, '&:hover': { background: `${C.danger}10`, borderColor: C.danger } }}>
                          Refuser
                        </Button>
                      </Box>
                    </Box>
                  ))}
                </Box>
              )}
            </Box>
          )}
        </CardContent>
      </Card>
    </Box>
  );
}
