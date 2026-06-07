import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Card, CardContent, Typography, Chip, Button,
  TextField, MenuItem, CircularProgress, Avatar,
  Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Collapse, IconButton, Tooltip,
  LinearProgress, Grid,
} from '@mui/material';
import {
  ExpandMore, ExpandLess, ArrowBack,
  TrendingUp, TrendingDown, TrendingFlat, Refresh,
  FileDownload, PictureAsPdf, FilterList,
} from '@mui/icons-material';
import api from '../services/api';

const C = {
  primary:   '#1A3A6B',
  secondary: '#4D9FFF',
  success:   '#06D6A0',
  warning:   '#FF6B35',
  danger:    '#EF4444',
  purple:    '#7B2CBF',
};

const NIVEAU_COLORS = {
  L1: { bg: '#EFF6FF', border: '#BFDBFE', text: '#1D4ED8' },
  L2: { bg: '#F0FDF4', border: '#BBF7D0', text: '#15803D' },
  L3: { bg: '#FDF4FF', border: '#E9D5FF', text: '#7E22CE' },
};

// Correspondance niveau → semestres
const NIVEAU_TO_SEMESTRES = { L1: [1, 2], L2: [3, 4], L3: [5, 6] };

const SEM_LABELS = { 1:'S1',2:'S2',3:'S3',4:'S4',5:'S5',6:'S6' };

function MoyenneChip({ moy }) {
  if (moy === null || moy === undefined) return <Chip label="—" size="small" sx={{ color: '#9CA3AF' }} />;
  const color = moy >= 16 ? C.success : moy >= 12 ? C.secondary : moy >= 10 ? C.warning : C.danger;
  return (
    <Chip label={`${parseFloat(moy).toFixed(2)}/20`} size="small"
      sx={{ fontWeight: 700, background: `${color}15`, color, border: `1px solid ${color}30`, fontSize: '0.78rem' }} />
  );
}

function TrendIcon({ val }) {
  if (val === null || val === undefined) return null;
  if (val > 0.5)  return <TrendingUp  sx={{ color: C.success, fontSize: 18 }} />;
  if (val < -0.5) return <TrendingDown sx={{ color: C.danger,  fontSize: 18 }} />;
  return <TrendingFlat sx={{ color: C.warning, fontSize: 18 }} />;
}

