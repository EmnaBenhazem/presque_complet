import React, { useState, useEffect, useMemo } from 'react';
import {
  Box, Typography, IconButton, Tooltip, LinearProgress,
  Card, CardContent, Grid, Chip, Button, Dialog, DialogContent,
  DialogTitle, TextField, MenuItem, DialogActions, CircularProgress,
  Slider,
} from '@mui/material';
import {
  ArrowBack, Add, CheckCircle, RadioButtonUnchecked, Delete,
  EmojiEvents, Edit, AutoAwesome, FlagCircle,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

const C = {
  primary: '#1A3A6B',
  blue: '#4D9FFF',
  blueL: '#EAF4FF',
  green: '#06D6A0',
  orange: '#FF6B35',
  purple: '#8B5CF6',
  warning: '#F59E0B',
  danger: '#EF4444',
};

const CATEGORIES = [
  { label: 'Académique', color: C.blue,    icon: '📚' },
  { label: 'Personnel',  color: C.purple,  icon: '🌱' },
  { label: 'Projet',     color: C.orange,  icon: '🚀' },
  { label: 'Santé',      color: C.green,   icon: '💪' },
];

const getCategoryMeta = (label) => CATEGORIES.find(c => c.label === label) || CATEGORIES[0];

const getProgressColor = (val) => {
  if (val >= 80) return C.green;
  if (val >= 50) return C.blue;
  if (val >= 25) return C.warning;
  return C.danger;
};

const emptyForm = { titre: '', categorie: 'Académique', echeance: '', progression: 0, description: '' };

export default function EtudiantObjectifs() {
  const navigate = useNavigate();
  const [objectifs, setObjectifs] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [openDialog, setOpenDialog] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [filterCat, setFilterCat] = useState('');

  const loadObjectifs = async () => {
    try {
      const r = await api.get('/etudiant/objectifs');
      setObjectifs(r.data.data || []);
    } catch (e) { console.error('Erreur chargement objectifs:', e); }
  };

  const loadSuggestions = async () => {
    try {
      const r = await api.get('/etudiant/objectifs/suggestions');
      setSuggestions(r.data.data || []);
    } catch (e) { console.error('Erreur suggestions:', e); }
  };

  useEffect(() => {
    Promise.all([loadObjectifs(), loadSuggestions()]).finally(() => setLoading(false));
  }, []);

  // ── Stats ──
  const termines = objectifs.filter(o => o.termine).length;
  const enCours  = objectifs.filter(o => !o.termine).length;
  const moyenneProgression = objectifs.length
    ? Math.round(objectifs.reduce((s, o) => s + (o.progression || 0), 0) / objectifs.length)
    : 0;

  const filtered = useMemo(
    () => (filterCat ? objectifs.filter(o => o.categorie === filterCat) : objectifs),
    [objectifs, filterCat]
  );

  // Échéance : retard / bientôt
  const deadlineStatus = (obj) => {
    if (obj.termine || !obj.echeance) return null;
    const days = Math.ceil((new Date(obj.echeance) - new Date().setHours(0, 0, 0, 0)) / 86400000);
    if (days < 0) return { label: `En retard de ${Math.abs(days)}j`, color: C.danger };
    if (days === 0) return { label: "Aujourd'hui", color: C.danger };
    if (days <= 7) return { label: `J-${days}`, color: C.warning };
    return null;
  };

  // ── Actions ──
  const toggleTermine = async (obj) => {
    const next = !obj.termine;
    setObjectifs(prev => prev.map(o => o.id_objectif === obj.id_objectif
      ? { ...o, termine: next, progression: next ? 100 : o.progression } : o));
    try {
      await api.put(`/etudiant/objectifs/${obj.id_objectif}`, { termine: next });
    } catch (e) { console.error(e); loadObjectifs(); }
  };

  const deleteObjectif = async (id) => {
    setObjectifs(prev => prev.filter(o => o.id_objectif !== id));
    try { await api.delete(`/etudiant/objectifs/${id}`); }
    catch (e) { console.error(e); loadObjectifs(); }
  };

  const openAdd = () => { setEditingId(null); setForm(emptyForm); setOpenDialog(true); };
  const openEdit = (obj) => {
    setEditingId(obj.id_objectif);
    setForm({
      titre: obj.titre || '', categorie: obj.categorie || 'Académique',
      echeance: obj.echeance ? String(obj.echeance).slice(0, 10) : '',
      progression: obj.progression || 0, description: obj.description || '',
    });
    setOpenDialog(true);
  };

  const handleSave = async () => {
    if (!form.titre.trim()) return;
    setSaving(true);
    try {
      if (editingId) {
        await api.put(`/etudiant/objectifs/${editingId}`, form);
      } else {
        await api.post('/etudiant/objectifs', form);
      }
      await loadObjectifs();
      setOpenDialog(false);
      setForm(emptyForm);
      setEditingId(null);
    } catch (e) {
      console.error('Erreur sauvegarde objectif:', e);
      alert("Erreur lors de l'enregistrement de l'objectif");
    } finally { setSaving(false); }
  };

  const addFromSuggestion = async (sug) => {
    setSuggestions(prev => prev.filter(s => s.titre !== sug.titre));
    try {
      await api.post('/etudiant/objectifs', {
        titre: sug.titre, categorie: sug.categorie,
        description: sug.description, progression: 0,
      });
      await loadObjectifs();
    } catch (e) { console.error(e); loadSuggestions(); }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ pb: 4 }}>

      {/* Header */}
      <Box sx={{ mb: 4, p: 3, borderRadius: 3, background: '#fff', border: '1px solid #E5E7EB',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ width: 56, height: 56, borderRadius: 2, background: `${C.purple}15`,
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.8rem' }}>
            🎯
          </Box>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 800, color: C.primary, mb: 0.4 }}>Mes Objectifs</Typography>
            <Typography variant="body2" sx={{ color: '#6B7280' }}>Suivez votre progression et atteignez vos buts</Typography>
          </Box>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Tooltip title="Ajouter un objectif">
            <IconButton onClick={openAdd}
              sx={{ width: 44, height: 44, borderRadius: '14px', background: C.purple, color: '#fff',
                transition: 'all 0.3s ease', boxShadow: `0 3px 10px ${C.purple}40`,
                '&:hover': { background: '#7C3AED', transform: 'translateY(-2px)' } }}>
              <Add sx={{ fontSize: 20 }} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Retour au tableau de bord">
            <IconButton onClick={() => navigate('/dashboard/etudiant')}
              sx={{ width: 44, height: 44, borderRadius: '14px', background: '#F0F4FF', border: '2px solid #3B82F640', color: '#3B82F6',
                transition: 'all 0.3s ease',
                '&:hover': { background: '#3B82F620', transform: 'translateY(-2px)', boxShadow: '0 4px 12px #3B82F625' } }}>
              <ArrowBack sx={{ fontSize: 20 }} />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      {/* Stats */}
      <Grid container spacing={2.5} sx={{ mb: 4 }}>
        {[
          { icon: '🎯', label: 'Total objectifs',     value: objectifs.length,         color: C.blue,   bg: `${C.blue}10` },
          { icon: '✅', label: 'Terminés',            value: termines,                 color: C.green,  bg: `${C.green}10` },
          { icon: '⏳', label: 'En cours',            value: enCours,                  color: C.orange, bg: `${C.orange}10` },
          { icon: '📈', label: 'Progression moyenne', value: `${moyenneProgression}%`, color: C.purple, bg: `${C.purple}10` },
        ].map((s, i) => (
          <Grid item xs={6} sm={3} key={i}>
            <Card sx={{ borderRadius: 3, border: `1.5px solid ${s.color}25`, background: `linear-gradient(135deg, ${s.bg}, #fff)`,
              transition: 'all 0.3s', '&:hover': { transform: 'translateY(-2px)', boxShadow: `0 8px 24px ${s.color}20` } }}>
              <CardContent sx={{ p: 2.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Box sx={{ width: 44, height: 44, borderRadius: 2, background: s.color,
                    display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.3rem', flexShrink: 0 }}>
                    {s.icon}
                  </Box>
                  <Box>
                    <Typography sx={{ color: '#6B7280', fontSize: '0.75rem', fontWeight: 600 }}>{s.label}</Typography>
                    <Typography sx={{ fontWeight: 900, fontSize: '1.5rem', color: C.primary, lineHeight: 1.1 }}>{s.value}</Typography>
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Suggestions intelligentes */}
      {suggestions.length > 0 && (
        <Card sx={{ borderRadius: 3, mb: 4, border: `1.5px solid ${C.warning}30`,
          background: `linear-gradient(135deg, ${C.warning}08, #fff)` }}>
          <CardContent sx={{ p: 2.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
              <AutoAwesome sx={{ color: C.warning, fontSize: 22 }} />
              <Typography sx={{ fontWeight: 800, color: C.primary, fontSize: '1rem' }}>
                Objectifs suggérés
              </Typography>
              <Typography sx={{ fontSize: '0.8rem', color: '#6B7280' }}>
                — d'après vos matières à améliorer
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', gap: 1.2, flexWrap: 'wrap' }}>
              {suggestions.map((sug, i) => (
                <Tooltip key={i} title={`Moyenne actuelle : ${sug.moyenne}/20 — cliquez pour ajouter`}>
                  <Chip
                    icon={<Add sx={{ fontSize: '1rem !important' }} />}
                    label={sug.nom_matiere ? `${sug.nom_matiere} (${sug.moyenne}/20)` : sug.titre}
                    onClick={() => addFromSuggestion(sug)}
                    sx={{
                      cursor: 'pointer', fontWeight: 600, fontSize: '0.78rem',
                      background: '#fff', border: `1.5px solid ${C.warning}50`, color: C.primary,
                      '& .MuiChip-icon': { color: C.warning },
                      '&:hover': { background: `${C.warning}15`, borderColor: C.warning },
                    }}
                  />
                </Tooltip>
              ))}
            </Box>
          </CardContent>
        </Card>
      )}

      {/* Filtres par catégorie */}
      {objectifs.length > 0 && (
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 3 }}>
          <Chip
            label={`Tous (${objectifs.length})`}
            onClick={() => setFilterCat('')}
            sx={{ fontWeight: 700, cursor: 'pointer',
              background: filterCat === '' ? C.primary : '#F3F4F6',
              color: filterCat === '' ? '#fff' : '#6B7280' }}
          />
          {CATEGORIES.map(cat => {
            const count = objectifs.filter(o => o.categorie === cat.label).length;
            if (count === 0) return null;
            const active = filterCat === cat.label;
            return (
              <Chip
                key={cat.label}
                label={`${cat.icon} ${cat.label} (${count})`}
                onClick={() => setFilterCat(active ? '' : cat.label)}
                sx={{ fontWeight: 700, cursor: 'pointer',
                  background: active ? cat.color : `${cat.color}15`,
                  color: active ? '#fff' : cat.color,
                  border: `1.5px solid ${cat.color}40` }}
              />
            );
          })}
        </Box>
      )}

      {/* Liste objectifs */}
      {objectifs.length === 0 ? (
        <Box sx={{ py: 10, textAlign: 'center' }}>
          <Box sx={{ fontSize: '3.2rem', mb: 1 }}>🎯</Box>
          <Typography variant="h6" sx={{ fontWeight: 700, color: C.primary, mb: 1 }}>
            Aucun objectif pour le moment
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>
            Fixez-vous des objectifs pour suivre votre progression académique et personnelle.
          </Typography>
          <Button variant="contained" startIcon={<Add />} onClick={openAdd}
            sx={{ borderRadius: '12px', textTransform: 'none', fontWeight: 700, background: C.purple,
              '&:hover': { background: '#7C3AED' } }}>
            Créer mon premier objectif
          </Button>
        </Box>
      ) : (
        <Grid container spacing={2.5}>
          {filtered.map(obj => {
            const cat = getCategoryMeta(obj.categorie);
            const pColor = getProgressColor(obj.progression);
            const dl = deadlineStatus(obj);
            return (
              <Grid item xs={12} md={6} key={obj.id_objectif}>
                <Card sx={{
                  borderRadius: 3, border: `1.5px solid ${obj.termine ? C.green + '40' : (dl ? dl.color + '40' : '#E5E7EB')}`,
                  background: obj.termine ? `linear-gradient(135deg, ${C.green}06, #fff)` : '#fff',
                  transition: 'all 0.3s', '&:hover': { transform: 'translateY(-2px)', boxShadow: '0 8px 24px rgba(0,0,0,0.08)' },
                  opacity: obj.termine ? 0.9 : 1,
                }}>
                  <CardContent sx={{ p: 3 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flex: 1 }}>
                        <IconButton size="small" onClick={() => toggleTermine(obj)} sx={{ color: obj.termine ? C.green : '#D1D5DB', p: 0.3 }}>
                          {obj.termine ? <CheckCircle /> : <RadioButtonUnchecked />}
                        </IconButton>
                        <Typography sx={{ fontWeight: 700, color: C.primary, fontSize: '0.95rem',
                          textDecoration: obj.termine ? 'line-through' : 'none', opacity: obj.termine ? 0.7 : 1 }}>
                          {obj.titre}
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', ml: 1 }}>
                        <IconButton size="small" onClick={() => openEdit(obj)}
                          sx={{ color: '#D1D5DB', '&:hover': { color: C.blue } }}>
                          <Edit fontSize="small" />
                        </IconButton>
                        <IconButton size="small" onClick={() => deleteObjectif(obj.id_objectif)}
                          sx={{ color: '#D1D5DB', '&:hover': { color: C.danger } }}>
                          <Delete fontSize="small" />
                        </IconButton>
                      </Box>
                    </Box>

                    {obj.description && (
                      <Typography sx={{ fontSize: '0.82rem', color: '#6B7280', mb: 1.5, pl: 4 }}>
                        {obj.description}
                      </Typography>
                    )}

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2, pl: 4, flexWrap: 'wrap' }}>
                      <Chip label={`${cat.icon} ${obj.categorie}`} size="small"
                        sx={{ background: `${cat.color}15`, color: cat.color, fontWeight: 700, fontSize: '0.72rem', border: `1px solid ${cat.color}30` }} />
                      {obj.echeance && (
                        <Chip label={`📅 ${new Date(obj.echeance).toLocaleDateString('fr-FR')}`} size="small"
                          sx={{ background: '#F9FAFB', color: '#6B7280', fontWeight: 600, fontSize: '0.72rem' }} />
                      )}
                      {dl && (
                        <Chip label={dl.label} size="small"
                          sx={{ background: `${dl.color}15`, color: dl.color, fontWeight: 800, fontSize: '0.72rem', border: `1px solid ${dl.color}40` }} />
                      )}
                      {obj.termine && (
                        <Chip icon={<EmojiEvents sx={{ fontSize: '0.9rem !important' }} />} label="Terminé" size="small"
                          sx={{ background: `${C.green}15`, color: C.green, fontWeight: 700, fontSize: '0.72rem' }} />
                      )}
                    </Box>

                    <Box sx={{ pl: 4 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                        <Typography sx={{ fontSize: '0.75rem', color: '#6B7280', fontWeight: 600 }}>Progression</Typography>
                        <Typography sx={{ fontSize: '0.75rem', color: pColor, fontWeight: 800 }}>{obj.progression}%</Typography>
                      </Box>
                      <LinearProgress variant="determinate" value={obj.progression}
                        sx={{ height: 8, borderRadius: 4, background: '#F3F4F6',
                          '& .MuiLinearProgress-bar': { background: pColor, borderRadius: 4 } }} />
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      )}

      {/* Dialog ajouter / modifier */}
      <Dialog open={openDialog} onClose={() => setOpenDialog(false)} maxWidth="sm" fullWidth
        PaperProps={{ sx: { borderRadius: '20px' } }}>
        <DialogTitle sx={{ fontWeight: 800, color: C.primary, pb: 1 }}>
          {editingId ? '✏️ Modifier l\'objectif' : '🎯 Nouvel objectif'}
        </DialogTitle>
        <DialogContent sx={{ pt: 1 }}>
          <TextField fullWidth label="Titre de l'objectif" value={form.titre}
            onChange={e => setForm({ ...form, titre: e.target.value })}
            sx={{ mb: 2, mt: 1 }} size="small" />
          <TextField fullWidth select label="Catégorie" value={form.categorie}
            onChange={e => setForm({ ...form, categorie: e.target.value })}
            sx={{ mb: 2 }} size="small">
            {CATEGORIES.map(c => <MenuItem key={c.label} value={c.label}>{c.icon} {c.label}</MenuItem>)}
          </TextField>
          <TextField fullWidth label="Description" value={form.description}
            onChange={e => setForm({ ...form, description: e.target.value })}
            sx={{ mb: 2 }} size="small" multiline rows={2} />
          <TextField fullWidth label="Échéance" type="date" value={form.echeance}
            onChange={e => setForm({ ...form, echeance: e.target.value })}
            size="small" InputLabelProps={{ shrink: true }} sx={{ mb: 2.5 }} />
          <Box sx={{ px: 0.5 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
              <Typography sx={{ fontSize: '0.85rem', color: '#6B7280', fontWeight: 600 }}>Progression</Typography>
              <Typography sx={{ fontSize: '0.85rem', color: getProgressColor(form.progression), fontWeight: 800 }}>{form.progression}%</Typography>
            </Box>
            <Slider value={Number(form.progression)} min={0} max={100} step={5}
              onChange={(_, v) => setForm({ ...form, progression: v })}
              sx={{ color: getProgressColor(form.progression) }} />
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, gap: 1 }}>
          <Button onClick={() => setOpenDialog(false)} sx={{ borderRadius: '10px', textTransform: 'none', color: '#6B7280' }}>
            Annuler
          </Button>
          <Button onClick={handleSave} variant="contained" disabled={!form.titre.trim() || saving}
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <FlagCircle />}
            sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, background: C.purple,
              '&:hover': { background: '#7C3AED' } }}>
            {editingId ? 'Enregistrer' : 'Ajouter'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
