import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Card, CardContent, Typography, Chip,
  CircularProgress, Grid, IconButton, Tooltip,
  TextField, MenuItem, LinearProgress,
  Button, Dialog, DialogTitle, DialogContent, DialogActions, Alert, AlertTitle,
} from '@mui/material';
import {
  ArrowBack, CheckCircle, Cancel, FilterList,
  HourglassTop, GppMaybe, WarningAmber, UploadFile, Description, Close,
  FileDownload, PictureAsPdf,
} from '@mui/icons-material';
import axios from 'axios';
import Papa from 'papaparse';
import { useTheme } from '@mui/material/styles';
import config from '../config';

const C = {
  primary:   '#1E3A8A',
  secondary: '#3B82F6',
  success:   '#10B981',
  warning:   '#F59E0B',
  danger:    '#EF4444',
  purple:    '#8B5CF6',
};

// Métadonnées d'affichage selon le statut de justification
const statutMeta = (a) => {
  const st = a.statut_justification || (a.justifiee ? 'justifiee' : 'non_justifiee');
  switch (st) {
    case 'justifiee':   return { key: 'justifiee',   label: 'Justifiée',                 color: C.success, bg: '#D1FAE5', fg: '#065F46' };
    case 'en_attente':  return { key: 'en_attente',  label: 'En attente de validation',  color: C.warning, bg: '#FEF3C7', fg: '#92400E' };
    case 'refusee':     return { key: 'refusee',     label: 'Justification refusée',     color: C.danger,  bg: '#FEE2E2', fg: '#991B1B' };
    default:            return { key: 'non_justifiee', label: 'Non justifiée',           color: C.danger,  bg: '#FEE2E2', fg: '#991B1B' };
  }
};