function SemCard({ sem }) {
  const [open, setOpen] = useState(false);
  const nc = NIVEAU_COLORS[sem.niveau] || NIVEAU_COLORS.L1;
  const moy = sem.moyenne !== null ? parseFloat(sem.moyenne) : null;
  const barColor = moy >= 10 ? C.success : C.danger;

  return (
    <Box sx={{ border: `1px solid ${nc.border}`, borderRadius: 2, overflow: 'hidden', mb: 1 }}>
      <Box onClick={() => setOpen(o => !o)} sx={{
        display: 'flex', alignItems: 'center', gap: 2, px: 2, py: 1.5,
        background: nc.bg, cursor: 'pointer', '&:hover': { opacity: 0.9 },
      }}>
        <Chip label={`${sem.niveau} · ${SEM_LABELS[sem.semestre]}`} size="small"
          sx={{ fontWeight: 800, background: nc.border, color: nc.text, minWidth: 64 }} />
        <Typography sx={{ fontSize: '0.8rem', color: '#6B7280', flex: 1 }}>{sem.annee_academique}</Typography>
        <MoyenneChip moy={moy} />
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography sx={{ fontSize: '0.75rem', color: '#9CA3AF' }}>
            {sem.nb_absences} abs · {sem.nb_matieres_validees}/{sem.nb_matieres_total} mat. validées
          </Typography>
        </Box>
        <Chip label={sem.statut} size="small"
          sx={{ fontWeight: 700, fontSize: '0.7rem',
            background: sem.statut === 'Admis' ? '#D1FAE5' : '#FEE2E2',
            color: sem.statut === 'Admis' ? '#065F46' : '#991B1B' }} />
        {open ? <ExpandLess sx={{ color: '#9CA3AF', fontSize: 18 }} /> : <ExpandMore sx={{ color: '#9CA3AF', fontSize: 18 }} />}
      </Box>

      <LinearProgress variant="determinate" value={moy !== null ? (moy / 20) * 100 : 0}
        sx={{ height: 3, backgroundColor: '#E5E7EB',
          '& .MuiLinearProgress-bar': { backgroundColor: barColor } }} />

      <Collapse in={open}>
        <Box sx={{ px: 2, py: 1.5, background: '#FAFAFA' }}>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  {['Matière','Coef','DS','TP','Examen','Finale','Abs','Validé'].map(h => (
                    <TableCell key={h} sx={{ fontWeight: 700, fontSize: '0.72rem', color: '#6B7280', py: 0.5 }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {sem.matieres.map((m, i) => (
                  <TableRow key={i} sx={{ '&:hover': { background: '#F0F4FF' } }}>
                    <TableCell sx={{ fontSize: '0.78rem', fontWeight: 600, color: C.primary, py: 0.8 }}>
                      {m.nom_matiere}
                    </TableCell>
                    <TableCell sx={{ fontSize: '0.75rem', color: '#6B7280', py: 0.8 }}>{m.coefficient}</TableCell>
                    <TableCell sx={{ fontSize: '0.75rem', py: 0.8 }}>{m.note_ds ?? '—'}</TableCell>
                    <TableCell sx={{ fontSize: '0.75rem', py: 0.8 }}>{m.note_tp ?? '—'}</TableCell>
                    <TableCell sx={{ fontSize: '0.75rem', py: 0.8 }}>{m.note_examen ?? '—'}</TableCell>
                    <TableCell sx={{ py: 0.8 }}>
                      <MoyenneChip moy={m.note_finale} />
                    </TableCell>
                    <TableCell sx={{ fontSize: '0.75rem', py: 0.8 }}>{m.nb_absences_matiere}</TableCell>
                    <TableCell sx={{ py: 0.8 }}>
                      <Chip label={m.valide ? '✓' : '✗'} size="small"
                        sx={{ fontWeight: 700, fontSize: '0.7rem', height: 20,
                          background: m.valide ? '#D1FAE5' : '#FEE2E2',
                          color: m.valide ? '#065F46' : '#991B1B' }} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      </Collapse>
    </Box>
  );
}

// KPI card — style admin (barre colorée en haut)
function StatCard({ icon, value, label, color, sub }) {
  return (
    <Card sx={{
      borderRadius: '20px', background: '#fff',
      border: '1.5px solid #EAF4FF',
      boxShadow: '0 2px 16px rgba(77,159,255,0.06)',
      position: 'relative', overflow: 'hidden',
      transition: 'all 0.25s ease',
      '&::before': {
        content: '""', position: 'absolute',
        top: 0, left: 0, right: 0, height: '5px',
        background: color, borderRadius: '20px 20px 0 0',
      },
      '&:hover': { transform: 'translateY(-4px)', boxShadow: `0 8px 28px ${color}20` },
    }}>
      <CardContent sx={{ p: 2.5, pt: 3 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
          <Typography sx={{ color: '#8A9BB0', fontSize: '0.72rem', fontWeight: 700,
            textTransform: 'uppercase', letterSpacing: '1.2px', maxWidth: '65%', lineHeight: 1.4 }}>
            {label}
          </Typography>
          <Box sx={{ width: 44, height: 44, borderRadius: '12px', background: `${color}12`,
            border: `1.5px solid ${color}25`, display: 'flex', alignItems: 'center',
            justifyContent: 'center', fontSize: '1.3rem', flexShrink: 0 }}>
            {icon}
          </Box>
        </Box>
        <Typography sx={{ fontWeight: 900, fontSize: '2rem', color: '#1A3A6B', letterSpacing: '-1px', lineHeight: 1 }}>
          {value}
        </Typography>
        {sub && (
          <Typography sx={{ fontSize: '0.72rem', color: '#9CA3AF', mt: 0.5, fontWeight: 500 }}>
            {sub}
          </Typography>
        )}
      </CardContent>
    </Card>
  );
}

export default function EnseignantHistorique() {
  const navigate = useNavigate();
  const [specialites, setSpecialites]       = useState([]);
  const [selectedSpec, setSelectedSpec]     = useState('');
  const [students, setStudents]             = useState([]);
  const [loading, setLoading]               = useState(false);
  const [expandedStu, setExpandedStu]       = useState(null);
  const [searchTerm, setSearchTerm]         = useState('');
  const [filterNiveau, setFilterNiveau]     = useState('');
  const [filterAnnee, setFilterAnnee]       = useState('');
  const [filterSemestre, setFilterSemestre] = useState('');
  const [filterStatut, setFilterStatut]     = useState('');
  const [filterGroupe, setFilterGroupe]     = useState('');
  const [sortBy, setSortBy]                 = useState('moy');
  // Filtres réellement appliqués (validés via le bouton « Charger »)
  const EMPTY_APPLIED = { niveau: '', annee: '', semestre: '', statut: '', groupe: '', search: '', sort: 'moy' };
  const [appliedFilters, setAppliedFilters] = useState(EMPTY_APPLIED);

  useEffect(() => {
    api.get('/enseignant/dashboard/filters')
      .then(r => {
        const m = r.data.data?.matieres || [];
        setSpecialites(m);
        if (m.length > 0) setSelectedSpec(m[0].id_specialite);
      })
      .catch(console.error);
  }, []);

  const loadHistorique = useCallback(async (specId) => {
    if (!specId) return;
    setLoading(true);
    setStudents([]);
    try {
      const r = await api.get(`/ml/historique?id_specialite=${specId}`);
      const rows = r.data.data || [];

      const map = {};
      for (const row of rows) {
        const key = row.numero_utilisateur;
        if (!map[key]) {
          map[key] = {
            id: key, nom: row.nom, prenom: row.prenom,
            specialite: row.nom_specialite, groupe: row.groupe || '—', semestres: [],
          };
        }
        map[key].semestres.push(row);
      }

      const list = Object.values(map).map(stu => {
        const moys = stu.semestres
          .map(s => s.moyenne !== null ? parseFloat(s.moyenne) : null)
          .filter(v => v !== null);
        const avg        = moys.length > 0 ? parseFloat((moys.reduce((a, b) => a + b, 0) / moys.length).toFixed(2)) : null;
        const absTotal   = stu.semestres.reduce((a, s) => a + (s.nb_absences || 0), 0);
        const creditsTotal = stu.semestres.reduce((a, s) => a + parseFloat(s.credits_valides || 0), 0);

        const moyByNiv = { L1: [], L2: [], L3: [] };
        for (const s of stu.semestres) {
          if (s.moyenne !== null) moyByNiv[s.niveau]?.push(parseFloat(s.moyenne));
        }
        const nivAvg = niv => moyByNiv[niv].length > 0
          ? moyByNiv[niv].reduce((a, b) => a + b, 0) / moyByNiv[niv].length : null;
        const l1 = nivAvg('L1'), l2 = nivAvg('L2'), l3 = nivAvg('L3');
        const trend = l1 !== null && l3 !== null ? parseFloat((l3 - l1).toFixed(2)) : null;

        return { ...stu, moyenneGlobale: avg, absTotal, creditsTotal: parseFloat(creditsTotal.toFixed(1)), trend, l1, l2, l3 };
      });

      setStudents(list.sort((a, b) => (b.moyenneGlobale || 0) - (a.moyenneGlobale || 0)));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadHistorique(selectedSpec); }, [selectedSpec, loadHistorique]);

  const handleExportCSV = () => {
    const specName = specialites.find(s => String(s.id_specialite) === String(selectedSpec))?.nom_specialite || `spec${selectedSpec}`;
    const header = ['Nom', 'Prénom', 'Groupe', 'Niveau', 'Année académique', 'Semestre', 'Moyenne', 'Absences', 'Matières validées', 'Crédits', 'Statut'];
    const rows = filtered.flatMap(stu =>
      stu.semestres.map(sem => [
        stu.nom, stu.prenom, stu.groupe || '—',
        sem.niveau, sem.annee_academique, `S${sem.semestre}`,
        sem.moyenne ?? '', sem.nb_absences,
        `${sem.nb_matieres_validees}/${sem.nb_matieres_total}`,
        sem.credits_valides, sem.statut,
      ])
    );
    const csv = [header, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url;
    a.download = `historique_${specName.replace(/\s+/g, '_')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPDF = () => {
    const specName = specialites.find(s => String(s.id_specialite) === String(selectedSpec))?.nom_specialite || '';
    const rows = filtered.flatMap(stu =>
      stu.semestres.map(sem => `<tr>
        <td>${stu.nom} ${stu.prenom}</td><td>${sem.niveau}</td><td>${sem.annee_academique}</td>
        <td>S${sem.semestre}</td><td>${sem.moyenne ?? '—'}</td><td>${sem.nb_absences}</td>
        <td>${sem.nb_matieres_validees}/${sem.nb_matieres_total}</td><td>${sem.credits_valides}</td><td>${sem.statut}</td>
      </tr>`)
    ).join('');
    const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Historique — ${specName}</title>
      <style>body{font-family:Arial,sans-serif;font-size:12px;margin:20px;}h2{color:#1A3A6B;}
      table{width:100%;border-collapse:collapse;}th{background:#EAF4FF;color:#1A3A6B;font-weight:700;padding:6px 8px;border:1px solid #BFDBFE;font-size:11px;}
      td{padding:5px 8px;border:1px solid #E5E7EB;font-size:11px;}tr:nth-child(even)td{background:#F9FAFB;}</style></head>
      <body><h2>Historique académique — ${specName}</h2>
      <p style="color:#6B7280;font-size:11px;">Exporté le ${new Date().toLocaleDateString('fr-FR')} · ${filtered.length} étudiants</p>
      <table><thead><tr><th>Étudiant</th><th>Niveau</th><th>Année</th><th>Semestre</th><th>Moyenne</th><th>Absences</th><th>Mat. validées</th><th>Crédits</th><th>Statut</th></tr></thead>
      <tbody>${rows}</tbody></table>
      <script>window.onload=()=>{window.print();}<\/script></body></html>`;
    const win = window.open('', '_blank');
    win.document.write(html);
    win.document.close();
  };

  // Computed stats from full loaded data (not filtered by name/niveau)
  const stats = useMemo(() => {
    if (!students.length) return null;
    const withMoy = students.filter(s => s.moyenneGlobale !== null);
    const avg = withMoy.length
      ? withMoy.reduce((a, b) => a + b.moyenneGlobale, 0) / withMoy.length
      : 0;
    const admis   = withMoy.filter(s => s.moyenneGlobale >= 10).length;
    const risque  = withMoy.filter(s => s.moyenneGlobale < 10).length;
    const critique = withMoy.filter(s => s.moyenneGlobale < 7).length;
    const tauxReussite = withMoy.length ? Math.round(admis / withMoy.length * 100) : 0;
    const totalSem = students.reduce((a, s) => a + s.semestres.length, 0);

    return {
      total: students.length,
      moyenne: Math.round(avg * 100) / 100,
      taux_reussite: tauxReussite,
      nb_risque: risque,
      nb_critique: critique,
      total_semestres: totalSem,
    };
  }, [students]);

  // Années disponibles dans les données
  const anneesDispos = useMemo(() =>
    [...new Set(students.flatMap(s => s.semestres.map(sem => sem.annee_academique)))].sort().reverse()
  , [students]);

  // Groupes disponibles
  const groupesDispos = useMemo(() =>
    [...new Set(students.map(s => s.groupe).filter(g => g && g !== '—'))].sort()
  , [students]);

  // Semestres disponibles selon le niveau sélectionné
  const semestresDispos = filterNiveau
    ? (NIVEAU_TO_SEMESTRES[filterNiveau] || [])
    : [1, 2, 3, 4, 5, 6];

  // Appliquer les filtres saisis (déclenché par le bouton « Charger »)
  const handleApplyFilters = () => {
    setAppliedFilters({
      niveau: filterNiveau, annee: filterAnnee, semestre: filterSemestre,
      statut: filterStatut, groupe: filterGroupe, search: searchTerm, sort: sortBy,
    });
    setExpandedStu(null);
  };

  // Y a-t-il des filtres saisis non encore appliqués ?
  const filtersDirty =
    appliedFilters.niveau !== filterNiveau || appliedFilters.annee !== filterAnnee ||
    appliedFilters.semestre !== filterSemestre || appliedFilters.statut !== filterStatut ||
    appliedFilters.groupe !== filterGroupe || appliedFilters.search !== searchTerm ||
    appliedFilters.sort !== sortBy;

  // Filtered + sorted student list (selon les filtres APPLIQUÉS)
  const filtered = useMemo(() => {
    const { niveau, annee, semestre, statut, groupe, search, sort } = appliedFilters;
    let list = students.filter(s => {
      const matchSearch   = !search   || `${s.nom} ${s.prenom}`.toLowerCase().includes(search.toLowerCase());
      const matchNiveau   = !niveau   || s.semestres.some(sem => sem.niveau === niveau);
      const matchAnnee    = !annee    || s.semestres.some(sem => sem.annee_academique === annee);
      const matchSemestre = !semestre || s.semestres.some(sem => String(sem.semestre) === semestre);
      const matchStatut   = !statut   || s.semestres.some(sem => sem.statut === statut);
      const matchGroupe   = !groupe   || s.groupe === groupe;
      return matchSearch && matchNiveau && matchAnnee && matchSemestre && matchStatut && matchGroupe;
    });
    switch (sort) {
      case 'trend': return [...list].sort((a, b) => (b.trend ?? -99) - (a.trend ?? -99));
      case 'abs':   return [...list].sort((a, b) => (b.absTotal || 0) - (a.absTotal || 0));
      case 'name':  return [...list].sort((a, b) => a.nom.localeCompare(b.nom));
      default:      return [...list].sort((a, b) => (b.moyenneGlobale || 0) - (a.moyenneGlobale || 0));
    }
  }, [students, appliedFilters]);

  return (
    <Box sx={{ pb: 4 }}>
      {/* Header */}
      <Box sx={{ mb: 3, p: 3, borderRadius: 3, background: 'linear-gradient(135deg, #EAF4FF 0%, #F8FBFF 100%)', border: '1px solid #E5E7EB', boxShadow: '0 2px 16px rgba(77,159,255,0.08)',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ width: 52, height: 52, borderRadius: 2, background: `${C.purple}15`,
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.6rem' }}>
            🎓
          </Box>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 800, color: C.primary }}>
              Historique académique L1 / L2 / L3
            </Typography>
            <Typography variant="body2" sx={{ color: '#6B7280' }}>
              Notes et absences par semestre — données pour la prédiction ML
            </Typography>
          </Box>
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
          <Tooltip title="Rafraîchir les données">
            <span>
              <IconButton onClick={() => loadHistorique(selectedSpec)} disabled={loading}
                sx={{ borderRadius: '14px', background: '#F0F4FF', border: '2px solid #3B82F640', color: C.secondary }}>
                <Refresh sx={{ fontSize: 20 }} />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Exporter en CSV">
            <span>
              <IconButton onClick={handleExportCSV} disabled={!selectedSpec || filtered.length === 0}
                sx={{
                  borderRadius: '14px', background: `${C.success}15`,
                  border: `2px solid ${C.success}40`, color: C.success,
                  '&:hover': { background: `${C.success}25`, transform: 'translateY(-2px)' },
                  '&:disabled': { background: '#F3F4F6', border: '2px solid #E5E7EB', color: '#D1D5DB' },
                  transition: 'all 0.2s',
                }}>
                <FileDownload sx={{ fontSize: 20 }} />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Exporter en PDF">
            <span>
              <IconButton onClick={handleExportPDF} disabled={!selectedSpec || filtered.length === 0}
                sx={{
                  borderRadius: '14px', background: `${C.danger}15`,
                  border: `2px solid ${C.danger}40`, color: C.danger,
                  '&:hover': { background: `${C.danger}25`, transform: 'translateY(-2px)' },
                  '&:disabled': { background: '#F3F4F6', border: '2px solid #E5E7EB', color: '#D1D5DB' },
                  transition: 'all 0.2s',
                }}>
                <PictureAsPdf sx={{ fontSize: 20 }} />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Retour au tableau de bord">
            <IconButton onClick={() => navigate('/dashboard/enseignant')}
              sx={{ borderRadius: '14px', background: '#F0F4FF', border: '2px solid #3B82F640', color: C.secondary }}>
              <ArrowBack sx={{ fontSize: 20 }} />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      {/* KPI archive */}
      {stats && !loading && (
        <Grid container spacing={2} sx={{ mb: 3 }}>
          <Grid item xs={6} sm={3}>
            <StatCard
              icon="🗂️"
              value={stats.total_semestres}
              label="Semestres archivés"
              color={C.secondary}
              sub={`${stats.total} étudiant(s) · ${anneesDispos.length} année(s)`}
            />
          </Grid>
          <Grid item xs={6} sm={3}>
            <StatCard
              icon="📊"
              value={`${stats.moyenne}/20`}
              label="Moyenne générale L1→L3"
              color={C.primary}
              sub="Moyenne sur tous les semestres"
            />
          </Grid>
          <Grid item xs={6} sm={3}>
            <StatCard
              icon="✅"
              value={`${stats.taux_reussite}%`}
              label="Taux de réussite global"
              color={C.success}
              sub={`${stats.total - stats.nb_risque} admis / ${stats.total}`}
            />
          </Grid>
          <Grid item xs={6} sm={3}>
            <StatCard
              icon="📉"
              value={stats.nb_critique}
              label="Dossiers critiques"
              color={C.danger}
              sub="Moyenne < 7/20 sur au moins un semestre"
            />
          </Grid>
        </Grid>
      )}

      {/* Filters */}
      <Box sx={{ mb: 3, p: 2.5, borderRadius: '14px', background: '#F8FAFF', border: '1.5px solid #E0E7FF' }}>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
          <TextField select size="small" label="Spécialité" sx={{ minWidth: 240 }}
            value={selectedSpec}
            onChange={e => { setSelectedSpec(e.target.value); setExpandedStu(null); setFilterNiveau(''); setFilterAnnee(''); setFilterSemestre(''); setFilterStatut(''); setFilterGroupe(''); setSearchTerm(''); setSortBy('moy'); setAppliedFilters(EMPTY_APPLIED); }}>
            {specialites.map(m => (
              <MenuItem key={m.id_specialite} value={m.id_specialite}>{m.nom_specialite}</MenuItem>
            ))}
          </TextField>
          <TextField select size="small" label="Niveau" sx={{ minWidth: 110 }}
            value={filterNiveau}
            onChange={e => {
              const niv = e.target.value;
              setFilterNiveau(niv);
              setExpandedStu(null);
              // Reset semestre si hors du nouveau niveau
              if (niv && filterSemestre) {
                const sems = NIVEAU_TO_SEMESTRES[niv] || [];
                if (!sems.includes(parseInt(filterSemestre))) setFilterSemestre('');
              }
            }}>
            <MenuItem value="">Tous</MenuItem>
            {['L1', 'L2', 'L3'].map(n => <MenuItem key={n} value={n}>{n}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="Année" sx={{ minWidth: 140 }}
            value={filterAnnee} onChange={e => { setFilterAnnee(e.target.value); setExpandedStu(null); }}>
            <MenuItem value="">Toutes</MenuItem>
            {anneesDispos.map(a => <MenuItem key={a} value={a}>{a}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="Semestre"
            sx={{ minWidth: 130 }}
            value={filterSemestre}
            disabled={semestresDispos.length === 0}
            onChange={e => { setFilterSemestre(e.target.value); setExpandedStu(null); }}>
            <MenuItem value="">
              {filterNiveau ? 'Les 2 semestres' : 'Tous'}
            </MenuItem>
            {semestresDispos.map((s, i) => (
              <MenuItem key={s} value={String(s)}>
                {filterNiveau
                  ? `Semestre ${i + 1} (S${s})`
                  : `S${s}`}
              </MenuItem>
            ))}
          </TextField>
          <TextField select size="small" label="Statut" sx={{ minWidth: 130 }}
            value={filterStatut} onChange={e => { setFilterStatut(e.target.value); setExpandedStu(null); }}>
            <MenuItem value="">Tous</MenuItem>
            <MenuItem value="Admis">Admis</MenuItem>
            <MenuItem value="Ajourné">Ajourné</MenuItem>
          </TextField>
          <TextField select size="small" label="Groupe" sx={{ minWidth: 120 }}
            value={filterGroupe} onChange={e => { setFilterGroupe(e.target.value); setExpandedStu(null); }}>
            <MenuItem value="">Tous</MenuItem>
            {groupesDispos.map(g => <MenuItem key={g} value={g}>{g}</MenuItem>)}
          </TextField>
          <TextField size="small" label="Rechercher" sx={{ minWidth: 200 }}
            value={searchTerm} onChange={e => setSearchTerm(e.target.value)}
            placeholder="Nom ou prénom..." />
          <TextField select size="small" label="Trier par" sx={{ minWidth: 150 }}
            value={sortBy} onChange={e => setSortBy(e.target.value)}>
            <MenuItem value="moy">Moyenne ↓</MenuItem>
            <MenuItem value="trend">Tendance ↓</MenuItem>
            <MenuItem value="abs">Absences ↓</MenuItem>
            <MenuItem value="name">Nom A→Z</MenuItem>
          </TextField>
          <Button
            variant="contained"
            onClick={handleApplyFilters}
            disabled={loading || students.length === 0}
            startIcon={<FilterList sx={{ fontSize: 18 }} />}
            sx={{
              borderRadius: '12px', textTransform: 'none', fontWeight: 700, px: 2.5, height: 40,
              background: 'linear-gradient(135deg, #1A3A6B 0%, #4D9FFF 100%)',
              boxShadow: filtersDirty ? '0 3px 14px rgba(26,58,107,0.45)' : '0 3px 12px rgba(26,58,107,0.25)',
              ...(filtersDirty && { animation: 'none' }),
              '&:hover': { boxShadow: '0 5px 18px rgba(26,58,107,0.4)', transform: 'translateY(-1px)' },
              '&:disabled': { background: '#E5E7EB', color: '#9CA3AF', boxShadow: 'none' },
              transition: 'all 0.2s',
            }}
          >
            {filtersDirty ? 'Charger le filtrage' : 'Charger'}
          </Button>
          {(filterNiveau || filterAnnee || filterSemestre || filterStatut || filterGroupe || searchTerm || sortBy !== 'moy') && (
            <Button size="small" variant="text"
              onClick={() => {
                setFilterNiveau(''); setFilterAnnee(''); setFilterSemestre('');
                setFilterStatut(''); setFilterGroupe(''); setSearchTerm(''); setSortBy('moy');
                setAppliedFilters(EMPTY_APPLIED); setExpandedStu(null);
              }}
              sx={{ textTransform: 'none', fontSize: '0.78rem', color: C.danger, fontWeight: 700 }}>
              Réinitialiser
            </Button>
          )}
          {loading && <CircularProgress size={22} sx={{ color: C.purple, ml: 'auto' }} />}
        </Box>
        {!loading && students.length > 0 && (
          <Box sx={{ display: 'flex', gap: 1, mt: 1.5, flexWrap: 'wrap' }}>
            <Chip label={`${filtered.length} / ${students.length} étudiants`} size="small"
              sx={{ fontWeight: 700, background: '#EFF6FF', color: C.primary }} />
            <Chip label={`${stats?.total_semestres ?? 0} semestres`} size="small"
              sx={{ fontWeight: 700, background: `${C.purple}15`, color: C.purple }} />
            {stats?.nb_critique > 0 && (
              <Chip label={`${stats.nb_critique} critiques`} size="small"
                sx={{ fontWeight: 700, background: '#FEE2E2', color: '#991B1B' }} />
            )}
          </Box>
        )}
      </Box>

      {/* Student list */}
      {filtered.map(stu => {
        const isExpanded = expandedStu === stu.id;
        const activeNiveau = appliedFilters.niveau;
        const displayedSemestres = activeNiveau
          ? stu.semestres.filter(s => s.niveau === activeNiveau)
          : stu.semestres;

        return (
          <Card key={stu.id} sx={{ mb: 2, borderRadius: 3, border: '1px solid #E5E7EB',
            boxShadow: isExpanded ? '0 4px 20px #3B82F620' : 'none', transition: 'box-shadow 0.2s' }}>
            {/* Student header row */}
            <Box onClick={() => setExpandedStu(isExpanded ? null : stu.id)}
              sx={{ display: 'flex', alignItems: 'center', gap: 2, px: 3, py: 2,
                cursor: 'pointer', '&:hover': { background: '#FAFAFA' } }}>
              <Avatar sx={{ background: '#EFF6FF', color: C.primary, fontWeight: 800, width: 44, height: 44, fontSize: '0.9rem' }}>
                {stu.nom[0]}{stu.prenom[0]}
              </Avatar>
              <Box sx={{ flex: 1 }}>
                <Typography sx={{ fontWeight: 800, color: C.primary, fontSize: '0.95rem' }}>
                  {stu.nom} {stu.prenom}
                </Typography>
                <Typography component="div" sx={{ fontSize: '0.72rem', color: '#9CA3AF', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 0.5 }}>
                  {stu.groupe && stu.groupe !== '—' && (
                    <Chip label={stu.groupe} size="small"
                      sx={{ height: 16, fontSize: '0.62rem', fontWeight: 700,
                        background: '#EAF4FF', color: C.primary, border: `1px solid ${C.primary}20` }} />
                  )}
                  <span>
                    {stu.semestres.length} semestre{stu.semestres.length > 1 ? 's' : ''}
                    {activeNiveau && displayedSemestres.length !== stu.semestres.length
                      ? ` · ${displayedSemestres.length} en ${activeNiveau}` : ''}
                  </span>
                </Typography>
              </Box>

              {/* L1 / L2 / L3 averages */}
              <Grid container spacing={1} sx={{ maxWidth: 340 }}>
                {[['L1', stu.l1], ['L2', stu.l2], ['L3', stu.l3]].map(([lbl, val]) => (
                  <Grid item xs={4} key={lbl}>
                    <Box sx={{ textAlign: 'center' }}>
                      <Typography sx={{ fontSize: '0.65rem', fontWeight: 700,
                        color: activeNiveau === lbl ? C.purple : '#9CA3AF', mb: 0.2 }}>{lbl}</Typography>
                      <MoyenneChip moy={val} />
                    </Box>
                  </Grid>
                ))}
              </Grid>

              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, ml: 1 }}>
                <TrendIcon val={stu.trend} />
                {stu.trend !== null && (
                  <Typography sx={{ fontSize: '0.78rem', fontWeight: 700,
                    color: stu.trend > 0 ? C.success : stu.trend < 0 ? C.danger : C.warning }}>
                    {stu.trend > 0 ? '+' : ''}{stu.trend}
                  </Typography>
                )}
              </Box>

              <Box sx={{ display: 'flex', gap: 1 }}>
                <Chip label={`${stu.absTotal} abs`} size="small"
                  sx={{ fontWeight: 700, fontSize: '0.72rem',
                    background: stu.absTotal > 15 ? '#FEE2E2' : stu.absTotal > 8 ? '#FEF3C7' : '#D1FAE5',
                    color: stu.absTotal > 15 ? '#991B1B' : stu.absTotal > 8 ? '#92400E' : '#065F46' }} />
                <Chip label={`${stu.creditsTotal} cr.`} size="small"
                  sx={{ fontWeight: 700, fontSize: '0.72rem', background: '#EDE9FE', color: C.purple }} />
              </Box>

              {isExpanded ? <ExpandLess sx={{ color: '#9CA3AF' }} /> : <ExpandMore sx={{ color: '#9CA3AF' }} />}
            </Box>

            {/* Expanded semestres — filtered by niveau if active */}
            <Collapse in={isExpanded}>
              <CardContent sx={{ px: 3, pt: 0, pb: 2 }}>
                {activeNiveau && displayedSemestres.length === 0 ? (
                  <Typography sx={{ py: 2, color: '#9CA3AF', textAlign: 'center', fontSize: '0.85rem' }}>
                    Aucun semestre {activeNiveau} pour cet étudiant.
                  </Typography>
                ) : (
                  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 1.5 }}>
                    {displayedSemestres.map((sem, i) => <SemCard key={i} sem={sem} />)}
                  </Box>
                )}
              </CardContent>
            </Collapse>
          </Card>
        );
      })}

      {!loading && filtered.length === 0 && (
        <Box sx={{ py: 10, textAlign: 'center' }}>
          <Typography sx={{ fontSize: '3rem', mb: 1 }}>📂</Typography>
          <Typography sx={{ fontWeight: 700, color: '#374151' }}>
            {students.length === 0 ? 'Aucune donnée historique pour cette spécialité' : 'Aucun étudiant trouvé'}
          </Typography>
          {students.length === 0 && (
            <Typography sx={{ color: '#9CA3AF', mt: 1, fontSize: '0.875rem' }}>
              Vérifiez que le seed historique a été exécuté pour cette spécialité.
            </Typography>
          )}
        </Box>
      )}
    </Box>
  );
}
