import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  Box,
  Typography,
  Paper,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  IconButton,
  Tooltip,
  Chip,
  Select,
  MenuItem,
  FormControl,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';
import {
  Add as AddIcon,
  Folder as FolderIcon,
  Edit as EditIcon,
  Close as CloseIcon,
  Delete as DeleteIcon,
  ImportExport as ImportExportIcon,
  Settings as SettingsIcon,
  Refresh as RefreshIcon,
  MoreVert as MoreVertIcon,
  Fullscreen as FullscreenIcon,
  DragHandle as DragHandleIcon,
  ArrowUpward as ArrowUpwardIcon,
  ArrowDownward as ArrowDownwardIcon,
  ExpandMore as ExpandMoreIcon,
  ChevronRight as ChevronRightIcon,
  ViewSidebar as ViewSidebarIcon,
  UnfoldLess as UnfoldLessIcon,
  UnfoldMore as UnfoldMoreIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router';
import { RangeForm, RangeGrid, ImportExportDialog } from '../components';
import { useRanges, useRangeFolders } from '../hooks';
import type { Folder as FolderType } from '../hooks';
import { Position, Range, RangeType } from '../types';
import { generateRangeGrid } from '../utils/helpers';
import { filterRanges, sortRanges, RangeSortKey } from '../utils/rangeFilters';
import { EFFECTIVE_STACK_VALUES, POSITIONS, RANGE_TYPES, THEME_COLORS } from '../utils/constants';
import { useFocusMode } from '../contexts/FocusModeContext';
import { useColorSlots } from '../contexts';

// Types pour la gestion des dossiers (issus du hook de persistance)
type Folder = FolderType;

const Ranges: React.FC = () => {
  const navigate = useNavigate();
  const { setFocusMode } = useFocusMode();
  const { slots: colorSlots } = useColorSlots();
  const {
    ranges: backendRanges,
    loading,
    error,
    selectedRange,
    setSelectedRange,
    fetchRanges,
    createRange,
    updateRange,
    deleteRange,
    importRange,
    exportRange,
  } = useRanges();

  // Dossiers : arbre persistant (localStorage, clé par utilisateur)
  // géré par le hook useRangeFolders. La racine "Toutes les Ranges"
  // contient toutes les ranges non assignées à un sous-dossier.
  const allRangeIds = backendRanges.map((r) => r.id || 0);
  const { folders, createFolder, moveRangeToFolder } = useRangeFolders(allRangeIds);

  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [draggingRangeId, setDraggingRangeId] = useState<number | null>(null);
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);
  const [selectedRangeId, setSelectedRangeId] = useState<number | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Filtres et tri de la liste : recherche texte + critères position / stack /
  // type, appliqués soit au dossier courant, soit à toutes les ranges (overall).
  const [filterScope, setFilterScope] = useState<'folder' | 'all'>('folder');
  const [filterPosition, setFilterPosition] = useState<Position | 'all'>('all');
  const [filterStack, setFilterStack] = useState<number | 'all'>('all');
  const [filterType, setFilterType] = useState<RangeType | 'all'>('all');
  const [sortBy, setSortBy] = useState<RangeSortKey>('name');
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  // Affichage épuré : barre d'outils et panneau dossiers repliables, nœuds de
  // l'arbre de dossiers repliables individuellement.
  const [toolbarCollapsed, setToolbarCollapsed] = useState<boolean>(false);
  const [foldersPanelVisible, setFoldersPanelVisible] = useState<boolean>(true);
  const [collapsedFolderIds, setCollapsedFolderIds] = useState<Set<string>>(new Set());
  const [panelSizes] = useState({ left: 260, middle: 380, right: 500 });
  const [ghostRange, setGhostRange] = useState<{ id: number; x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // État pour les dialogues (compatibilité avec l'ancienne version)
  const [openFormDialog, setOpenFormDialog] = useState<boolean>(false);
  const [openImportExportDialog, setOpenImportExportDialog] = useState<boolean>(false);
  const [editingRange, setEditingRange] = useState<Range | null>(null);
  const [rangeToExport, setRangeToExport] = useState<Range | null>(null);

  // Sélectionner la racine par défaut une fois l'arbre disponible.
  useEffect(() => {
    if (!selectedFolderId && folders.length > 0) {
      setSelectedFolderId(folders[0].id);
    }
  }, [selectedFolderId, folders]);

  // Charger les ranges au montage
  useEffect(() => {
    fetchRanges();
  }, [fetchRanges]);

  // Debug logging DnD (console navigateur, préfixe [DnD]) pour diagnostiquer
  // le comportement réel du drag dans les navigateurs (ex: Brave).
  const dndLog = useCallback((msg: string, extra?: unknown) => {
    // eslint-disable-next-line no-console
    console.log(`[DnD] ${msg}`, extra !== undefined ? extra : '');
  }, []);

  // Log EVERY native DnD event at document level (capture), even the ones
  // React does not handle (dragenter, dragleave on the card, etc.).
  useEffect(() => {
    const types = ['dragstart', 'drag', 'dragenter', 'dragover', 'dragleave', 'drop', 'dragend'];
    const handler = (ev: Event) => {
      const e = ev as DragEvent;
      const t = e.target as HTMLElement | null;
      dndLog(`doc:${ev.type}`, {
        target: t
          ? `${t.tagName.toLowerCase()}[draggable=${t.getAttribute?.('draggable') ?? '?'}] "${(t.textContent || '').slice(0, 30)}"`
          : 'null',
        x: e.clientX,
        y: e.clientY,
        defaultPrevented: e.defaultPrevented,
        dtTypes: e.dataTransfer?.types ? Array.from(e.dataTransfer.types) : null,
        dropEffect: e.dataTransfer?.dropEffect ?? null,
      });
    };
    types.forEach((t) => document.addEventListener(t, handler, true));
    return () => types.forEach((t) => document.removeEventListener(t, handler, true));
  }, [dndLog]);

  // Document-level drag listener for ghost element to follow mouse anywhere
  useEffect(() => {
    if (!isDragging || !ghostRange) return;
    dndLog('mousemove ghost listener ATTACHED (isDragging=true)');
    const handleDocumentDrag = (e: any) => {
      setGhostRange({ ...ghostRange, x: e.clientX - 140, y: e.clientY - 30 });
    };
    document.addEventListener('mousemove', handleDocumentDrag);
    return () => {
      dndLog('mousemove ghost listener DETACHED');
      document.removeEventListener('mousemove', handleDocumentDrag);
    };
  }, [isDragging, ghostRange]);

  // Ghost follow during a REAL HTML5 drag: `dragover` fires at document level
  // on whatever is under the pointer (even outside the source card), whereas
  // `drag` events on the source and `mousemove` can be unreliable in some
  // browsers once the pointer leaves the source element.
  useEffect(() => {
    if (!isDragging) return;
    const onDocDragOver = (e: DragEvent) => {
      if (e.clientX === 0 && e.clientY === 0) return;
      setGhostRange((prev) => (prev ? { ...prev, x: e.clientX - 140, y: e.clientY - 30 } : prev));
    };
    document.addEventListener('dragover', onDocDragOver, true);
    return () => document.removeEventListener('dragover', onDocDragOver, true);
  }, [isDragging]);

  // Trouve un dossier par id en parcourant l'arbre.
  const findFolder = useCallback((nodes: Folder[], id: string | null): Folder | null => {
    if (!id) return null;
    for (const n of nodes) {
      if (n.id === id) return n;
      const found = findFolder(n.children, id);
      if (found) return found;
    }
    return null;
  }, []);

  // Obtenir le dossier sélectionné
  const selectedFolder = useMemo(
    () => findFolder(folders, selectedFolderId) || null,
    [folders, selectedFolderId, findFolder],
  );

  // Obtenir les ranges du dossier sélectionné
  const rangesInSelectedFolder = useMemo(() => {
    if (!selectedFolder) return [];
    return backendRanges.filter((r) => selectedFolder.rangeIds.includes(r.id || 0));
  }, [selectedFolder, backendRanges]);

  // Obtenir la range sélectionnée
  const selectedRangeFromState = useMemo(() => {
    return backendRanges.find((r) => r.id === selectedRangeId) || null;
  }, [backendRanges, selectedRangeId]);

  // Ranges de base selon la portée du filtre : dossier courant ou toutes les ranges
  const baseRanges = useMemo(
    () => (filterScope === 'folder' ? rangesInSelectedFolder : backendRanges),
    [filterScope, rangesInSelectedFolder, backendRanges],
  );

  // Filtrer puis trier les ranges
  const filteredRanges = useMemo(() => {
    const filtered = filterRanges(baseRanges, {
      query: searchQuery,
      position: filterPosition,
      stackBB: filterStack,
      rangeType: filterType,
    });
    return sortRanges(filtered, sortBy, sortAsc);
  }, [baseRanges, searchQuery, filterPosition, filterStack, filterType, sortBy, sortAsc]);

  // Créer un nouveau dossier (persistance via le hook). Insère dans le
  // parent sélectionné, ou à la racine si aucun parent.
  const handleCreateFolder = useCallback(() => {
    const name = prompt('Nom du nouveau dossier:', 'Nouveau Dossier');
    if (!name) return;
    // Crée dans le dossier sélectionné s'il existe, sinon sous la racine.
    const parentId = selectedFolderId || folders[0]?.id || null;
    createFolder(name, parentId);
  }, [selectedFolderId, folders, createFolder]);

  // --- Drag & drop : ranges -> dossiers (HTML5 natif, sans dépendance) ---
  // Ghost element dimensions (used for consistent offset calculation)
  const GHOST_WIDTH = 280;
  const GHOST_HEIGHT = 60;

  const handleRangeDragStart = useCallback(
    (rangeId: number, e: React.DragEvent) => {
      // Ne PAS appeler e.preventDefault() ici : un dragstart annulé fait échouer
      // toute l'opération de drag dans les navigateurs (aucun dragover/drop).
      dndLog('handler dragstart', {
        rangeId,
        x: e.clientX,
        y: e.clientY,
        target: (e.target as HTMLElement)?.tagName,
        defaultPreventedBefore: e.defaultPrevented,
      });
      e.stopPropagation();
      setDraggingRangeId(rangeId);
      setIsDragging(true);
      // Required for HTML5 DnD to work in most browsers
      e.dataTransfer.setData('text/plain', rangeId.toString());
      e.dataTransfer.effectAllowed = 'move';
      // Create ghost element for visual feedback - use ghost dimensions for consistent offset
      setGhostRange({
        id: rangeId,
        x: e.clientX - GHOST_WIDTH / 2,
        y: e.clientY - GHOST_HEIGHT / 2,
      });
      dndLog('handler dragstart done', {
        effectAllowed: e.dataTransfer.effectAllowed,
        types: e.dataTransfer.types ? Array.from(e.dataTransfer.types) : null,
        payload:
          typeof e.dataTransfer.getData === 'function'
            ? e.dataTransfer.getData('text/plain')
            : null,
      });
    },
    [dndLog],
  );

  const handleRangeDrag = useCallback(
    (e: React.DragEvent) => {
      dndLog('handler drag', { x: e.clientX, y: e.clientY, ghost: !!ghostRange, isDragging });
      if (ghostRange && isDragging) {
        e.stopPropagation();
        // Ghost element is 280x60px, so offset by half width (140) and half height (30)
        setGhostRange({ ...ghostRange, x: e.clientX - 140, y: e.clientY - 30 });
      }
    },
    [ghostRange, isDragging, dndLog],
  );

  // Remet à zéro tout l'état de drag (ghost compris). Utilisé par dragend ET
  // par drop : après un drop, la carte source peut être démontée (la range
  // quitte le dossier affiché), auquel cas le dragend émis sur le nœud détaché
  // n'atteint jamais React et le ghost resterait affiché indéfiniment.
  const resetDragState = useCallback(() => {
    setDraggingRangeId(null);
    setDragOverFolderId(null);
    setGhostRange(null);
    setIsDragging(false);
  }, []);

  // Safety nets (bubble phase on document, so they run AFTER React handlers):
  // whatever the browser does, drag state can never get stuck — a dragend seen
  // anywhere, or any new mousedown, clears the ghost. This guarantees the ghost
  // never stays visible if a drag is aborted without React seeing the dragend
  // (e.g. source node detached mid-drag).
  useEffect(() => {
    const onDocDragEnd = () => {
      dndLog('safety: document dragend -> resetDragState');
      resetDragState();
    };
    const onDocMouseDown = () => {
      dndLog('safety: document mousedown -> resetDragState');
      resetDragState();
    };
    document.addEventListener('dragend', onDocDragEnd);
    document.addEventListener('mousedown', onDocMouseDown);
    return () => {
      document.removeEventListener('dragend', onDocDragEnd);
      document.removeEventListener('mousedown', onDocMouseDown);
    };
  }, [resetDragState, dndLog]);

  const handleRangeDragEnd = useCallback(
    (e: React.DragEvent) => {
      dndLog('handler dragend', {
        x: e.clientX,
        y: e.clientY,
        target: (e.target as HTMLElement)?.tagName,
        targetConnected: (e.target as HTMLElement)?.isConnected,
        draggingRangeId,
      });
      resetDragState();
    },
    [resetDragState, dndLog, draggingRangeId],
  );

  const handleFolderDragOver = useCallback(
    (e: React.DragEvent, folderId: string) => {
      // Accepte le drag si une range est en cours de drag (state) ou si le
      // payload dataTransfer l'identifie (source fiable côté navigateur).
      const types = e.dataTransfer?.types ? Array.from(e.dataTransfer.types) : [];
      const isRangeDrag = draggingRangeId !== null || types.includes('text/plain');
      dndLog('handler folder dragover', {
        folderId,
        isRangeDrag,
        draggingRangeId,
        types,
        x: e.clientX,
        y: e.clientY,
        defaultPreventedBefore: e.defaultPrevented,
      });
      if (!isRangeDrag) return;
      e.preventDefault(); // autorise le drop
      e.dataTransfer.dropEffect = 'move';
      if (dragOverFolderId !== folderId) setDragOverFolderId(folderId);
    },
    [draggingRangeId, dragOverFolderId, dndLog],
  );

  const handleFolderDragLeave = useCallback(
    (folderId: string) => {
      dndLog('handler folder dragleave', { folderId });
      setDragOverFolderId((prev) => (prev === folderId ? null : prev));
    },
    [dndLog],
  );

  const handleFolderDrop = useCallback(
    (e: React.DragEvent, folderId: string) => {
      dndLog('handler folder drop', {
        folderId,
        draggingRangeId,
        types: e.dataTransfer?.types ? Array.from(e.dataTransfer.types) : null,
        x: e.clientX,
        y: e.clientY,
      });
      e.preventDefault();
      e.stopPropagation();
      // Lit l'id de la range depuis le payload dataTransfer (disponible au
      // drop), avec repli sur le state si le payload est illisible.
      let rangeId = draggingRangeId;
      if (e.dataTransfer && typeof e.dataTransfer.getData === 'function') {
        const payload = e.dataTransfer.getData('text/plain');
        const parsed = Number(payload);
        if (payload && Number.isInteger(parsed)) rangeId = parsed;
      }
      dndLog('handler folder drop: resolved rangeId', { rangeId, folderId });
      if (rangeId !== null) {
        moveRangeToFolder(rangeId, folderId);
        // Ne pas changer de dossier, garder la sélection actuelle
        // pour que l'image reste visible dans le panneau droit
      }
      // Nettoie tout l'état de drag ici (pas seulement via dragend) : si la
      // carte a été démontée par le déplacement, dragend n'atteindra pas React.
      resetDragState();
    },
    [draggingRangeId, moveRangeToFolder, resetDragState, dndLog],
  );

  // Sélectionner un dossier
  const handleSelectFolder = useCallback((folderId: string) => {
    setSelectedFolderId(folderId);
    setSelectedRangeId(null);
  }, []);

  // Sélectionner une range (nouvelle version)
  const handleSelectRangeNew = useCallback((rangeId: number) => {
    setSelectedRangeId(rangeId);
  }, []);

  // Ouvrir une range dans l'éditeur
  const handleOpenRange = useCallback(
    (rangeId: number) => {
      navigate(`/ranges/${rangeId}/edit`);
    },
    [navigate],
  );

  // Créer une nouvelle range
  const handleCreateRange = useCallback(
    async (rangeData: Omit<Range, 'id' | 'created_at' | 'updated_at'>) => {
      const newRange = await createRange(rangeData);
      if (newRange) {
        setOpenFormDialog(false);
        fetchRanges();
        navigate(`/ranges/${newRange.id}/edit`);
      }
    },
    [createRange, fetchRanges, navigate],
  );

  // Mettre à jour une range
  const handleUpdateRange = useCallback(
    async (rangeData: Partial<Range>) => {
      if (editingRange?.id) {
        const updatedRange = await updateRange(editingRange.id, rangeData);
        if (updatedRange) {
          setOpenFormDialog(false);
          setEditingRange(null);
          fetchRanges();
        }
      }
    },
    [editingRange, updateRange, fetchRanges],
  );

  // Ouvrir le dialogue d'import/export
  const handleOpenImportExport = useCallback((range?: Range) => {
    setRangeToExport(range || null);
    setOpenImportExportDialog(true);
  }, []);

  // Gérer l'import
  const handleImport = useCallback(
    async (content: string, format: 'json' | 'text' | 'csv') => {
      await importRange(content, format);
      fetchRanges();
    },
    [importRange, fetchRanges],
  );

  // Gérer l'export
  const handleExport = useCallback(
    async (range: Range, format: 'json' | 'text' | 'csv') => {
      const result = await exportRange(range.id!, format);
      if (result) {
        // Télécharger le fichier
        const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${range.name.replace(/\s+/g, '_')}_${format}.${format}`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      }
    },
    [exportRange],
  );

  // Fermer le dialogue de formulaire
  const handleCloseFormDialog = useCallback(() => {
    setOpenFormDialog(false);
    setEditingRange(null);
  }, []);

  // Fermer le dialogue d'import/export
  const handleCloseImportExportDialog = useCallback(() => {
    setOpenImportExportDialog(false);
    setRangeToExport(null);
  }, []);

  // Ouvrir le formulaire de création pour le bouton du panneau central.
  // On conserve le comportement dialog de l'ancienne page Ranges (et les
  // contrats des tests E2E qui attendent l'ouverture d'un .MuiDialog-root)
  // plutôt que la navigation vers /ranges/new.
  const handleCreateRangeNew = useCallback(() => {
    setEditingRange(null);
    setOpenFormDialog(true);
  }, []);

  // Replie/déplie un nœud de l'arbre de dossiers.
  const toggleFolderCollapse = useCallback((folderId: string) => {
    setCollapsedFolderIds((prev) => {
      const next = new Set(prev);
      if (next.has(folderId)) next.delete(folderId);
      else next.add(folderId);
      return next;
    });
  }, []);

  // Rendu d'un dossier dans l'arbre. Cible de drop pour le drag-and-drop des
  // ranges : on met en surbrillance le dossier survolé pendant le drag.
  // Les dossiers ayant des enfants peuvent être repliés via un chevron.
  const renderFolder = (folder: Folder, depth = 0) => {
    const isDropTarget = draggingRangeId !== null && dragOverFolderId === folder.id;
    const hasChildren = folder.children.length > 0;
    const isCollapsed = collapsedFolderIds.has(folder.id);
    return (
      <Box key={folder.id} sx={{ pl: depth * 2 }}>
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 0.5,
            p: 1,
            borderRadius: 1,
            cursor: 'pointer',
            backgroundColor: isDropTarget
              ? 'rgba(16, 185, 129, 0.24)'
              : selectedFolderId === folder.id
                ? 'rgba(16, 185, 129, 0.14)'
                : 'transparent',
            border: isDropTarget ? `1px dashed ${THEME_COLORS.primary}` : '1px solid transparent',
            transition: 'background-color 0.15s ease, border-color 0.15s ease',
            '&:hover': {
              backgroundColor: 'rgba(255, 255, 255, 0.04)',
            },
          }}
          draggable={false}
          onClick={() => handleSelectFolder(folder.id)}
          onDragOver={(e) => handleFolderDragOver(e, folder.id)}
          onDragLeave={() => handleFolderDragLeave(folder.id)}
          onDrop={(e) => handleFolderDrop(e, folder.id)}
        >
          {hasChildren ? (
            <IconButton
              size="small"
              data-testid={`collapse-folder-${folder.id}`}
              onClick={(e) => {
                e.stopPropagation();
                toggleFolderCollapse(folder.id);
              }}
              sx={{ p: 0.25 }}
            >
              {isCollapsed ? (
                <ChevronRightIcon fontSize="small" />
              ) : (
                <ExpandMoreIcon fontSize="small" />
              )}
            </IconButton>
          ) : (
            <Box sx={{ width: 28 }} />
          )}
          <FolderIcon fontSize="small" />
          <Typography variant="body2" noWrap>
            {folder.name}
          </Typography>
          {folder.rangeIds.length > 0 && (
            <Typography variant="caption" color="text.disabled" sx={{ ml: 'auto' }}>
              {folder.rangeIds.length}
            </Typography>
          )}
        </Box>
        {!isCollapsed && folder.children.map((child) => renderFolder(child, depth + 1))}
      </Box>
    );
  };

  // Panneau gauche (arbre des dossiers)
  const LeftPanel = () => (
    <Paper
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: THEME_COLORS.paperElevated,
        borderRight: `1px solid ${THEME_COLORS.border}`,
      }}
    >
      <Box sx={{ p: 2, pb: 1 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
          Dossiers
        </Typography>
      </Box>

      <Box sx={{ flex: 1, overflow: 'auto', p: 1.5 }}>
        {folders.filter((f) => f.parentId === null).map((folder) => renderFolder(folder))}
      </Box>

      <Box sx={{ p: 1.5, pt: 1 }}>
        <Button
          fullWidth
          variant="outlined"
          startIcon={<FolderIcon />}
          onClick={handleCreateFolder}
          size="small"
        >
          Nouveau Dossier
        </Button>
      </Box>
    </Paper>
  );

  // Panneau du milieu (liste des ranges)
  const MiddlePanel = () => (
    <Paper
      sx={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: THEME_COLORS.paperElevated,
        borderRight: `1px solid ${THEME_COLORS.border}`,
      }}
    >
      <Box sx={{ p: 2, pb: 1 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
          Ranges ({filteredRanges.length})
        </Typography>
      </Box>

      <Box sx={{ flex: 1, overflow: 'auto', p: 2, pt: 1 }}>
        {filteredRanges.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', p: 2 }}>
            Aucune range trouvée
          </Typography>
        ) : (
          filteredRanges.map((range) => (
            <Box
              key={range.id}
              draggable="true"
              onDragStart={(e) => handleRangeDragStart(range.id || 0, e)}
              onDrag={handleRangeDrag}
              onDragEnd={handleRangeDragEnd}
              sx={{
                p: 1.25,
                mb: 1,
                border: `1px solid ${THEME_COLORS.border}`,
                borderRadius: 1.5,
                cursor: draggingRangeId === range.id ? 'grabbing' : 'grab',
                opacity: draggingRangeId === range.id ? 0.5 : 1,
                backgroundColor:
                  selectedRangeId === range.id ? 'rgba(16, 185, 129, 0.08)' : THEME_COLORS.paper,
                transition: 'all 0.2s ease',
                '&:hover': {
                  backgroundColor: 'rgba(255, 255, 255, 0.04)',
                  borderColor: THEME_COLORS.borderStrong,
                },
              }}
              onClick={() => handleSelectRangeNew(range.id || 0)}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <DragHandleIcon sx={{ opacity: 0.5, fontSize: 14 }} />
                <Typography
                  variant="subtitle2"
                  noWrap
                  sx={{ fontWeight: 600, fontSize: '0.85rem', flex: 1 }}
                >
                  {range.name}
                </Typography>
                <Typography variant="caption" color="text.disabled" sx={{ flexShrink: 0 }}>
                  {Object.keys(range.hands).length} mains
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.75 }}>
                <Chip
                  label={
                    RANGE_TYPES.find((t) => t.value === range.range_type)?.label ?? range.range_type
                  }
                  size="small"
                  variant="outlined"
                  color="primary"
                  sx={{ height: 20, fontSize: 11 }}
                />
                <Chip
                  label={range.position}
                  size="small"
                  variant="outlined"
                  color="secondary"
                  sx={{ height: 20, fontSize: 11 }}
                />
                <Chip
                  label={
                    range.effective_stack_bb != null ? `${range.effective_stack_bb} BB` : 'Stack —'
                  }
                  size="small"
                  variant="outlined"
                  sx={{ height: 20, fontSize: 11 }}
                />
              </Box>
            </Box>
          ))
        )}
      </Box>

      <Box sx={{ p: 1, pt: 0 }}>
        <Button
          fullWidth
          variant="contained"
          startIcon={<AddIcon />}
          onClick={handleCreateRangeNew}
          size="small"
          color="primary"
          data-testid="new-range-button"
        >
          Nouvelle Range
        </Button>
      </Box>
    </Paper>
  );

  // Supprimer une range depuis l'aperçu
  const handleDeleteFromPreview = useCallback(
    async (range: Range) => {
      if (range.id && window.confirm('Êtes-vous sûr de vouloir supprimer cette range ?')) {
        await deleteRange(range.id);
        setSelectedRangeId(null);
        setSelectedRange(null);
        fetchRanges();
      }
    },
    [deleteRange, setSelectedRange, fetchRanges],
  );

  // Panneau droit (aperçu de la range)
  const RightPanel = () => {
    const displayRange = selectedRangeFromState || selectedRange;

    return (
      <Paper
        sx={{
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: THEME_COLORS.paperElevated,
        }}
      >
        {displayRange ? (
          <>
            <Box sx={{ p: 2, pb: 1 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>
                  {displayRange.name}
                </Typography>
                <Box sx={{ display: 'flex', gap: 1 }}>
                  <Tooltip title="Modifier">
                    <IconButton size="small" onClick={() => handleOpenRange(displayRange.id || 0)}>
                      <EditIcon />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Exporter">
                    <IconButton size="small" onClick={() => handleOpenImportExport(displayRange)}>
                      <ImportExportIcon />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Supprimer">
                    <IconButton
                      size="small"
                      color="error"
                      onClick={() => handleDeleteFromPreview(displayRange)}
                    >
                      <DeleteIcon />
                    </IconButton>
                  </Tooltip>
                  <Tooltip title="Fermer">
                    <IconButton size="small" onClick={() => setSelectedRangeId(null)}>
                      <CloseIcon />
                    </IconButton>
                  </Tooltip>
                </Box>
              </Box>

              <Box sx={{ mt: 1 }}>
                <Chip
                  label={displayRange.range_type}
                  size="small"
                  variant="outlined"
                  color="primary"
                />
                <Chip
                  label={displayRange.position}
                  size="small"
                  variant="outlined"
                  color="secondary"
                  sx={{ ml: 1 }}
                />
                <Chip
                  label={
                    displayRange.effective_stack_bb != null
                      ? `${displayRange.effective_stack_bb} BB`
                      : 'Stack non défini'
                  }
                  size="small"
                  variant="outlined"
                  sx={{ ml: 1 }}
                />
                <Chip
                  label={`${Object.keys(displayRange.hands).length} mains`}
                  size="small"
                  variant="outlined"
                  sx={{ ml: 1 }}
                />
              </Box>
            </Box>

            <Box sx={{ px: 2, py: 1, borderBottom: `1px solid ${THEME_COLORS.border}` }}>
              {displayRange.description && (
                <Typography variant="body2" color="text.secondary">
                  {displayRange.description}
                </Typography>
              )}
            </Box>

            <Box sx={{ flex: 1, p: 2, overflow: 'auto' }}>
              <Typography variant="subtitle2" gutterBottom>
                Grille de la Range
              </Typography>
              <RangeGrid
                grid={generateRangeGrid(displayRange.hands, colorSlots)}
                editable={false}
                cellSize={35}
              />
            </Box>
          </>
        ) : (
          <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Typography variant="body1" color="text.secondary">
              Sélectionnez une range pour voir ses détails
            </Typography>
          </Box>
        )}
      </Paper>
    );
  };

  // Barre de filtres en haut de page, sur toute la largeur : recherche texte,
  // filtre par position (chips, comme des onglets), stack, type de range,
  // portée (dossier courant / overall) et tri. Appelée comme une fonction pour
  // garder un DOM stable, comme les panneaux.
  const FilterBar = () => (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 1.5,
        px: 2,
        py: 1.25,
        backgroundColor: THEME_COLORS.paperElevated,
        borderBottom: `1px solid ${THEME_COLORS.border}`,
      }}
    >
      <Paper
        component="input"
        sx={{
          p: '8px 12px',
          width: 220,
          flexShrink: 0,
          backgroundColor: THEME_COLORS.paper,
          border: `1px solid ${THEME_COLORS.border}`,
          borderRadius: 1,
        }}
        placeholder="Rechercher une range..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
      />

      {/* Filtre par position sous forme de chips (style onglets) */}
      <Box
        data-testid="filter-position-select"
        sx={{ display: 'flex', gap: 0.5, flex: 1, minWidth: 200, overflowX: 'auto' }}
      >
        <Chip
          label="Toutes"
          size="small"
          clickable
          data-testid="filter-position-all"
          variant={filterPosition === 'all' ? 'filled' : 'outlined'}
          color={filterPosition === 'all' ? 'primary' : 'default'}
          onClick={() => setFilterPosition('all')}
        />
        {POSITIONS.map((pos) => (
          <Chip
            key={pos.value}
            label={pos.label}
            size="small"
            clickable
            data-testid={`filter-position-${pos.value}`}
            variant={filterPosition === pos.value ? 'filled' : 'outlined'}
            color={filterPosition === pos.value ? 'primary' : 'default'}
            onClick={() => setFilterPosition(pos.value as Position)}
          />
        ))}
      </Box>

      <FormControl size="small" sx={{ minWidth: 110 }}>
        <Select
          value={filterStack}
          onChange={(e) => {
            const v = e.target.value;
            setFilterStack(v === 'all' ? 'all' : Number(v));
          }}
          data-testid="filter-stack-select"
          displayEmpty
        >
          <MenuItem value="all">Tous stacks</MenuItem>
          {EFFECTIVE_STACK_VALUES.map((value) => (
            <MenuItem key={value} value={value}>
              {value} BB
            </MenuItem>
          ))}
        </Select>
      </FormControl>

      <FormControl size="small" sx={{ minWidth: 110 }}>
        <Select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value as RangeType | 'all')}
          data-testid="filter-type-select"
          displayEmpty
        >
          <MenuItem value="all">Tous types</MenuItem>
          {RANGE_TYPES.map((type) => (
            <MenuItem key={type.value} value={type.value}>
              {type.label}
            </MenuItem>
          ))}
        </Select>
      </FormControl>

      {/* Portée des filtres : dossier courant ou toutes les ranges (overall) */}
      <ToggleButtonGroup
        exclusive
        size="small"
        value={filterScope}
        onChange={(_e, value) => value && setFilterScope(value)}
        data-testid="filter-scope-toggle"
      >
        <ToggleButton value="folder" data-testid="filter-scope-folder" sx={{ px: 1 }}>
          Dossier courant
        </ToggleButton>
        <ToggleButton value="all" data-testid="filter-scope-all" sx={{ px: 1 }}>
          Overall
        </ToggleButton>
      </ToggleButtonGroup>

      <FormControl size="small" sx={{ minWidth: 130 }}>
        <Select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as RangeSortKey)}
          data-testid="sort-select"
        >
          <MenuItem value="name">Tri : Nom</MenuItem>
          <MenuItem value="position">Tri : Position</MenuItem>
          <MenuItem value="stack">Tri : Stack</MenuItem>
          <MenuItem value="hands">Tri : Nb mains</MenuItem>
        </Select>
      </FormControl>

      <IconButton
        size="small"
        onClick={() => setSortAsc((prev) => !prev)}
        data-testid="sort-direction-button"
        sx={{ border: `1px solid ${THEME_COLORS.border}`, borderRadius: 1 }}
      >
        {sortAsc ? <ArrowUpwardIcon fontSize="small" /> : <ArrowDownwardIcon fontSize="small" />}
      </IconButton>
    </Box>
  );

  if (loading) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography>Chargement des ranges...</Typography>
      </Box>
    );
  }

  if (error) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography color="error">{error}</Typography>
      </Box>
    );
  }

  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Barre d'outils (repliable en une fine bande via le bouton déplier/replier) */}
      {toolbarCollapsed ? (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            px: 2,
            py: 0.5,
            backgroundColor: THEME_COLORS.paperElevated,
            borderBottom: `1px solid ${THEME_COLORS.border}`,
          }}
        >
          <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
            Gestion des Ranges
          </Typography>
          <Tooltip title="Déplier la barre d'outils">
            <IconButton
              size="small"
              data-testid="toggle-toolbar"
              onClick={() => setToolbarCollapsed(false)}
            >
              <UnfoldMoreIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </Box>
      ) : (
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            p: 1,
            gap: 1,
            backgroundColor: THEME_COLORS.paperElevated,
            borderBottom: `1px solid ${THEME_COLORS.border}`,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              Gestion des Ranges
            </Typography>
            <Tooltip title="Actualiser">
              <IconButton size="small" onClick={() => fetchRanges()} disabled={loading}>
                <RefreshIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Importer/Exporter">
              <Button
                variant="outlined"
                startIcon={<ImportExportIcon />}
                onClick={() => handleOpenImportExport()}
                size="small"
                color="inherit"
              >
                Importer/Exporter
              </Button>
            </Tooltip>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Tooltip title={foldersPanelVisible ? 'Masquer les dossiers' : 'Afficher les dossiers'}>
              <IconButton
                size="small"
                data-testid="toggle-folders-panel"
                onClick={() => setFoldersPanelVisible((prev) => !prev)}
              >
                <ViewSidebarIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Mode Focus (Ctrl+M)">
              <IconButton size="small" onClick={() => setFocusMode(true)}>
                <FullscreenIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Paramètres">
              <IconButton size="small">
                <SettingsIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Menu">
              <IconButton size="small">
                <MoreVertIcon fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Replier la barre d'outils">
              <IconButton
                size="small"
                data-testid="toggle-toolbar"
                onClick={() => setToolbarCollapsed(true)}
              >
                <UnfoldLessIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>
      )}

      {/* Barre de filtres en haut, sur toute la largeur */}
      {FilterBar()}

      {/* Contenu principal */}
      <Box sx={{ flex: 1, display: 'flex', overflow: 'hidden', position: 'relative' }}>
        {/* Ghost range element for drag visual feedback.
            Rendered in a portal to document.body on purpose: as a keyless
            conditional child of this panel it would shift the children indexes
            on mount/update and React would REPLACE the panel DOM nodes —
            including the drag source card and the folder drop targets — which
            cancels native HTML5 drags in real browsers (Brave/Chromium). */}
        {ghostRange &&
          isDragging &&
          createPortal(
            <Box
              data-testid="range-ghost-element"
              data-x={ghostRange.x}
              data-y={ghostRange.y}
              sx={{
                position: 'fixed',
                left: `${ghostRange.x}px`,
                top: `${ghostRange.y}px`,
                width: 280,
                height: 60,
                backgroundColor: THEME_COLORS.paper,
                border: `1px dashed ${THEME_COLORS.primary}`,
                borderRadius: 1,
                opacity: 0.7,
                pointerEvents: 'none',
                zIndex: 9999,
                boxShadow: `0 4px 12px rgba(0, 0, 0, 0.3)`,
                display: 'flex',
                alignItems: 'center',
                p: 1.5,
              }}
            >
              <DragHandleIcon sx={{ mr: 1, opacity: 0.6, fontSize: 16 }} />
              <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.primary' }}>
                {backendRanges.find((r) => r.id === ghostRange.id)?.name || 'Range'}
              </Typography>
            </Box>,
            document.body,
          )}

        {foldersPanelVisible && (
          <Box
            sx={{
              flex: `0 0 ${panelSizes.left}px`,
              minWidth: 200,
              height: '100%',
              overflow: 'hidden',
              transition: 'flex 0.2s ease',
            }}
          >
            {/* Appelés comme des fonctions (et non <LeftPanel />) : définis inline,
                ils auraient une identité différente à chaque render et React
                remplacerait tout leur sous-DOM — y compris la carte source du drag,
                ce qui annule le drag natif dans les vrais navigateurs. */}
            {LeftPanel()}
          </Box>
        )}

        <Box
          sx={{
            flex: `0 0 ${panelSizes.middle}px`,
            minWidth: 280,
            height: '100%',
            overflow: 'hidden',
            borderLeft: foldersPanelVisible ? `1px solid ${THEME_COLORS.border}` : 'none',
            borderRight: `1px solid ${THEME_COLORS.border}`,
          }}
        >
          {MiddlePanel()}
        </Box>

        <Box
          sx={{
            flex: 1,
            minWidth: 300,
            height: '100%',
            overflow: 'hidden',
          }}
        >
          {RightPanel()}
        </Box>
      </Box>

      {/* Dialogue pour créer/modifier une range (compatibilité avec l'ancienne version) */}
      <Dialog open={openFormDialog} onClose={handleCloseFormDialog} maxWidth="md" fullWidth>
        <DialogTitle>{editingRange ? 'Modifier la Range' : 'Nouvelle Range'}</DialogTitle>
        <DialogContent>
          <RangeForm
            range={editingRange}
            onSubmit={editingRange ? handleUpdateRange : handleCreateRange}
            onCancel={handleCloseFormDialog}
            existingRangeNames={backendRanges.map((r) => r.name)}
          />
        </DialogContent>
      </Dialog>

      {/* Dialogue pour importer/exporter */}
      <ImportExportDialog
        open={openImportExportDialog}
        onClose={handleCloseImportExportDialog}
        onImport={handleImport}
        onExport={handleExport}
        rangeToExport={rangeToExport}
      />
    </Box>
  );
};

export default Ranges;
