import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Grid,
  Card,
  CardContent,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Button,
  TextField,
  MenuItem,
  Chip,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Tabs,
  Tab,
  InputAdornment,
  Tooltip,
  Avatar,
  CircularProgress,
} from '@mui/material';
import {
  Edit,
  Save,
  Cancel,
  Add,
  Download,
  Upload,
  Search,
  FilterList,
  TrendingUp,
  TrendingDown,
  CheckCircle,
  Warning,
  Error as ErrorIcon,
  ArrowForward,
  FileDownload,
  PictureAsPdf,
} from '@mui/icons-material';
import Papa from 'papaparse';
import {
  BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip,
  Legend, ResponsiveContainer, Cell,
} from 'recharts';
import api from '../services/api';

// ── PALETTE ────────────────────────────────────────────────────────────
const COLORS = {
  primary:   '#1A3A6B',
  secondary: '#4D9FFF',
  accent:    '#85BFFF',
  success:   '#06D6A0',
  warning:   '#FF6B35',
  danger:    '#EF4444',
  purple:    '#7B2CBF',
  bg:        '#EAF4FF',
};

// ── STAT CARD ──────────────────────────────────────────────────────────
const StatCard = ({ title, value, subtitle, icon, color, trend }) => (
  <Card
    sx={{
      borderRadius: 3,
      border: '1.5px solid #EAF4FF',
      background: `linear-gradient(135deg, ${color}08, ${color}15)`,
      transition: 'all 0.3s ease',
      '&:hover': {
        transform: 'translateY(-2px)',
        boxShadow: `0 8px 24px ${color}20`,
      },
    }}
  >
    <CardContent sx={{ p: 2.5 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1.5 }}>
        <Box
          sx={{
            width: 44,
            height: 44,
            borderRadius: 2,
            background: color,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '1.3rem',
          }}
        >
          {icon}
        </Box>
        <Box sx={{ flex: 1 }}>
          <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.8rem' }}>
            {title}
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Typography variant="h5" sx={{ fontWeight: 800, color: COLORS.primary }}>
              {value}
            </Typography>
            {trend && (
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                {trend > 0 ? (
                  <TrendingUp sx={{ fontSize: 16, color: COLORS.success }} />
                ) : (
                  <TrendingDown sx={{ fontSize: 16, color: COLORS.danger }} />
                )}
                <Typography variant="caption" sx={{ color: trend > 0 ? COLORS.success : COLORS.danger, fontWeight: 700 }}>
                  {Math.abs(trend)}%
                </Typography>
              </Box>
            )}
          </Box>
        </Box>
      </Box>
      {subtitle && (
        <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>
          {subtitle}
        </Typography>
      )}
    </CardContent>
  </Card>
);

// ── NOTE BADGE ─────────────────────────────────────────────────────────
const NoteBadge = ({ note }) => {
  const getColor = () => {
    if (note >= 16) return COLORS.success;
    if (note >= 14) return COLORS.secondary;
    if (note >= 12) return COLORS.accent;
    if (note >= 10) return COLORS.warning;
    return COLORS.danger;
  };

  const getLabel = () => {
    if (note >= 16) return 'Excellent';
    if (note >= 14) return 'Très bien';
    if (note >= 12) return 'Bien';
    if (note >= 10) return 'Passable';
    return 'Insuffisant';
  };

  return (
    <Chip
      label={`${note}/20`}
      size="small"
      sx={{
        background: `${getColor()}15`,
        color: getColor(),
        fontWeight: 700,
        fontSize: '0.8rem',
        border: `1.5px solid ${getColor()}30`,
      }}
    />
  );
};