const StatBox = ({ icon, label, value, color, sub }) => (
  <Card sx={{ borderRadius: 2.5, border: `1.5px solid ${color}20`,
    background: `linear-gradient(135deg, ${color}08, ${color}15)`,
    transition: 'all 0.25s', '&:hover': { transform: 'translateY(-3px)', boxShadow: `0 8px 24px ${color}18` } }}>
    <CardContent sx={{ p: 2.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
        <Box sx={{ width: 40, height: 40, borderRadius: 2, background: color,
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem' }}>
          {icon}
        </Box>
        <Typography sx={{ fontSize: '0.85rem', fontWeight: 600, color: 'text.secondary' }}>{label}</Typography>
      </Box>
      <Typography sx={{ fontWeight: 800, fontSize: '1.8rem', color: 'text.primary', lineHeight: 1 }}>{value}</Typography>
      {sub && <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary', mt: 0.5, fontWeight: 600 }}>{sub}</Typography>}
    </CardContent>
  </Card>
);

const authHeaders = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } });

export default function EtudiantAbsences() {
  const navigate = useNavigate();
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  // Couleurs adaptatives au thème (clair / sombre)
  const ui = {
    title:     isDark ? '#E8EEF7' : C.primary,
    text:      isDark ? '#E8EEF7' : '#374151',
    textSub:   isDark ? '#94A6C2' : '#6B7280',
    textMuted: isDark ? '#6E809E' : '#9CA3AF',
    paper:     isDark ? '#16203A' : '#fff',
    rowAlt:    isDark ? '#1B2740' : '#FAFBFC',
    hover:     isDark ? '#212F4C' : '#F9FAFB',
    divider:   isDark ? '#2A3A57' : '#F3F4F6',
    border:    isDark ? '#2A3A57' : '#E5E7EB',
    track:     isDark ? '#22304D' : '#EEF0F3',
  };

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState({ absences: [], stats: { total: 0, justifiees: 0, non_justifiees: 0, en_attente: 0 }, parMatiere: [], alertes: [], limite: 3 });

  // Filtres
  const [filterType, setFilterType]     = useState('');
  const [filterStatut, setFilterStatut] = useState('');
  const [filterMatiere, setFilterMatiere] = useState('');

  const [flash, setFlash] = useState(null); // { severity, message }

  // Justification
  const [justifyAbs, setJustifyAbs] = useState(null);
  const [justifyMotif, setJustifyMotif] = useState('');
  const [justifyFile, setJustifyFile] = useState(null); // { dataUrl, nom }
  const [justifyLoading, setJustifyLoading] = useState(false);

  const openJustify = (a) => { setJustifyAbs(a); setJustifyMotif(''); setJustifyFile(null); };
  const closeJustify = () => { setJustifyAbs(null); setJustifyFile(null); };

  const handleCertificat = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!/^(image\/|application\/pdf)/.test(f.type)) {
      showFlash('error', 'Seuls les fichiers image ou PDF sont acceptés.');
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      showFlash('error', 'Fichier trop volumineux (max 5 Mo).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setJustifyFile({ dataUrl: reader.result, nom: f.name });
    reader.readAsDataURL(f);
  };

  const fetchAbsences = () => {
    setLoading(true);
    axios.get(`${config.apiUrl}/etudiant/absences`, authHeaders())
      .then(r => setData(r.data.data || { absences: [], stats: {}, parMatiere: [], alertes: [], limite: 3 }))
      .catch(err => console.error('Erreur absences:', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchAbsences(); }, []);

  const showFlash = (severity, message) => {
    setFlash({ severity, message });
    setTimeout(() => setFlash(null), 5000);
  };

  const submitJustification = async () => {
    if (!justifyMotif.trim() || !justifyAbs) return;
    setJustifyLoading(true);
    try {
      await axios.post(`${config.apiUrl}/etudiant/absences/${justifyAbs.id_absence}/justifier`,
        { motif: justifyMotif.trim(), justificatif: justifyFile?.dataUrl, justificatif_nom: justifyFile?.nom },
        authHeaders());
      closeJustify();
      setJustifyMotif('');
      showFlash('info', "Demande de justification envoyée. Elle doit être validée par votre enseignant.");
      fetchAbsences();
    } catch (err) {
      showFlash('error', err.response?.data?.message || 'Erreur lors de la demande.');
    } finally {
      setJustifyLoading(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  const { absences, stats, parMatiere = [], alertes = [], limite = 3 } = data;
  const types = [...new Set(absences.map(a => a.type_seance).filter(Boolean))].sort();
  const matieresPresentes = [...new Map(absences.filter(a => a.id_matiere).map(a => [a.id_matiere, a.nom_matiere])).entries()];

  const filtered = absences.filter(a => {
    if (filterType && a.type_seance !== filterType) return false;
    if (filterMatiere && String(a.id_matiere) !== String(filterMatiere)) return false;
    const st = statutMeta(a).key;
    if (filterStatut && st !== filterStatut) return false;
    return true;
  });

  const byMonth = filtered.reduce((acc, a) => {
    const d = new Date(a.date_absence);
    const key = d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    (acc[key] ||= []).push(a);
    return acc;
  }, {});

  const tauxJust = stats.total > 0 ? Math.round((stats.justifiees / stats.total) * 100) : 0;

  // ── EXPORT ───────────────────────────────────────────────────────────────
  const dateStr = new Date().toLocaleDateString('fr-FR').replace(/\//g, '-');
  const downloadBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  };
  const exportCSV = () => {
    const rows = filtered.map(a => ({
      Date: new Date(a.date_absence).toLocaleDateString('fr-FR'),
      Matière: a.nom_matiere || a.nom_specialite || '',
      'Type de séance': a.type_seance || '',
      Statut: statutMeta(a).label,
      Motif: a.motif || '',
    }));
    rows.push({});
    rows.push({ Date: 'Total', Matière: stats.total, Statut: `${stats.justifiees} justifiée(s) / ${stats.non_justifiees} non justifiée(s)` });
    const csv = Papa.unparse(rows);
    downloadBlob(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' }), `mes_absences_${dateStr}.csv`);
  };
  const exportPDF = () => {
    const win = window.open('', '_blank');
    if (!win) return;
    const esc = (v) => String(v ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const body = filtered.map(a => {
      const m = statutMeta(a);
      return `<tr>
        <td>${esc(new Date(a.date_absence).toLocaleDateString('fr-FR'))}</td>
        <td>${esc(a.nom_matiere || a.nom_specialite || '')}</td>
        <td style="text-align:center">${esc(a.type_seance)}</td>
        <td style="text-align:center;font-weight:700;color:${m.fg}">${esc(m.label)}</td>
        <td>${esc(a.motif || '')}</td>
      </tr>`;
    }).join('');
    win.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Mes absences</title>
      <style>*{font-family:Arial,Helvetica,sans-serif}body{padding:28px;color:#1f2937}
      h1{font-size:20px;margin:0 0 4px;color:#1E3A8A}.sub{color:#6b7280;font-size:12px;margin-bottom:16px}
      .cards{display:flex;gap:12px;margin:14px 0 18px}.card{flex:1;border:1px solid #e5e7eb;border-radius:8px;padding:8px 12px}
      .card .lbl{font-size:11px;color:#6b7280}.card .val{font-size:18px;font-weight:800;color:#1E3A8A}
      table{width:100%;border-collapse:collapse;font-size:12px}th,td{border:1px solid #e5e7eb;padding:7px 9px;text-align:left}
      th{background:#f3f6fb;color:#374151}@media print{button{display:none}}</style></head><body>
      <h1>Mes Absences</h1>
      <div class="sub">Édité le ${new Date().toLocaleDateString('fr-FR')} — ${filtered.length} absence(s)</div>
      <div class="cards">
        <div class="card"><div class="lbl">Total</div><div class="val">${stats.total}</div></div>
        <div class="card"><div class="lbl">Justifiées</div><div class="val">${stats.justifiees}</div></div>
        <div class="card"><div class="lbl">En attente</div><div class="val">${stats.en_attente || 0}</div></div>
        <div class="card"><div class="lbl">Non justifiées</div><div class="val">${stats.non_justifiees}</div></div>
      </div>
      <table><thead><tr><th>Date</th><th>Matière</th><th style="text-align:center">Type</th><th style="text-align:center">Statut</th><th>Motif</th></tr></thead>
      <tbody>${body}</tbody></table>
      <script>window.onload=function(){window.print();}<\/script></body></html>`);
    win.document.close();
  };

  return (
    <Box sx={{ pb: 4 }}>

      {/* ── Header ── */}
      <Box sx={{ mb: 4, p: 3, borderRadius: 3, background: ui.paper, border: `1px solid ${ui.border}`,
        display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ width: 56, height: 56, borderRadius: 2, background: `${C.danger}12`,
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.8rem' }}>
            📋
          </Box>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 800, color: ui.title, mb: 0.3 }}>Mes Absences</Typography>
            <Typography variant="body2" sx={{ color: ui.textSub }}>
              Suivi par matière · justification soumise à validation de l'enseignant
            </Typography>
          </Box>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
          <Tooltip title="Exporter en CSV">
            <span>
              <IconButton onClick={exportCSV} disabled={stats.total === 0}
                sx={{ width: 44, height: 44, borderRadius: '14px', background: `${C.success}1A`, border: `2px solid ${C.success}40`, color: C.success,
                  transition: 'all 0.3s ease', '&:hover': { background: `${C.success}28`, transform: 'translateY(-2px)' },
                  '&:disabled': { background: '#F3F4F6', border: '2px solid #E5E7EB', color: ui.textMuted } }}>
                <FileDownload sx={{ fontSize: 20 }} />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Exporter en PDF">
            <span>
              <IconButton onClick={exportPDF} disabled={stats.total === 0}
                sx={{ width: 44, height: 44, borderRadius: '14px', background: `${C.danger}14`, border: `2px solid ${C.danger}40`, color: C.danger,
                  transition: 'all 0.3s ease', '&:hover': { background: `${C.danger}22`, transform: 'translateY(-2px)' },
                  '&:disabled': { background: '#F3F4F6', border: '2px solid #E5E7EB', color: ui.textMuted } }}>
                <PictureAsPdf sx={{ fontSize: 20 }} />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Retour au tableau de bord">
            <IconButton onClick={() => navigate('/dashboard/etudiant')}
              sx={{ width: 44, height: 44, borderRadius: '14px', background: '#F0F4FF', border: '2px solid #3B82F640', color: C.secondary,
                transition: 'all 0.3s ease', '&:hover': { background: '#3B82F620', transform: 'translateY(-2px)' } }}>
              <ArrowBack sx={{ fontSize: 20 }} />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      {flash && (
        <Alert severity={flash.severity} sx={{ mb: 3, borderRadius: 2, fontWeight: 600 }} onClose={() => setFlash(null)}>
          {flash.message}
        </Alert>
      )}

      {/* ── ALERTES : dépassement de la limite par matière ── */}
      {alertes.length > 0 && (
        <Alert severity="error" icon={<WarningAmber />} sx={{ mb: 3, borderRadius: 2.5, border: `1.5px solid ${C.danger}40` }}>
          <AlertTitle sx={{ fontWeight: 800 }}>
            Limite de {limite} absences dépassée dans {alertes.length} matière{alertes.length > 1 ? 's' : ''}
          </AlertTitle>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, mt: 0.5 }}>
            {alertes.map((al, i) => (
              <Typography key={i} sx={{ fontSize: '0.85rem' }}>
                • <b>{al.nom_matiere}</b> : {al.nb} absence(s) non justifiée(s) — vous devez les justifier auprès de votre enseignant.
              </Typography>
            ))}
          </Box>
        </Alert>
      )}

      {/* ── Stat cards ── */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={6} sm={3}>
          <StatBox icon="📋" label="Total absences" value={stats.total} color={C.danger}
            sub={stats.total === 0 ? 'Aucune absence' : undefined} />
        </Grid>
        <Grid item xs={6} sm={3}>
          <StatBox icon="✅" label="Justifiées" value={stats.justifiees} color={C.success}
            sub={stats.total > 0 ? `${tauxJust}% du total` : undefined} />
        </Grid>
        <Grid item xs={6} sm={3}>
          <StatBox icon="⏳" label="En attente" value={stats.en_attente || 0} color={C.warning}
            sub="À valider par l'enseignant" />
        </Grid>
        <Grid item xs={6} sm={3}>
          <StatBox icon="⚠️" label="Non justifiées" value={stats.non_justifiees} color={C.danger}
            sub={stats.total > 0 ? `${100 - tauxJust}% du total` : undefined} />
        </Grid>
      </Grid>

      {/* ── Récap par matière (avec barre / limite) ── */}
      {parMatiere.length > 0 && (
        <Card sx={{ borderRadius: 3, border: `1px solid ${ui.border}`, mb: 3 }}>
          <CardContent sx={{ p: 3 }}>
            <Typography sx={{ fontWeight: 800, color: ui.title, mb: 2, fontSize: '0.95rem' }}>
              📊 Absences par matière
            </Typography>
            <Grid container spacing={2}>
              {parMatiere.map((p, i) => {
                const ratio = Math.min(100, (p.non_justifiees / limite) * 100);
                const over = p.non_justifiees >= limite;
                const col = over ? C.danger : p.non_justifiees >= limite - 1 ? C.warning : C.success;
                return (
                  <Grid item xs={12} sm={6} md={4} key={i}>
                    <Box sx={{ p: 2, borderRadius: 2, border: `1.5px solid ${col}25`, background: `${col}06` }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1, gap: 1 }}>
                        <Typography sx={{ fontWeight: 700, fontSize: '0.82rem', color: ui.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {p.nom_matiere}
                        </Typography>
                        <Chip size="small" label={`${p.non_justifiees}/${limite}`}
                          sx={{ fontWeight: 800, fontSize: '0.72rem', background: `${col}18`, color: col }} />
                      </Box>
                      <LinearProgress variant="determinate" value={ratio}
                        sx={{ height: 7, borderRadius: 4, background: ui.track,
                          '& .MuiLinearProgress-bar': { background: col, borderRadius: 4 } }} />
                      <Typography sx={{ fontSize: '0.7rem', color: ui.textMuted, mt: 0.6 }}>
                        {p.total} absence(s) au total{over ? ' · limite dépassée' : ''}
                      </Typography>
                    </Box>
                  </Grid>
                );
              })}
            </Grid>
          </CardContent>
        </Card>
      )}

      {/* ── Contenu principal ── */}
      <Card sx={{ borderRadius: 3, border: `1px solid ${ui.border}` }}>
        <CardContent sx={{ p: 3 }}>

          {stats.total === 0 ? (
            <Box sx={{ py: 10, textAlign: 'center' }}>
              <Typography sx={{ fontSize: '4rem', mb: 2 }}>🎉</Typography>
              <Typography sx={{ fontWeight: 800, fontSize: '1.2rem', color: ui.title, mb: 1 }}>
                Félicitations ! Aucune absence enregistrée
              </Typography>
              <Typography sx={{ color: ui.textSub, fontSize: '0.95rem' }}>
                Votre assiduité est exemplaire. Continuez comme ça !
              </Typography>
            </Box>
          ) : (
            <>
              {/* ── Filtres ── */}
              <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap', alignItems: 'center' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.8 }}>
                  <FilterList sx={{ fontSize: 18, color: ui.textMuted }} />
                  <Typography sx={{ fontSize: '0.88rem', fontWeight: 700, color: ui.textSub }}>Filtrer :</Typography>
                </Box>

                {matieresPresentes.length > 1 && (
                  <TextField select size="small" label="Matière" sx={{ minWidth: 180 }}
                    value={filterMatiere} onChange={e => setFilterMatiere(e.target.value)}>
                    <MenuItem value="">Toutes</MenuItem>
                    {matieresPresentes.map(([id, nom]) => <MenuItem key={id} value={id}>{nom}</MenuItem>)}
                  </TextField>
                )}

                {types.length > 1 && (
                  <TextField select size="small" label="Type de séance" sx={{ minWidth: 150 }}
                    value={filterType} onChange={e => setFilterType(e.target.value)}>
                    <MenuItem value="">Tous</MenuItem>
                    {types.map(t => <MenuItem key={t} value={t}>{t}</MenuItem>)}
                  </TextField>
                )}

                <TextField select size="small" label="Statut" sx={{ minWidth: 170 }}
                  value={filterStatut} onChange={e => setFilterStatut(e.target.value)}>
                  <MenuItem value="">Tous</MenuItem>
                  <MenuItem value="justifiee">Justifiées</MenuItem>
                  <MenuItem value="en_attente">En attente</MenuItem>
                  <MenuItem value="non_justifiee">Non justifiées</MenuItem>
                  <MenuItem value="refusee">Refusées</MenuItem>
                </TextField>

                {(filterType || filterStatut || filterMatiere) && (
                  <Chip label="Réinitialiser" size="small" variant="outlined"
                    onClick={() => { setFilterType(''); setFilterStatut(''); setFilterMatiere(''); }}
                    sx={{ fontWeight: 700, cursor: 'pointer' }} />
                )}

                <Typography sx={{ ml: 'auto', fontSize: '0.82rem', color: ui.textMuted, fontWeight: 600 }}>
                  {filtered.length} résultat{filtered.length > 1 ? 's' : ''}
                </Typography>
              </Box>

              {filtered.length === 0 ? (
                <Box sx={{ py: 8, textAlign: 'center' }}>
                  <Typography sx={{ fontSize: '2.5rem', mb: 1 }}>🔍</Typography>
                  <Typography sx={{ fontWeight: 700, color: ui.text }}>Aucun résultat</Typography>
                  <Typography sx={{ color: ui.textMuted, fontSize: '0.88rem', mt: 0.5 }}>
                    Modifiez vos filtres pour voir plus de résultats
                  </Typography>
                </Box>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  {Object.entries(byMonth).map(([month, items]) => (
                    <Box key={month}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
                        <Typography sx={{ fontWeight: 800, fontSize: '0.9rem', color: ui.title, textTransform: 'capitalize' }}>
                          📅 {month}
                        </Typography>
                        <Chip label={`${items.length} absence${items.length > 1 ? 's' : ''}`}
                          size="small" sx={{ fontWeight: 700, fontSize: '0.72rem', background: '#EFF6FF', color: C.secondary }} />
                      </Box>

                      <Box sx={{ border: `1px solid ${ui.border}`, borderRadius: 2, overflow: 'hidden' }}>
                        {items.map((a, i) => {
                          const meta = statutMeta(a);
                          const dateStr = new Date(a.date_absence).toLocaleDateString('fr-FR', { weekday: 'long', day: '2-digit', month: 'long' });
                          const canRequest = meta.key === 'non_justifiee' || meta.key === 'refusee';
                          return (
                            <Box key={a.id_absence} sx={{
                              display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', px: 2.5, py: 2,
                              borderLeft: `4px solid ${meta.color}`,
                              background: i % 2 === 0 ? ui.paper : ui.rowAlt,
                              borderBottom: i < items.length - 1 ? `1px solid ${ui.divider}` : 'none',
                              '&:hover': { background: ui.hover },
                            }}>
                              {meta.key === 'justifiee'   ? <CheckCircle sx={{ color: meta.color, fontSize: 20 }} />
                               : meta.key === 'en_attente' ? <HourglassTop sx={{ color: meta.color, fontSize: 20 }} />
                               : <Cancel sx={{ color: meta.color, fontSize: 20 }} />}

                              <Typography sx={{ fontSize: '0.88rem', fontWeight: 700, minWidth: 155, color: meta.fg, textTransform: 'capitalize' }}>
                                {dateStr}
                              </Typography>

                              <Chip label={a.type_seance} size="small"
                                sx={{ fontWeight: 700, fontSize: '0.72rem', minWidth: 44, background: '#EEF2FF', color: C.primary }} />

                              <Box sx={{ flex: 1, minWidth: 160 }}>
                                <Typography sx={{ fontSize: '0.88rem', color: ui.text, fontWeight: 700 }}>
                                  {a.nom_matiere || a.nom_specialite || 'Matière'}
                                </Typography>
                                {a.motif && (
                                  <Typography sx={{ fontSize: '0.74rem', color: ui.textMuted, fontStyle: 'italic' }}>
                                    Motif : {a.motif}
                                  </Typography>
                                )}
                              </Box>

                              <Chip
                                icon={meta.key === 'justifiee' ? <CheckCircle sx={{ fontSize: '14px !important' }} />
                                  : meta.key === 'en_attente' ? <HourglassTop sx={{ fontSize: '14px !important' }} />
                                  : <GppMaybe sx={{ fontSize: '14px !important' }} />}
                                label={meta.label} size="small"
                                sx={{ fontWeight: 700, fontSize: '0.74rem', background: meta.bg, color: meta.fg,
                                  '& .MuiChip-icon': { color: 'inherit' } }} />

                              {canRequest && (
                                <Button size="small" variant="outlined"
                                  onClick={() => openJustify(a)}
                                  sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '8px', fontSize: '0.74rem',
                                    borderColor: `${C.secondary}60`, color: C.secondary,
                                    '&:hover': { borderColor: C.secondary, background: `${C.secondary}10` } }}>
                                  {meta.key === 'refusee' ? 'Renvoyer un justificatif' : 'Justifier'}
                                </Button>
                              )}
                            </Box>
                          );
                        })}
                      </Box>
                    </Box>
                  ))}
                </Box>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* ── Dialog : Demander une justification ── */}
      <Dialog open={Boolean(justifyAbs)} onClose={closeJustify} maxWidth="xs" fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 800, color: ui.title, pb: 1 }}>📝 Justifier une absence</DialogTitle>
        <DialogContent>
          <Alert severity="info" sx={{ mb: 2, borderRadius: 2, fontSize: '0.82rem' }}>
            Votre demande sera transmise à l'enseignant. L'absence reste <b>« en attente »</b> jusqu'à sa validation.
          </Alert>
          {justifyAbs && (
            <Typography sx={{ fontSize: '0.85rem', color: ui.text, mb: 2 }}>
              <b>{justifyAbs.nom_matiere || justifyAbs.nom_specialite}</b> — {new Date(justifyAbs.date_absence).toLocaleDateString('fr-FR')} ({justifyAbs.type_seance})
            </Typography>
          )}
          <TextField label="Motif" fullWidth multiline rows={3}
            placeholder="Ex. : certificat médical, raison familiale, convocation administrative…"
            value={justifyMotif} onChange={e => setJustifyMotif(e.target.value)} sx={{ mb: 2 }} />

          {/* Justificatif (scan / photo / PDF) */}
          <Typography sx={{ fontSize: '0.8rem', fontWeight: 700, color: ui.textSub, mb: 1 }}>
            Pièce justificative (certificat) — optionnel
          </Typography>
          {justifyFile ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, p: 1.2, borderRadius: 2,
              border: `1.5px solid ${C.success}40`, background: `${C.success}0D` }}>
              <Description sx={{ color: C.success }} />
              <Typography sx={{ flex: 1, fontSize: '0.82rem', fontWeight: 600, color: ui.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {justifyFile.nom}
              </Typography>
              <IconButton size="small" onClick={() => setJustifyFile(null)} sx={{ color: ui.textMuted, '&:hover': { color: C.danger } }}>
                <Close sx={{ fontSize: 18 }} />
              </IconButton>
            </Box>
          ) : (
            <Button component="label" variant="outlined" startIcon={<UploadFile />} fullWidth
              sx={{ textTransform: 'none', fontWeight: 600, borderRadius: 2, borderStyle: 'dashed',
                borderColor: '#CBD5E1', color: ui.textSub, py: 1.2,
                '&:hover': { borderColor: C.secondary, color: C.secondary, background: `${C.secondary}08` } }}>
              Scanner / importer un certificat (image ou PDF, max 5 Mo)
              <input type="file" hidden accept="image/*,application/pdf" capture="environment" onChange={handleCertificat} />
            </Button>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
          <Button onClick={closeJustify} sx={{ textTransform: 'none', fontWeight: 700, color: ui.textSub }}>
            Annuler
          </Button>
          <Button variant="contained" onClick={submitJustification} disabled={justifyLoading || !justifyMotif.trim()}
            startIcon={justifyLoading ? <CircularProgress size={16} color="inherit" /> : <GppMaybe />}
            sx={{ textTransform: 'none', fontWeight: 700, borderRadius: '10px', background: C.secondary, '&:hover': { background: '#2563EB' } }}>
            Envoyer la demande
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
