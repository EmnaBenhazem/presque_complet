import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { createTheme } from '@mui/material/styles';

const AppearanceContext = createContext();

export const useAppearance = () => {
  const ctx = useContext(AppearanceContext);
  if (!ctx) throw new Error('useAppearance must be used inside AppearanceProvider');
  return ctx;
};

const buildTheme = (mode) => {
  const dark = mode === 'dark';
  // Palette sombre douce, teintée bleu nuit (cohérente avec la marque)
  const DARK = {
    bg:      '#0E1726',
    paper:   '#16203A',
    paper2:  '#1B2740',
    border:  '#2A3A57',
    hover:   '#212F4C',
    text:    '#E8EEF7',
    text2:   '#94A6C2',
  };
  return createTheme({
    palette: {
      mode,
      primary:    { main: '#4D9FFF', light: '#85BFFF', dark: '#1A6FD4' },
      secondary:  { main: '#06D6A0' },
      error:      { main: '#EF4444' },
      warning:    { main: '#FF6B35' },
      success:    { main: '#06D6A0' },
      divider:    dark ? DARK.border : '#E5E7EB',
      background: dark ? { default: DARK.bg, paper: DARK.paper } : { default: '#F8FAFC', paper: '#FFFFFF' },
      text:       dark ? { primary: DARK.text, secondary: DARK.text2 } : { primary: '#1F2937', secondary: '#64748B' },
    },
    typography: {
      fontFamily: '"Outfit", "Inter", "Roboto", "Helvetica", "Arial", sans-serif',
      button: { textTransform: 'none', fontWeight: 600 },
    },
    shape: { borderRadius: 12 },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          ':root': { colorScheme: dark ? 'dark' : 'light' },
          body: { transition: 'background 0.3s ease, color 0.3s ease' },
        },
      },
      MuiPaper:  { styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiCard: {
        styleOverrides: {
          root: { backgroundImage: 'none', boxShadow: 'none',
            ...(dark && { backgroundColor: DARK.paper, border: `1px solid ${DARK.border}` }) },
        },
      },
      MuiAppBar: { styleOverrides: { root: dark ? { backgroundColor: DARK.paper, color: DARK.text, backgroundImage: 'none' } : {} } },
      MuiButton: { styleOverrides: { root: { textTransform: 'none', fontWeight: 600, borderRadius: 50 } } },
      MuiTableCell: { styleOverrides: {
        root: dark ? { borderColor: DARK.border, color: DARK.text } : {},
        head: dark ? { backgroundColor: DARK.paper2, color: DARK.text } : {},
      } },
      MuiOutlinedInput: { styleOverrides: {
        root: dark ? { backgroundColor: DARK.paper2 } : {},
        notchedOutline: dark ? { borderColor: DARK.border } : {},
      } },
      MuiDivider: { styleOverrides: { root: dark ? { borderColor: DARK.border } : {} } },
      MuiTooltip: { styleOverrides: { tooltip: dark ? { backgroundColor: '#0A1120', border: `1px solid ${DARK.border}` } : {} } },
      MuiTableContainer: { styleOverrides: { root: dark ? { backgroundColor: 'transparent' } : {} } },
    },
  });
};

const LANGS = [
  { code: 'fr', label: 'Français', flag: '🇫🇷', dir: 'ltr' },
  { code: 'ar', label: 'العربية',  flag: '🇹🇳', dir: 'rtl' },
  { code: 'en', label: 'English',  flag: '🇬🇧', dir: 'ltr' },
];

export { LANGS };

export const AppearanceProvider = ({ children }) => {
  const [mode,     setMode]     = useState(() => localStorage.getItem('app-theme')    || 'light');
  const [language, setLanguage] = useState(() => localStorage.getItem('app-language') || 'fr');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', mode);
    document.body.setAttribute('data-theme', mode);
    localStorage.setItem('app-theme', mode);
  }, [mode]);

  useEffect(() => {
    const lang = LANGS.find(l => l.code === language) || LANGS[0];
    document.documentElement.lang = lang.code;
    document.documentElement.dir  = lang.dir;
    localStorage.setItem('app-language', language);
  }, [language]);

  const toggleMode  = () => setMode(m => m === 'light' ? 'dark' : 'light');
  const theme       = useMemo(() => buildTheme(mode), [mode]);

  return (
    <AppearanceContext.Provider value={{ mode, toggleMode, setMode, language, setLanguage, theme }}>
      {children}
    </AppearanceContext.Provider>
  );
};