// ── MAIN COMPONENT ─────────────────────────────────────────────────────
const EnseignantNotes = () => {
  const navigate = useNavigate();
  // Cascade filter state: Spécialité → Groupe → Matière → Semestre (auto) → Type examen
  const [selectedSpecialite, setSelectedSpecialite] = useState('');
  const [selectedGroupe, setSelectedGroupe] = useState('');
  const [selectedMatiere, setSelectedMatiere] = useState('');
  const [selectedSemestre, setSelectedSemestre] = useState('');
  const [selectedEvaluation, setSelectedEvaluation] = useState('all');
  const [tabValue, setTabValue] = useState(0);
  const [searchTerm, setSearchTerm] = useState('');
  const [editMode, setEditMode] = useState(false);
  const [editedNotes, setEditedNotes] = useState({});
  const [openAddDialog, setOpenAddDialog] = useState(false);
  const [loading, setLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [newEvalForm, setNewEvalForm] = useState({ nom: '', type: 'Devoir Surveillé', date: '', coef: 1 });

  // Data from API
  const [specialites, setSpecialites] = useState([]);
  const [matieresForm, setMatieresForm] = useState([]);
  const [groupesParSpec, setGroupesParSpec] = useState([]);
  const [evaluations, setEvaluations] = useState([]);
  const [etudiants, setEtudiants] = useState([]);
  const [stats, setStats] = useState({
    moyenne_classe: 0,
    taux_reussite: 0,
    notes_saisies: 0,
    notes_manquantes: 0,
  });

  // Initial load: fetch cascade filter data
  useEffect(() => {
    const fetchFilters = async () => {
      try {
        const response = await api.get('/enseignant/dashboard/filters');
        const data = response.data.data;
        setSpecialites(data.matieres || []);
        setMatieresForm(data.matieresForm || []);
        setGroupesParSpec(data.groupesParSpec || []);
      } catch (error) {
        console.error('Erreur chargement filtres:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchFilters();
  }, []);

  // Charger les étudiants et évaluations manuellement (bouton "Charger")
  const handleCharger = async () => {
    if (!selectedMatiere) return;
    setDataLoading(true);
    setEditMode(false);
    setEditedNotes({});
    setSelectedEvaluation('all');
    try {
      const studentsParams = new URLSearchParams({ id_matiere: selectedMatiere });
      if (selectedGroupe) studentsParams.append('groupe', selectedGroupe);

      const [evalResponse, studentsResponse] = await Promise.all([
        api.get(`/enseignant/notes/evaluations?id_matiere=${selectedMatiere}`),
        api.get(`/enseignant/notes/etudiants?${studentsParams.toString()}`),
      ]);

      const evalData = evalResponse.data.data || [];
      const studentsData = studentsResponse.data.data || [];

      setEvaluations(evalData);
      setEtudiants(studentsData);
      setDataLoaded(true);

      const allNotes = studentsData.flatMap(e =>
        evalData.map(ev => e.notes?.[ev.id]).filter(n => n !== null && n !== undefined)
      );
      const totalPossibleNotes = studentsData.length * evalData.length;
      const notesSaisies = allNotes.length;
      const notesManquantes = totalPossibleNotes - notesSaisies;
      const moyenneClasse = allNotes.length > 0
        ? (allNotes.reduce((sum, n) => sum + n, 0) / allNotes.length).toFixed(1)
        : 0;
      const tauxReussite = allNotes.length > 0
        ? Math.round((allNotes.filter(n => n >= 10).length / allNotes.length) * 100)
        : 0;

      setStats({
        moyenne_classe: parseFloat(moyenneClasse),
        taux_reussite: tauxReussite,
        notes_saisies: notesSaisies,
        notes_manquantes: notesManquantes,
      });
    } catch (error) {
      console.error('Erreur chargement données:', error);
      setEvaluations([]);
      setEtudiants([]);
      setDataLoaded(true);
      setStats({ moyenne_classe: 0, taux_reussite: 0, notes_saisies: 0, notes_manquantes: 0 });
    } finally {
      setDataLoading(false);
    }
  };

  const handleEditNote = (etudiantId, evaluationId, value) => {
    setEditedNotes({
      ...editedNotes,
      [`${etudiantId}|${evaluationId}`]: value,
    });
  };

  const handleSaveNotes = async () => {
    try {
      // Prepare notes data for API
      const notesToSave = Object.entries(editedNotes).map(([key, value]) => {
        const sep = key.indexOf('|');
        const etudiantId = key.substring(0, sep);
        const evaluationId = key.substring(sep + 1);
        return {
          id_etudiant: etudiantId,
          id_evaluation: evaluationId,
          note: parseFloat(value) || null,
        };
      });

      // Save notes via API
      await api.post('/enseignant/notes/save', {
        id_matiere: selectedMatiere,
        notes: notesToSave,
      });

      // Update local state
      setEtudiants(
        etudiants.map((etudiant) => {
          const updatedNotes = { ...etudiant.notes };
          evaluations.forEach((evaluation) => {
            const key = `${etudiant.id}|${evaluation.id}`;
            if (editedNotes[key] !== undefined) {
              updatedNotes[evaluation.id] = parseFloat(editedNotes[key]) || null;
            }
          });
          return { ...etudiant, notes: updatedNotes };
        })
      );

      setEditedNotes({});
      setEditMode(false);

      // Refresh data to get updated stats
      const refreshParams = new URLSearchParams({ id_matiere: selectedMatiere });
      if (selectedGroupe) refreshParams.append('groupe', selectedGroupe);
      const studentsResponse = await api.get(`/enseignant/notes/etudiants?${refreshParams.toString()}`);
      setEtudiants(studentsResponse.data.data || []);
    } catch (error) {
      console.error('Erreur sauvegarde notes:', error);
      alert('Erreur lors de la sauvegarde des notes');
    }
  };

  const handleCancelEdit = () => {
    setEditedNotes({});
    setEditMode(false);
  };

  const handleAddEvaluation = async () => {
    if (!newEvalForm.nom.trim()) return;
    
    try {
      const response = await api.post('/enseignant/notes/evaluation', {
        id_matiere: selectedMatiere,
        nom: newEvalForm.nom.trim(),
        type: newEvalForm.type,
        date: newEvalForm.date || null,
        coefficient: Number(newEvalForm.coef) || 1,
      });

      const newEval = response.data.data;
      
      // Update local state
      setEvaluations(prev => [newEval, ...prev]);
      setEtudiants(prev => prev.map(e => ({ 
        ...e, 
        notes: { ...e.notes, [newEval.id]: null } 
      })));
      
      setNewEvalForm({ nom: '', type: 'Devoir Surveillé', date: '', coef: 1 });
      setOpenAddDialog(false);
    } catch (error) {
      console.error('Erreur création évaluation:', error);
      alert('Erreur lors de la création de l\'évaluation');
    }
  };

  const filteredEtudiants = etudiants.filter((etudiant) => {
    const matchSearch =
      etudiant.nom.toLowerCase().includes(searchTerm.toLowerCase()) ||
      etudiant.prenom.toLowerCase().includes(searchTerm.toLowerCase()) ||
      etudiant.matricule.toLowerCase().includes(searchTerm.toLowerCase());
    return matchSearch;
  });

  const getStatutIcon = (statut) => {
    switch (statut) {
      case 'excellent':
        return <CheckCircle sx={{ fontSize: 18, color: COLORS.success }} />;
      case 'bien':
        return <CheckCircle sx={{ fontSize: 18, color: COLORS.secondary }} />;
      case 'passable':
        return <Warning sx={{ fontSize: 18, color: COLORS.warning }} />;
      case 'risque':
        return <ErrorIcon sx={{ fontSize: 18, color: COLORS.danger }} />;
      default:
        return null;
    }
  };

  // Cascade computed options
  const matieresFiltrees = matieresForm.filter(
    m => !selectedSpecialite || String(m.id_specialite) === String(selectedSpecialite)
  );
  const groupesDispo = groupesParSpec.filter(
    g => !selectedSpecialite || String(g.id_specialite) === String(selectedSpecialite)
  );

  const displayedEvaluations = selectedEvaluation === 'all'
    ? evaluations
    : evaluations.filter(ev => ev.id === selectedEvaluation);

  // ── Computed stats for Statistiques & Évolution tabs ──────────────
  const evalStats = useMemo(() => evaluations.map(ev => {
    const notes = etudiants.map(e => e.notes[ev.id]).filter(n => n !== null && n !== undefined);
    const avg = notes.length > 0 ? notes.reduce((a, b) => a + b, 0) / notes.length : null;
    return {
      ...ev,
      count:    notes.length,
      moyenne:  avg !== null ? parseFloat(avg.toFixed(1)) : null,
      min:      notes.length > 0 ? Math.min(...notes) : null,
      max:      notes.length > 0 ? Math.max(...notes) : null,
      reussite: notes.length > 0 ? Math.round((notes.filter(n => n >= 10).length / notes.length) * 100) : 0,
    };
  }), [evaluations, etudiants]);

  const evolutionData = useMemo(() => [...evaluations]
    .filter(ev => ev.date)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map(ev => {
      const notes = etudiants.map(e => e.notes[ev.id]).filter(n => n !== null && n !== undefined);
      return {
        name: ev.nom,
        moyenne: notes.length > 0 ? parseFloat((notes.reduce((a, b) => a + b, 0) / notes.length).toFixed(1)) : null,
        reussite: notes.length > 0 ? Math.round((notes.filter(n => n >= 10).length / notes.length) * 100) : null,
      };
    }), [evaluations, etudiants]);

  // Calcul temps réel : moyenne + rang par étudiant dès qu'une note est saisie
  const liveStats = useMemo(() => {
    if (!editMode || evaluations.length === 0) return {};

    const averages = etudiants.map(etu => {
      let wSum = 0, wTotal = 0;
      for (const ev of evaluations) {
        const editKey = `${etu.id}|${ev.id}`;
        const raw = editedNotes[editKey] !== undefined ? editedNotes[editKey] : etu.notes[ev.id];
        const note = (raw !== '' && raw !== null && raw !== undefined) ? parseFloat(raw) : null;
        const coef = parseFloat(ev.coef || ev.coefficient || 1);
        if (note !== null && !isNaN(note) && note >= 0 && note <= 20) {
          wSum += note * coef;
          wTotal += coef;
        }
      }
      return { id: etu.id, moyenne: wTotal > 0 ? Math.round((wSum / wTotal) * 100) / 100 : null };
    });

    // Tri décroissant, nulls en dernier
    const withMoy = [...averages].filter(a => a.moyenne !== null).sort((a, b) => b.moyenne - a.moyenne);
    const result = {};
    withMoy.forEach((a, i) => { result[a.id] = { rang: i + 1, moyenne: a.moyenne }; });
    let tail = withMoy.length + 1;
    averages.filter(a => a.moyenne === null).forEach(a => { result[a.id] = { rang: tail++, moyenne: null }; });
    return result;
  }, [editMode, editedNotes, etudiants, evaluations]);

  const distributionData = useMemo(() => {
    const all = etudiants.flatMap(e => evaluations.map(ev => e.notes[ev.id]).filter(n => n !== null && n !== undefined));
    const tranches = [
      { label: '< 8',  min: 0,  max: 8  },
      { label: '8–10', min: 8,  max: 10 },
      { label: '10–12',min: 10, max: 12 },
      { label: '12–14',min: 12, max: 14 },
      { label: '14–16',min: 14, max: 16 },
      { label: '16–18',min: 16, max: 18 },
      { label: '> 18', min: 18, max: 21 },
    ];
    return tranches.map(t => ({ name: t.label, count: all.filter(n => n >= t.min && n < t.max).length }));
  }, [evaluations, etudiants]);

  // ── EXPORT (tableau de notes chargé) ─────────────────────────────────
  const canExport = dataLoaded && etudiants.length > 0 && evaluations.length > 0;
  const matiereNom = matieresForm.find(m => String(m.id_matiere) === String(selectedMatiere))?.nom_matiere || 'matiere';
  const exportDateStr = new Date().toLocaleDateString('fr-FR').replace(/\//g, '-');
  const downloadBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  };

  const exportCSV = () => {
    if (!canExport) return;
    const rows = filteredEtudiants.map(e => {
      const row = {
        Matricule: e.matricule,
        Nom: e.nom,
        Prénom: e.prenom,
      };
      displayedEvaluations.forEach(ev => {
        const n = e.notes?.[ev.id];
        row[`${ev.nom} (coef.${ev.coef || ev.coefficient || 1})`] = (n === null || n === undefined) ? '' : n;
      });
      row['Moyenne /20'] = e.moyenne ?? '';
      row['Rang'] = e.rang ?? '';
      return row;
    });
    const csv = Papa.unparse(rows);
    downloadBlob(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' }), `notes_${matiereNom}_${exportDateStr}.csv`);
  };

  const exportPDF = () => {
    if (!canExport) return;
    const win = window.open('', '_blank');
    if (!win) return;
    const esc = (v) => String(v ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    const evalHead = displayedEvaluations.map(ev =>
      `<th style="text-align:center">${esc(ev.nom)}<br><span style="font-weight:400;color:#6b7280">coef.${esc(ev.coef || ev.coefficient || 1)}</span></th>`
    ).join('');
    const body = filteredEtudiants.map(e => {
      const cells = displayedEvaluations.map(ev => {
        const n = e.notes?.[ev.id];
        return `<td style="text-align:center">${(n === null || n === undefined) ? '—' : esc(n)}</td>`;
      }).join('');
      return `<tr>
        <td>${esc(e.prenom)} ${esc(e.nom)}</td>
        <td style="text-align:center">${esc(e.matricule)}</td>
        ${cells}
        <td style="text-align:center;font-weight:700;color:${e.moyenne != null && e.moyenne >= 10 ? '#047857' : '#b91c1c'}">${e.moyenne != null ? esc(e.moyenne) + '/20' : '—'}</td>
        <td style="text-align:center">${e.rang ? '#' + esc(e.rang) : '—'}</td>
      </tr>`;
    }).join('');
    win.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Notes — ${esc(matiereNom)}</title>
      <style>*{font-family:Arial,Helvetica,sans-serif}body{padding:24px;color:#1f2937}
      h1{font-size:19px;margin:0 0 4px;color:#1A3A6B}.sub{color:#6b7280;font-size:12px;margin-bottom:16px}
      .cards{display:flex;gap:12px;margin:12px 0 16px}.card{flex:1;border:1px solid #e5e7eb;border-radius:8px;padding:8px 12px;text-align:center}
      .card .lbl{font-size:11px;color:#6b7280}.card .val{font-size:17px;font-weight:800;color:#1A3A6B}
      table{width:100%;border-collapse:collapse;font-size:11px}th,td{border:1px solid #e5e7eb;padding:6px 8px;text-align:left}
      th{background:#f3f6fb;color:#374151}@media print{button{display:none}}</style></head><body>
      <h1>Relevé de Notes — ${esc(matiereNom)}</h1>
      <div class="sub">${selectedGroupe ? 'Groupe ' + esc(selectedGroupe) + ' · ' : ''}${selectedSemestre ? 'Semestre ' + esc(selectedSemestre) + ' · ' : ''}Édité le ${new Date().toLocaleDateString('fr-FR')} — ${filteredEtudiants.length} étudiant(s)</div>
      <div class="cards">
        <div class="card"><div class="lbl">Moyenne classe</div><div class="val">${esc(stats.moyenne_classe)}/20</div></div>
        <div class="card"><div class="lbl">Taux de réussite</div><div class="val">${esc(stats.taux_reussite)}%</div></div>
        <div class="card"><div class="lbl">Notes saisies</div><div class="val">${esc(stats.notes_saisies)}</div></div>
        <div class="card"><div class="lbl">Notes manquantes</div><div class="val">${esc(stats.notes_manquantes)}</div></div>
      </div>
      <table><thead><tr><th>Étudiant</th><th style="text-align:center">Matricule</th>${evalHead}<th style="text-align:center">Moyenne</th><th style="text-align:center">Rang</th></tr></thead>
      <tbody>${body}</tbody></table>
      <script>window.onload=function(){window.print();}<\/script></body></html>`);
    win.document.close();
  };

  // Show loading state
  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh' }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box sx={{ pb: 4 }}>
      {/* ── HEADER ─────────────────────────────────────────────────── */}
      <Box 
        sx={{ 
          mb: 4,
          p: 3,
          borderRadius: 3,
          background: '#fff',
          border: '1px solid #E5E7EB',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box
            sx={{
              width: 56,
              height: 56,
              borderRadius: 2,
              background: '#FEF3F2',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.8rem',
            }}
          >
            📝
          </Box>
          <Box>
            <Typography
              variant="h5"
              sx={{
                fontWeight: 800,
                color: '#1F2937',
                mb: 0.5,
              }}
            >
              Gestion des Notes
            </Typography>
            <Typography variant="body2" sx={{ color: '#6B7280' }}>
              Saisissez et gérez les notes de vos étudiants
            </Typography>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', gap: 1 }}>
          <Tooltip title={canExport ? 'Exporter en CSV' : 'Chargez une matière pour exporter'}>
            <span>
              <IconButton
                onClick={exportCSV}
                disabled={!canExport}
                sx={{
                  width: 44, height: 44, borderRadius: '14px',
                  background: `${COLORS.success}1A`, border: `2px solid ${COLORS.success}40`, color: COLORS.success,
                  transition: 'all 0.3s ease',
                  '&:hover': { background: `${COLORS.success}28`, transform: 'translateY(-2px)', boxShadow: `0 4px 12px ${COLORS.success}30` },
                  '&:disabled': { background: '#F3F4F6', border: '2px solid #E5E7EB', color: '#9CA3AF' },
                }}
              >
                <FileDownload sx={{ fontSize: 20 }} />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title={canExport ? 'Exporter en PDF' : 'Chargez une matière pour exporter'}>
            <span>
              <IconButton
                onClick={exportPDF}
                disabled={!canExport}
                sx={{
                  width: 44, height: 44, borderRadius: '14px',
                  background: `${COLORS.danger}14`, border: `2px solid ${COLORS.danger}40`, color: COLORS.danger,
                  transition: 'all 0.3s ease',
                  '&:hover': { background: `${COLORS.danger}22`, transform: 'translateY(-2px)', boxShadow: `0 4px 12px ${COLORS.danger}30` },
                  '&:disabled': { background: '#F3F4F6', border: '2px solid #E5E7EB', color: '#9CA3AF' },
                }}
              >
                <PictureAsPdf sx={{ fontSize: 20 }} />
              </IconButton>
            </span>
          </Tooltip>
          <Tooltip title="Retour au dashboard">
            <IconButton
              onClick={() => navigate('/dashboard/enseignant')}
              sx={{
                width: 44,
                height: 44,
                borderRadius: '14px',
                background: COLORS.bg,
                border: `2px solid ${COLORS.secondary}40`,
                color: COLORS.secondary,
                transition: 'all 0.3s ease',
                '&:hover': {
                  background: `${COLORS.secondary}20`,
                  transform: 'translateY(-2px)',
                  boxShadow: `0 4px 12px ${COLORS.secondary}25`,
                },
              }}
            >
              <ArrowForward sx={{ fontSize: 20, transform: 'rotate(180deg)' }} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Nouvelle évaluation">
            <IconButton
              onClick={() => setOpenAddDialog(true)}
              sx={{
                width: 44,
                height: 44,
                borderRadius: '14px',
                background: '#2563EB',
                color: '#fff',
                transition: 'all 0.3s ease',
                boxShadow: '0 3px 10px rgba(37, 99, 235, 0.4)',
                '&:hover': {
                  background: '#1D4ED8',
                  transform: 'translateY(-2px)',
                  boxShadow: '0 5px 16px rgba(37, 99, 235, 0.5)',
                },
              }}
            >
              <Add sx={{ fontSize: 20 }} />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      {/* ── FILTERS ─── Cascade: Spécialité → Groupe → Matière → Semestre → Type examen */}
      <Box sx={{ mb: 3, p: 2.5, borderRadius: '16px', background: '#F8FAFF', border: '1.5px solid #E0E7FF' }}>

        {/* Ligne 1 : Spécialité | Groupe | Matière | Semestre */}
        <Grid container spacing={2} alignItems="flex-end" sx={{ mb: 2 }}>

          {/* 1. Spécialité */}
          <Grid item xs={12} sm={5} md={4}>
            <TextField
              select fullWidth size="small" label="Spécialité"
              value={selectedSpecialite}
              onChange={e => {
                setSelectedSpecialite(e.target.value);
                setSelectedGroupe('');
                setSelectedMatiere('');
                setSelectedSemestre('');
                setSelectedEvaluation('all');
                setEditMode(false);
                setEditedNotes({});
                setDataLoaded(false);
                setEtudiants([]);
                setEvaluations([]);
              }}
            >
              <MenuItem value="">-- Choisir --</MenuItem>
              {specialites.map(s => (
                <MenuItem key={s.id_specialite} value={s.id_specialite}>
                  {s.nom_specialite}
                </MenuItem>
              ))}
            </TextField>
          </Grid>

          {/* 2. Groupe */}
          <Grid item xs={6} sm={3} md={2}>
            <TextField
              select fullWidth size="small" label="Groupe"
              value={selectedGroupe}
              disabled={!selectedSpecialite}
              onChange={e => {
                setSelectedGroupe(e.target.value);
                setSelectedEvaluation('all');
                setEditMode(false);
                setEditedNotes({});
                setDataLoaded(false);
                setEtudiants([]);
                setEvaluations([]);
              }}
            >
              <MenuItem value="">Tous</MenuItem>
              {groupesDispo.map(g => (
                <MenuItem key={g.groupe} value={g.groupe}>
                  {g.groupe} ({g.nb_etudiants})
                </MenuItem>
              ))}
            </TextField>
          </Grid>

          {/* 3. Matière */}
          <Grid item xs={12} sm={5} md={4}>
            <TextField
              select fullWidth size="small" label="Matière"
              value={selectedMatiere}
              disabled={!selectedSpecialite}
              onChange={e => {
                const id = e.target.value;
                setSelectedMatiere(id);
                setSelectedEvaluation('all');
                setEditMode(false);
                setEditedNotes({});
                setDataLoaded(false);
                setEtudiants([]);
                setEvaluations([]);
                const mat = matieresForm.find(m => String(m.id_matiere) === String(id));
                setSelectedSemestre(mat?.semestre ? String(mat.semestre) : '');
              }}
            >
              <MenuItem value="">-- Choisir --</MenuItem>
              {matieresFiltrees.map(m => (
                <MenuItem key={m.id_matiere} value={m.id_matiere}>
                  {m.nom_matiere}
                </MenuItem>
              ))}
            </TextField>
          </Grid>

          {/* 4. Semestre (auto-rempli) */}
          <Grid item xs={6} sm={2} md={2}>
            <Box sx={{
              px: 2, py: 1.1, borderRadius: '10px', textAlign: 'center',
              background: selectedSemestre ? '#EAF4FF' : '#F3F4F6',
              border: `1.5px solid ${selectedSemestre ? '#BFDBFE' : '#E5E7EB'}`,
            }}>
              <Typography sx={{ fontSize: '0.6rem', fontWeight: 700, color: '#8A9BB0', letterSpacing: '0.8px', mb: 0.2 }}>
                SEMESTRE
              </Typography>
              <Typography sx={{ fontWeight: 900, fontSize: '1.1rem', color: selectedSemestre ? '#1A3A6B' : '#D1D5DB', letterSpacing: '-0.5px' }}>
                {selectedSemestre ? `S${selectedSemestre}` : '—'}
              </Typography>
            </Box>
          </Grid>

        </Grid>

        {/* Ligne 2 : Type d'évaluation (compact) */}
        <Box sx={{ mb: 2 }}>
          <TextField
            select size="small" label="Type d'évaluation"
            value={selectedEvaluation}
            disabled={!dataLoaded || evaluations.length === 0}
            onChange={e => setSelectedEvaluation(e.target.value)}
            sx={{ minWidth: 280, maxWidth: 360 }}
          >
            <MenuItem value="all">Toutes les évaluations</MenuItem>
            {evaluations.map(ev => (
              <MenuItem key={ev.id} value={ev.id}>
                {ev.nom} — Coef.{ev.coef || ev.coefficient || 1}
              </MenuItem>
            ))}
          </TextField>
          {dataLoaded && evaluations.length === 0 && (
            <Typography variant="caption" sx={{ ml: 1.5, color: COLORS.warning, fontWeight: 600 }}>
              ⚠️ Aucune évaluation — cliquez sur "+" pour en créer une
            </Typography>
          )}
        </Box>

        {/* Ligne 2 : recherche + bouton Charger + actions */}
        <Box sx={{ display: 'flex', gap: 2, mt: 2, alignItems: 'center', flexWrap: 'wrap' }}>
          <TextField
            placeholder="Rechercher un étudiant..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            size="small"
            sx={{ minWidth: 220 }}
            disabled={!dataLoaded}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <Search sx={{ fontSize: 18, color: 'text.secondary' }} />
                </InputAdornment>
              ),
            }}
          />

          {/* Bouton Charger */}
          <Button
            variant="contained"
            onClick={handleCharger}
            disabled={!selectedMatiere || dataLoading}
            startIcon={dataLoading
              ? <CircularProgress size={16} color="inherit" />
              : <FilterList sx={{ fontSize: 18 }} />}
            sx={{
              borderRadius: '12px',
              textTransform: 'none',
              fontWeight: 700,
              px: 2.5,
              height: 40,
              background: selectedMatiere
                ? 'linear-gradient(135deg, #1A3A6B 0%, #4D9FFF 100%)'
                : undefined,
              boxShadow: selectedMatiere ? '0 3px 12px rgba(26,58,107,0.3)' : 'none',
              '&:hover': { boxShadow: '0 5px 18px rgba(26,58,107,0.4)', transform: 'translateY(-1px)' },
              '&:disabled': { background: '#E5E7EB', color: '#9CA3AF', boxShadow: 'none' },
              transition: 'all 0.2s',
            }}
          >
            {dataLoading ? 'Chargement...' : 'Charger'}
          </Button>

          {/* Résumé après chargement */}
          {dataLoaded && (
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
              {selectedGroupe && (
                <Chip label={`Groupe ${selectedGroupe}`} size="small"
                  sx={{ background: '#EDE9FE', color: COLORS.purple, fontWeight: 700, fontSize: '0.72rem' }} />
              )}
              <Chip
                label={etudiants.length > 0 ? `${etudiants.length} étudiants` : 'Aucun étudiant'}
                size="small"
                sx={{
                  background: etudiants.length > 0 ? '#EFF6FF' : '#FEE2E2',
                  color: etudiants.length > 0 ? COLORS.secondary : COLORS.danger,
                  fontWeight: 700, fontSize: '0.72rem',
                }} />
              {evaluations.length > 0 && (
                <Chip label={`${evaluations.length} évaluation(s)`} size="small"
                  sx={{ background: '#ECFDF5', color: COLORS.success, fontWeight: 700, fontSize: '0.72rem' }} />
              )}
            </Box>
          )}

          <Box sx={{ flex: 1 }} />

          {!editMode ? (
            <Tooltip title={
              !selectedMatiere ? 'Sélectionnez une matière'
              : evaluations.length === 0 ? 'Créez d\'abord une évaluation (+)'
              : 'Modifier les notes'
            }>
              <span>
                <IconButton
                  onClick={() => setEditMode(true)}
                  disabled={dataLoading || etudiants.length === 0 || !selectedMatiere || evaluations.length === 0}
                  sx={{
                    width: 44, height: 44, borderRadius: '14px',
                    background: COLORS.purple, color: '#fff', transition: 'all 0.3s ease',
                    boxShadow: '0 3px 10px rgba(139,92,246,0.4)',
                    '&:hover': { background: '#7C3AED', transform: 'translateY(-2px)', boxShadow: '0 5px 16px rgba(139,92,246,0.5)' },
                    '&:disabled': { background: '#E5E7EB', color: '#9CA3AF', boxShadow: 'none' },
                  }}
                >
                  <Edit sx={{ fontSize: 20 }} />
                </IconButton>
              </span>
            </Tooltip>
          ) : (
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Tooltip title="Annuler">
                <IconButton onClick={handleCancelEdit}
                  sx={{
                    width: 44, height: 44, borderRadius: '14px',
                    background: `${COLORS.danger}15`, border: `2px solid ${COLORS.danger}40`, color: COLORS.danger,
                    transition: 'all 0.3s ease',
                    '&:hover': { background: `${COLORS.danger}25`, transform: 'translateY(-2px)' },
                  }}>
                  <Cancel sx={{ fontSize: 20 }} />
                </IconButton>
              </Tooltip>
              <Tooltip title="Enregistrer les notes">
                <IconButton onClick={handleSaveNotes}
                  sx={{
                    width: 44, height: 44, borderRadius: '14px',
                    background: COLORS.success, color: '#fff', transition: 'all 0.3s ease',
                    boxShadow: '0 3px 10px rgba(16,185,129,0.4)',
                    '&:hover': { background: '#059669', transform: 'translateY(-2px)', boxShadow: '0 5px 16px rgba(16,185,129,0.5)' },
                  }}>
                  <Save sx={{ fontSize: 20 }} />
                </IconButton>
              </Tooltip>
            </Box>
          )}
        </Box>
      </Box>

      {/* ── STATS CARDS ────────────────────────────────────────────── */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Moyenne de classe"
            value={`${stats.moyenne_classe}/20`}
            subtitle="Toutes évaluations"
            icon="📊"
            color={COLORS.secondary}
            trend={2.3}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Taux de réussite"
            value={`${stats.taux_reussite}%`}
            subtitle="≥ 10/20"
            icon="✅"
            color={COLORS.success}
            trend={5.2}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Notes saisies"
            value={stats.notes_saisies}
            subtitle={`${etudiants.length} étudiants`}
            icon="📝"
            color={COLORS.purple}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <StatCard
            title="Notes manquantes"
            value={stats.notes_manquantes}
            subtitle="À compléter"
            icon="⚠️"
            color={COLORS.warning}
          />
        </Grid>
      </Grid>

      {/* ── TABS ───────────────────────────────────────────────────── */}
      <Card sx={{ borderRadius: 3, border: '1.5px solid #EAF4FF', mb: 3 }}>
        <Tabs
          value={tabValue}
          onChange={(e, newValue) => setTabValue(newValue)}
          sx={{
            borderBottom: '1px solid #EAF4FF',
            px: 2,
            '& .MuiTab-root': {
              textTransform: 'none',
              fontWeight: 700,
              fontSize: '0.9rem',
            },
          }}
        >
          <Tab label="📋 Saisie des notes" />
          <Tab label="📊 Statistiques" />
          <Tab label="📈 Évolution" />
        </Tabs>

        {/* ── TAB 0: SAISIE DES NOTES ──────────────────────────────── */}
        {tabValue === 0 && (
          <CardContent sx={{ p: 0 }}>
            {dataLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', py: 8 }}>
                <CircularProgress />
              </Box>
            ) : !dataLoaded ? (
              <Box sx={{ py: 10, textAlign: 'center' }}>
                <Typography sx={{ fontSize: '3rem', mb: 2 }}>🔍</Typography>
                <Typography variant="h6" sx={{ fontWeight: 700, color: COLORS.primary, mb: 1 }}>
                  Sélectionnez vos filtres et cliquez sur "Charger"
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Choisissez une spécialité et une matière, puis appuyez sur le bouton Charger
                </Typography>
              </Box>
            ) : etudiants.length === 0 ? (
              <Box sx={{ py: 8, textAlign: 'center' }}>
                <Typography sx={{ fontSize: '2.5rem', mb: 2 }}>📭</Typography>
                <Typography variant="h6" sx={{ fontWeight: 700, color: COLORS.primary, mb: 1 }}>
                  Aucun étudiant trouvé
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Aucun étudiant ne correspond aux filtres sélectionnés.
                </Typography>
              </Box>
            ) : evaluations.length === 0 ? (
              <Box sx={{ py: 8, textAlign: 'center' }}>
                <Typography sx={{ fontSize: '2.5rem', mb: 2 }}>📋</Typography>
                <Typography variant="h6" sx={{ fontWeight: 700, color: COLORS.primary, mb: 1 }}>
                  Aucune évaluation créée
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  Créez une évaluation (DS, TP, Examen…) pour pouvoir saisir les notes.
                </Typography>
                <Button
                  variant="contained"
                  startIcon={<Add />}
                  onClick={() => setOpenAddDialog(true)}
                  sx={{
                    borderRadius: '12px', textTransform: 'none', fontWeight: 700,
                    background: 'linear-gradient(135deg, #2563EB, #4D9FFF)',
                    boxShadow: '0 3px 10px rgba(37,99,235,0.3)',
                  }}
                >
                  Créer une évaluation
                </Button>
              </Box>
            ) : (
              <TableContainer sx={{ maxHeight: 600 }}>
                <Table stickyHeader>
                  <TableHead>
                    <TableRow>
                      <TableCell
                        sx={{
                          fontWeight: 700,
                          background: '#F8FAFC',
                          borderBottom: '2px solid #EAF4FF',
                          minWidth: 200,
                        }}
                      >
                        Étudiant
                      </TableCell>
                      <TableCell
                        align="center"
                        sx={{ fontWeight: 700, background: '#F8FAFC', borderBottom: '2px solid #EAF4FF' }}
                      >
                        Matricule
                      </TableCell>
                      {displayedEvaluations.map((evaluation) => (
                        <TableCell
                          key={evaluation.id}
                          align="center"
                          sx={{ fontWeight: 700, background: '#F8FAFC', borderBottom: '2px solid #EAF4FF' }}
                        >
                          <Box>
                            <Typography variant="body2" sx={{ fontWeight: 700 }}>
                              {evaluation.nom}
                            </Typography>
                            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                              Coef. {evaluation.coef || evaluation.coefficient || 1}
                            </Typography>
                          </Box>
                        </TableCell>
                      ))}
                      <TableCell
                        align="center"
                        sx={{ fontWeight: 700, background: '#F8FAFC', borderBottom: '2px solid #EAF4FF' }}
                      >
                        Moyenne
                      </TableCell>
                      <TableCell
                        align="center"
                        sx={{ fontWeight: 700, background: '#F8FAFC', borderBottom: '2px solid #EAF4FF' }}
                      >
                        Rang
                      </TableCell>
                      <TableCell
                        align="center"
                        sx={{ fontWeight: 700, background: '#F8FAFC', borderBottom: '2px solid #EAF4FF' }}
                      >
                        Statut
                      </TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {filteredEtudiants.map((etudiant, index) => (
                      <TableRow
                        key={etudiant.id}
                        sx={{
                          '&:hover': { background: '#F8FAFC' },
                          background: index % 2 === 0 ? '#fff' : '#FAFBFC',
                        }}
                      >
                        <TableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                            <Avatar
                              sx={{
                                width: 36,
                                height: 36,
                                background: `linear-gradient(135deg, ${COLORS.secondary}40, ${COLORS.accent}40)`,
                                color: COLORS.primary,
                                fontWeight: 700,
                                fontSize: '0.85rem',
                              }}
                            >
                              {etudiant.prenom[0]}
                              {etudiant.nom[0]}
                            </Avatar>
                            <Box>
                              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                {etudiant.prenom} {etudiant.nom}
                              </Typography>
                            </Box>
                          </Box>
                        </TableCell>
                        <TableCell align="center">
                          <Typography variant="caption" sx={{ color: 'text.secondary', fontFamily: 'monospace' }}>
                            {etudiant.matricule}
                          </Typography>
                        </TableCell>
                        {displayedEvaluations.map((evaluation) => {
                          const note = etudiant.notes[evaluation.id];
                          const editKey = `${etudiant.id}|${evaluation.id}`;
                          const editedValue = editedNotes[editKey];

                          return (
                            <TableCell key={evaluation.id} align="center">
                              {editMode ? (
                                <TextField
                                  type="number"
                                  size="small"
                                  value={editedValue !== undefined ? editedValue : note || ''}
                                  onChange={(e) => handleEditNote(etudiant.id, evaluation.id, e.target.value)}
                                  inputProps={{ min: 0, max: 20, step: 0.5 }}
                                  sx={{
                                    width: 80,
                                    '& input': { textAlign: 'center', fontWeight: 600 },
                                  }}
                                />
                              ) : note !== null && note !== undefined ? (
                                <NoteBadge note={note} />
                              ) : (
                                <Chip
                                  label="—"
                                  size="small"
                                  sx={{
                                    background: '#F3F4F6',
                                    color: '#9CA3AF',
                                    fontWeight: 600,
                                  }}
                                />
                              )}
                            </TableCell>
                          );
                        })}
                        <TableCell align="center">
                          {(() => {
                            const live = editMode ? liveStats[etudiant.id] : null;
                            const moy = live ? live.moyenne : etudiant.moyenne;
                            return (
                              <Typography variant="body2" sx={{
                                fontWeight: 800,
                                color: moy === null ? '#9CA3AF'
                                  : moy >= 10 ? COLORS.primary : COLORS.danger,
                                transition: 'color 0.2s',
                              }}>
                                {moy !== null ? `${moy}/20` : '—'}
                              </Typography>
                            );
                          })()}
                        </TableCell>
                        <TableCell align="center">
                          {(() => {
                            const live = editMode ? liveStats[etudiant.id] : null;
                            const rang = live ? live.rang : etudiant.rang;
                            const hasMoy = live ? live.moyenne !== null : Boolean(etudiant.moyenne);
                            return hasMoy ? (
                              <Chip
                                label={`#${rang}`}
                                size="small"
                                sx={{
                                  background: rang === 1 ? '#FFF9C4'
                                    : rang <= 3  ? `${COLORS.success}20`
                                    : rang <= 10 ? `${COLORS.success}10`
                                    : '#F3F4F6',
                                  color: rang === 1 ? '#B7791F'
                                    : rang <= 3  ? COLORS.success
                                    : rang <= 10 ? COLORS.success
                                    : '#6B7280',
                                  fontWeight: 800,
                                  border: rang <= 3
                                    ? `1.5px solid ${COLORS.success}40`
                                    : 'none',
                                  transition: 'all 0.25s ease',
                                }}
                              />
                            ) : (
                              <Typography variant="caption" sx={{ color: '#D1D5DB' }}>—</Typography>
                            );
                          })()}
                        </TableCell>
                        <TableCell align="center">
                          <Tooltip title={etudiant.statut}>
                            <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                              {getStatutIcon(etudiant.statut)}
                            </Box>
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </CardContent>
        )}

        {/* ── TAB 1: STATISTIQUES ───────────────────────────────────── */}
        {tabValue === 1 && (
          <CardContent sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 3 }}>📊 Statistiques par évaluation</Typography>

            {/* Per-evaluation stat cards */}
            <Grid container spacing={2} sx={{ mb: 4 }}>
              {evalStats.map(ev => {
                const color = ev.moyenne === null ? COLORS.warning
                  : ev.moyenne >= 14 ? COLORS.success
                  : ev.moyenne >= 10 ? COLORS.secondary
                  : COLORS.danger;
                return (
                  <Grid item xs={12} sm={6} md={3} key={ev.id}>
                    <Box sx={{ p: 2, borderRadius: 2, border: `1.5px solid ${color}20`, background: `${color}08` }}>
                      <Typography sx={{ fontWeight: 700, fontSize: '0.85rem', color: '#1F2937', mb: 1 }}>{ev.nom}</Typography>
                      <Chip label={ev.type} size="small" sx={{ fontSize: '0.65rem', height: 20, mb: 1.5, background: `${color}18`, color }} />
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>Moyenne</Typography>
                        <Typography variant="caption" sx={{ fontWeight: 800, color }}>{ev.moyenne !== null ? `${ev.moyenne}/20` : '—'}</Typography>
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>Min / Max</Typography>
                        <Typography variant="caption" sx={{ fontWeight: 700 }}>{ev.min !== null ? `${ev.min} / ${ev.max}` : '—'}</Typography>
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>Taux réussite</Typography>
                        <Typography variant="caption" sx={{ fontWeight: 700, color: ev.reussite >= 60 ? COLORS.success : COLORS.danger }}>{ev.count > 0 ? `${ev.reussite}%` : '—'}</Typography>
                      </Box>
                      <Box sx={{ height: 6, borderRadius: 3, background: '#E5E7EB' }}>
                        <Box sx={{ height: 6, borderRadius: 3, background: color, width: `${ev.reussite}%` }} />
                      </Box>
                    </Box>
                  </Grid>
                );
              })}
            </Grid>

            {/* Grade distribution bar chart */}
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>📈 Distribution des notes</Typography>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={distributionData} barSize={36}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#6B7280" />
                <YAxis tick={{ fontSize: 12 }} stroke="#6B7280" />
                <RechartsTooltip contentStyle={{ borderRadius: 10, border: 'none', boxShadow: '0 4px 16px rgba(0,0,0,0.1)' }} formatter={v => [`${v} note(s)`]} />
                <Bar dataKey="count" name="Étudiants" radius={[6, 6, 0, 0]}>
                  {distributionData.map((entry, i) => (
                    <Cell key={i} fill={
                      entry.name === '< 8' || entry.name === '8–10' ? COLORS.danger
                      : entry.name === '10–12' ? COLORS.warning
                      : entry.name === '12–14' || entry.name === '14–16' ? COLORS.success
                      : COLORS.secondary
                    } />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        )}

        {/* ── TAB 2: ÉVOLUTION ──────────────────────────────────────── */}
        {tabValue === 2 && (
          <CardContent sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 3 }}>📈 Évolution des performances</Typography>

            {evolutionData.length < 2 ? (
              <Box sx={{ py: 6, textAlign: 'center' }}>
                <Typography sx={{ fontSize: '2rem', mb: 1 }}>📅</Typography>
                <Typography color="text.secondary">Ajoutez au moins 2 évaluations avec des dates pour voir l'évolution.</Typography>
              </Box>
            ) : (
              <>
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={evolutionData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="#6B7280" />
                    <YAxis yAxisId="left" domain={[0, 20]} tick={{ fontSize: 12 }} stroke="#6B7280" label={{ value: '/20', angle: -90, position: 'insideLeft', fontSize: 11 }} />
                    <YAxis yAxisId="right" orientation="right" domain={[0, 100]} tick={{ fontSize: 12 }} stroke="#6B7280" unit="%" />
                    <RechartsTooltip contentStyle={{ borderRadius: 10, border: 'none', boxShadow: '0 4px 16px rgba(0,0,0,0.1)' }} />
                    <Legend />
                    <Line yAxisId="left" type="monotone" dataKey="moyenne" name="Moyenne /20" stroke={COLORS.secondary} strokeWidth={3} dot={{ r: 5, fill: COLORS.secondary }} connectNulls />
                    <Line yAxisId="right" type="monotone" dataKey="reussite" name="Taux réussite %" stroke={COLORS.success} strokeWidth={3} strokeDasharray="5 5" dot={{ r: 5, fill: COLORS.success }} connectNulls />
                  </LineChart>
                </ResponsiveContainer>

                {/* Summary table */}
                <Box sx={{ mt: 3 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, color: '#1F2937' }}>Récapitulatif</Typography>
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow sx={{ background: '#F8FAFC' }}>
                          <TableCell sx={{ fontWeight: 700, fontSize: '0.78rem' }}>Évaluation</TableCell>
                          <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.78rem' }}>Moyenne</TableCell>
                          <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.78rem' }}>Taux réussite</TableCell>
                          <TableCell align="center" sx={{ fontWeight: 700, fontSize: '0.78rem' }}>Tendance</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {evolutionData.map((row, i) => {
                          const prev = i > 0 ? evolutionData[i - 1].moyenne : null;
                          const trend = prev !== null && row.moyenne !== null ? row.moyenne - prev : null;
                          return (
                            <TableRow key={row.name} sx={{ '&:hover': { background: '#F9FAFB' } }}>
                              <TableCell sx={{ fontSize: '0.82rem', fontWeight: 600 }}>{row.name}</TableCell>
                              <TableCell align="center" sx={{ fontWeight: 700, color: row.moyenne >= 10 ? COLORS.success : COLORS.danger, fontSize: '0.85rem' }}>
                                {row.moyenne !== null ? `${row.moyenne}/20` : '—'}
                              </TableCell>
                              <TableCell align="center" sx={{ fontSize: '0.82rem' }}>{row.reussite !== null ? `${row.reussite}%` : '—'}</TableCell>
                              <TableCell align="center">
                                {trend !== null ? (
                                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5 }}>
                                    {trend > 0 ? <TrendingUp sx={{ fontSize: 16, color: COLORS.success }} /> : trend < 0 ? <TrendingDown sx={{ fontSize: 16, color: COLORS.danger }} /> : <span style={{ fontSize: '0.75rem' }}>→</span>}
                                    <Typography variant="caption" sx={{ fontWeight: 700, color: trend > 0 ? COLORS.success : trend < 0 ? COLORS.danger : '#6B7280' }}>
                                      {trend !== 0 ? `${trend > 0 ? '+' : ''}${trend.toFixed(1)}` : 'stable'}
                                    </Typography>
                                  </Box>
                                ) : <Typography variant="caption" sx={{ color: '#9CA3AF' }}>—</Typography>}
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </TableContainer>
                </Box>
              </>
            )}
          </CardContent>
        )}
      </Card>

      {/* ── ADD EVALUATION DIALOG ──────────────────────────────────── */}
      <Dialog
        open={openAddDialog}
        onClose={() => setOpenAddDialog(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: { borderRadius: 3 },
        }}
      >
        <DialogTitle sx={{ fontWeight: 700, pb: 1 }}>➕ Nouvelle évaluation</DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 2 }}>
            <TextField
              label="Nom de l'évaluation"
              fullWidth size="small"
              value={newEvalForm.nom}
              onChange={e => setNewEvalForm(f => ({ ...f, nom: e.target.value }))}
            />
            <TextField
              select label="Type" fullWidth size="small"
              value={newEvalForm.type}
              onChange={e => setNewEvalForm(f => ({ ...f, type: e.target.value }))}
            >
              <MenuItem value="Devoir Surveillé">📝 Devoir Surveillé</MenuItem>
              <MenuItem value="Travaux Pratiques">🔬 Travaux Pratiques</MenuItem>
              <MenuItem value="Projet">🗂️ Projet</MenuItem>
              <MenuItem value="Examen Final">🎯 Examen Final</MenuItem>
              <MenuItem value="Séance en ligne">💻 Séance en ligne</MenuItem>
            </TextField>
            <TextField
              label="Date" type="date" fullWidth size="small"
              InputLabelProps={{ shrink: true }}
              inputProps={{ min: `${new Date().getFullYear()}-01-01` }}
              value={newEvalForm.date}
              onChange={e => setNewEvalForm(f => ({ ...f, date: e.target.value }))}
            />
            <TextField
              label="Coefficient" type="number" fullWidth size="small"
              inputProps={{ min: 1, max: 10 }}
              value={newEvalForm.coef}
              onChange={e => setNewEvalForm(f => ({ ...f, coef: e.target.value }))}
            />
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 1 }}>
          <Button onClick={() => setOpenAddDialog(false)} sx={{ textTransform: 'none' }}>
            Annuler
          </Button>
          <Button
            variant="contained"
            onClick={handleAddEvaluation}
            disabled={!newEvalForm.nom.trim()}
            sx={{
              textTransform: 'none',
              background: 'linear-gradient(135deg, #06D6A0 0%, #04B884 100%)',
              fontWeight: 700,
            }}
          >
            Créer
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default EnseignantNotes;
