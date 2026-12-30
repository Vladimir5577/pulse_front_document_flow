'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Button } from '@heroui/react';
import {
  ArrowsRotateLeft,
  Check,
  ChevronLeft,
  Lock,
  MagnifierMinus,
  MagnifierPlus,
  Moon,
  Star,
  Sun,
} from '@gravity-ui/icons';
import {
  CONSTELLATION_NODES,
  CONSTELLATION_NODE_BY_ID,
  EPOCH_CORES,
  EPOCH_CORE_BY_ID,
  EPOCHS,
  MILESTONES,
} from './balanceData';
import {
  CONSTELLATION_FAMILY_ORDER,
  CONSTELLATION_FAMILY_STYLES,
  CONSTELLATION_GRID_SCALE_X,
  EPOCH_CORE_RADIUS_PX,
  EPOCH_SECTOR_VISUALS,
  PARALLAX_FAR_STARS,
  PARALLAX_NEAR_STARS,
  SHARED_CONSTELLATION_LAYOUT,
  buildRegularPolygonPoints,
  buildStarPolygonPoints,
  computeLineageHighlightIds,
  computeNodeVisualRadius,
  createBezierConnectionPath,
  describeCircularArcPath,
  formatConstellationNodeEffects,
  formatEpochCoreGrants,
  resolveConstellationFamilyId,
  resolvePrerequisiteDisplayTitle,
  type ConstellationFamilyId,
} from './constellationVisuals';
import {
  canBuyNode,
  clamp,
  computeEpochNodeMasteryRatio,
  computeEpochResonanceMultiplier,
  formatBigNumber,
  formatDuration,
  getLitIndex,
  getM9LawsStatus,
  isCoreLit,
  purchasedCountInEpoch,
  recommendNodes,
  resolveStats,
} from './formulas';
import { DEFAULT_PULSE_CANVAS_PALETTE, readPulseCanvasPalette } from './renderer';
import styles from './SingularityGame.module.css';
import { sharedCelestialSpriteAtlas } from './spriteAtlas';
import type {
  ConstellationNode,
  EpochCore,
  PulseCanvasPalette,
  SingularitySaveData,
} from './types';

interface ConstellationMapProps {
  save: SingularitySaveData;
  isFullscreenOverlay?: boolean;
  onPurchaseNode: (nodeId: string) => void;
  onToggleDarkBackdrop?: () => void;
  onClose: () => void;
}

interface ViewportTransform {
  zoom: number;
  panX: number;
  panY: number;
}

interface HoveredNodeTooltipState {
  targetId: string;
  screenX: number;
  screenY: number;
}

interface PurchaseBurstEffect {
  burstKey: number;
  worldX: number;
  worldY: number;
  accentColor: string;
}

type EdgeVisualStatus = 'studied' | 'available' | 'bridge' | 'locked';

interface ConstellationEdgePath {
  edgeKey: string;
  sourceId: string;
  targetId: string;
  pathData: string;
  status: EdgeVisualStatus;
  accentColor: string;
  isVisible: boolean;
}

const MIN_MAP_ZOOM = 0.42;
const MAX_MAP_ZOOM = 1.95;
const DEFAULT_MAP_ZOOM = 0.82;

const CATEGORY_LABELS: Record<ConstellationNode['category'], string> = {
  numeric: 'Параметры',
  direct_mechanic: 'Механика',
  synergy: 'Синергия',
  big_node: 'Ключевой узел',
};

const EVENT_LABELS: Record<string, string> = {
  matter_stream: 'Потоки материи',
  comet: 'Белые и магнитные метеоры',
  em_anomaly: 'Электромагнитные дуги',
  gravity_anomaly: 'Гравитационные волны',
  eruption: 'Звёздные выбросы',
  cataclysm: 'Сверхновые пульсары',
};

const AFFIX_LABELS: Record<string, string> = {
  rare_gold: 'Золотые тела',
  rare_diamond: 'Алмазные тела',
  captured: 'Орбитальный захват',
};

const DARK_STAR_PALETTE = ['#f8fafc', '#bae6fd', '#fde68a', '#ddd6fe'] as const;
const LIGHT_STAR_PALETTE = ['#64748b', '#0284c7', '#6366f1', '#0f766e'] as const;

const MINIMAP_WIDTH = 198;
const MINIMAP_HEIGHT = 72;

export function ConstellationMap({
  save,
  isFullscreenOverlay = false,
  onPurchaseNode,
  onToggleDarkBackdrop,
  onClose,
}: ConstellationMapProps) {
  const svgInstancePrefix = useId().replace(/:/g, '');
  const litIndex = useMemo(() => getLitIndex(save.purchasedCores), [save.purchasedCores]);
  const recommendedNodes = useMemo(() => recommendNodes(save, 3), [save]);
  const resolvedStats = useMemo(
    () =>
      resolveStats(
        save.purchasedNodes,
        save.purchasedCores,
        save.selectedMilestoneIndex,
        save.prevFinalMass,
      ),
    [save],
  );
  const m9Laws = useMemo(() => getM9LawsStatus(resolvedStats, 9), [resolvedStats]);

  const [palette, setPalette] = useState<PulseCanvasPalette>(DEFAULT_PULSE_CANVAS_PALETTE);
  const [viewMode, setViewMode] = useState<'map' | 'list' | 'stats'>('map');
  const [selectedId, setSelectedId] = useState<string>(() => recommendedNodes[0]?.id ?? 'E0F1');
  const [hoveredTooltip, setHoveredTooltip] = useState<HoveredNodeTooltipState | null>(null);
  const [activeFamilyFilter, setActiveFamilyFilter] = useState<'all' | ConstellationFamilyId>('all');
  const [isAffordableHighlightOnly, setIsAffordableHighlightOnly] = useState(false);
  const [listEpochFilter, setListEpochFilter] = useState<'all' | 'affordable' | number>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>({
    width: 920,
    height: 580,
  });
  const [purchaseBursts, setPurchaseBursts] = useState<PurchaseBurstEffect[]>([]);

  const isDarkCosmicBackdrop = palette.isDark || save.settings.darkArenaBackdrop;

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const farStarsGroupRef = useRef<SVGGElement | null>(null);
  const nearStarsGroupRef = useRef<SVGGElement | null>(null);
  const worldGroupRef = useRef<SVGGElement | null>(null);
  const flightAnimationRef = useRef<number | null>(null);
  const purchaseBurstTimersRef = useRef<Set<number>>(new Set());
  const burstCounterRef = useRef(0);
  const activePointersRef = useRef<Map<number, { clientX: number; clientY: number }>>(new Map());
  const pinchStateRef = useRef<{
    initialDistance: number;
    initialZoom: number;
    worldMidX: number;
    worldMidY: number;
  } | null>(null);
  const dragStateRef = useRef<{
    isActive: boolean;
    startX: number;
    startY: number;
    originPanX: number;
    originPanY: number;
    hasMoved: boolean;
    capturedPointerId: number | null;
    pendingPanX: number;
    pendingPanY: number;
    hasPendingCommit: boolean;
  }>({
    isActive: false,
    startX: 0,
    startY: 0,
    originPanX: 0,
    originPanY: 0,
    hasMoved: false,
    capturedPointerId: null,
    pendingPanX: 0,
    pendingPanY: 0,
    hasPendingCommit: false,
  });

  const [viewport, setViewport] = useState<ViewportTransform>(() => {
    const initialCorePosition = SHARED_CONSTELLATION_LAYOUT.positionsById[`EC${litIndex}`];
    const targetWorldX =
      initialCorePosition?.worldX ?? litIndex * 8 * CONSTELLATION_GRID_SCALE_X;
    return {
      zoom: DEFAULT_MAP_ZOOM,
      panX: 380 - targetWorldX * DEFAULT_MAP_ZOOM,
      panY: 325,
    };
  });
  const viewportTransformRef = useRef<ViewportTransform>(viewport);

  useEffect(() => {
    viewportTransformRef.current = viewport;
  }, [viewport]);

  const applyLiveViewportDomTransform = useCallback((nextTransform: ViewportTransform) => {
    viewportTransformRef.current = nextTransform;
    farStarsGroupRef.current?.setAttribute(
      'transform',
      `translate(${(nextTransform.panX * 0.16).toFixed(1)}, ${(nextTransform.panY * 0.16).toFixed(1)}) scale(${(0.75 + nextTransform.zoom * 0.14).toFixed(3)})`,
    );
    nearStarsGroupRef.current?.setAttribute(
      'transform',
      `translate(${(nextTransform.panX * 0.34).toFixed(1)}, ${(nextTransform.panY * 0.34).toFixed(1)}) scale(${(0.82 + nextTransform.zoom * 0.22).toFixed(3)})`,
    );
    worldGroupRef.current?.setAttribute(
      'transform',
      `translate(${nextTransform.panX}, ${nextTransform.panY}) scale(${nextTransform.zoom})`,
    );
  }, []);

  const finishPointerDrag = useCallback((viewportElement: HTMLDivElement, pointerId: number) => {
    if (dragStateRef.current.capturedPointerId === pointerId) {
      if (
        typeof viewportElement.hasPointerCapture === 'function' &&
        viewportElement.hasPointerCapture(pointerId)
      ) {
        try {
          viewportElement.releasePointerCapture(pointerId);
        } catch {
          dragStateRef.current.capturedPointerId = null;
        }
      }
      dragStateRef.current.capturedPointerId = null;
    }
    if (dragStateRef.current.hasPendingCommit) {
      const committedPanX = dragStateRef.current.pendingPanX;
      const committedPanY = dragStateRef.current.pendingPanY;
      dragStateRef.current.hasPendingCommit = false;
      setViewport((previous) => ({
        ...previous,
        panX: committedPanX,
        panY: committedPanY,
      }));
    }
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const syncThemePalette = () => {
      setPalette(readPulseCanvasPalette());
    };
    syncThemePalette();
    const mutationObserver = new MutationObserver(syncThemePalette);
    mutationObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'data-theme', 'data-theme-family', 'style'],
    });
    return () => mutationObserver.disconnect();
  }, []);

  useEffect(() => {
    const containerElement = viewportRef.current;
    if (!containerElement || viewMode !== 'map') return;
    const updateMeasuredBounds = () => {
      const bounds = containerElement.getBoundingClientRect();
      if (bounds.width > 0 && bounds.height > 0) {
        setViewportSize({ width: bounds.width, height: bounds.height });
      }
    };
    updateMeasuredBounds();
    if (typeof ResizeObserver === 'undefined') return;
    const resizeObserver = new ResizeObserver(updateMeasuredBounds);
    resizeObserver.observe(containerElement);
    return () => resizeObserver.disconnect();
  }, [viewMode, isFullscreenOverlay]);

  const cancelCameraFlight = useCallback(() => {
    if (flightAnimationRef.current !== null) {
      window.cancelAnimationFrame(flightAnimationRef.current);
      flightAnimationRef.current = null;
    }
  }, []);

  useEffect(() => {
    const burstTimers = purchaseBurstTimersRef.current;
    return () => {
      cancelCameraFlight();
      for (const timerId of burstTimers) {
        window.clearTimeout(timerId);
      }
      burstTimers.clear();
    };
  }, [cancelCameraFlight]);

  const animateCameraToWorldTarget = useCallback(
    (targetWorldX: number, targetWorldY: number, targetZoom?: number) => {
      cancelCameraFlight();
      const containerWidth = viewportRef.current?.clientWidth ?? viewportSize.width;
      const containerHeight = viewportRef.current?.clientHeight ?? viewportSize.height;

      if (save.settings.reducedEffects || typeof window === 'undefined') {
        const previous = viewportTransformRef.current;
        const finalZoom = clamp(targetZoom ?? previous.zoom, MIN_MAP_ZOOM, MAX_MAP_ZOOM);
        const nextTransform: ViewportTransform = {
          zoom: finalZoom,
          panX: containerWidth * 0.48 - targetWorldX * finalZoom,
          panY: containerHeight * 0.56 - targetWorldY * finalZoom,
        };
        viewportTransformRef.current = nextTransform;
        setViewport(nextTransform);
        return;
      }

      const startTransform = viewportTransformRef.current;
      const destinationZoom = clamp(
        targetZoom ?? startTransform.zoom,
        MIN_MAP_ZOOM,
        MAX_MAP_ZOOM,
      );
      const destinationPanX = containerWidth * 0.48 - targetWorldX * destinationZoom;
      const destinationPanY = containerHeight * 0.56 - targetWorldY * destinationZoom;
      const animationStartTime = performance.now();
      const durationMs = 280;

      const stepCameraAnimation = (timestamp: number) => {
        const rawProgress = clamp((timestamp - animationStartTime) / durationMs, 0, 1);
        const easedProgress = 1 - Math.pow(1 - rawProgress, 3);
        const nextTransform: ViewportTransform = {
          zoom: startTransform.zoom + (destinationZoom - startTransform.zoom) * easedProgress,
          panX: startTransform.panX + (destinationPanX - startTransform.panX) * easedProgress,
          panY: startTransform.panY + (destinationPanY - startTransform.panY) * easedProgress,
        };
        viewportTransformRef.current = nextTransform;
        setViewport(nextTransform);
        if (rawProgress < 1) {
          flightAnimationRef.current = window.requestAnimationFrame(stepCameraAnimation);
        } else {
          flightAnimationRef.current = null;
        }
      };

      flightAnimationRef.current = window.requestAnimationFrame(stepCameraAnimation);
    },
    [cancelCameraFlight, save.settings.reducedEffects, viewportSize.height, viewportSize.width],
  );

  const zoomViewportAtPoint = useCallback(
    (scaleMultiplier: number, anchorScreenX?: number, anchorScreenY?: number) => {
      cancelCameraFlight();
      const containerWidth = viewportRef.current?.clientWidth ?? viewportSize.width;
      const containerHeight = viewportRef.current?.clientHeight ?? viewportSize.height;
      const pivotX = anchorScreenX ?? containerWidth * 0.5;
      const pivotY = anchorScreenY ?? containerHeight * 0.5;

      setViewport((previous) => {
        const nextZoom = clamp(previous.zoom * scaleMultiplier, MIN_MAP_ZOOM, MAX_MAP_ZOOM);
        if (Math.abs(nextZoom - previous.zoom) < 1e-4) return previous;
        return {
          zoom: nextZoom,
          panX: pivotX - ((pivotX - previous.panX) / previous.zoom) * nextZoom,
          panY: pivotY - ((pivotY - previous.panY) / previous.zoom) * nextZoom,
        };
      });
    },
    [cancelCameraFlight, viewportSize.height, viewportSize.width],
  );

  useEffect(() => {
    const containerElement = viewportRef.current;
    if (!containerElement || viewMode !== 'map') return;
    const onMouseWheel = (wheelEvent: WheelEvent) => {
      wheelEvent.preventDefault();
      const bounds = containerElement.getBoundingClientRect();
      const cursorX = wheelEvent.clientX - bounds.left;
      const cursorY = wheelEvent.clientY - bounds.top;
      const zoomMultiplier = wheelEvent.deltaY < 0 ? 1.13 : 0.885;
      zoomViewportAtPoint(zoomMultiplier, cursorX, cursorY);
    };
    containerElement.addEventListener('wheel', onMouseWheel, { passive: false });
    return () => containerElement.removeEventListener('wheel', onMouseWheel);
  }, [viewMode, zoomViewportAtPoint]);

  const epochCorePreviewUrls = useMemo(() => {
    const urlsByEpoch: Record<number, string> = {};
    if (typeof document === 'undefined') return urlsByEpoch;
    for (const epochMeta of EPOCHS) {
      const spriteResult = sharedCelestialSpriteAtlas.getPlayerSprite(
        epochMeta.index,
        3,
        isDarkCosmicBackdrop,
      );
      if (spriteResult) {
        urlsByEpoch[epochMeta.index] = spriteResult.canvas.toDataURL();
      }
    }
    return urlsByEpoch;
  }, [isDarkCosmicBackdrop]);

  const buyEligibilityById = useMemo(() => {
    const eligibilityMap: Record<string, ReturnType<typeof canBuyNode>> = {};
    for (const node of CONSTELLATION_NODES) {
      eligibilityMap[node.id] = canBuyNode(node, save);
    }
    return eligibilityMap;
  }, [save]);

  const nodeFamilyById = useMemo(() => {
    const familyMap: Record<string, ConstellationFamilyId> = {};
    for (const node of CONSTELLATION_NODES) {
      familyMap[node.id] = resolveConstellationFamilyId(node);
    }
    return familyMap;
  }, []);

  const epochMasteryStats = useMemo(
    () =>
      EPOCHS.map((epochMeta) => {
        const masteryRatio = computeEpochNodeMasteryRatio(save.purchasedNodes, epochMeta.index);
        const resonanceMultiplier = computeEpochResonanceMultiplier(
          save.purchasedNodes,
          epochMeta.index,
        );
        const purchasedCount = purchasedCountInEpoch(save.purchasedNodes, epochMeta.index);
        return {
          epoch: epochMeta.index,
          masteryRatio,
          masteryPercent: Math.round(masteryRatio * 100),
          resonanceMultiplier,
          purchasedCount,
        };
      }),
    [save.purchasedNodes],
  );

  const triggerNodePurchaseWithBurst = useCallback(
    (nodeId: string) => {
      const node = CONSTELLATION_NODE_BY_ID[nodeId];
      if (!node) return;
      const eligibility = canBuyNode(node, save);
      if (!eligibility.ok) return;

      onPurchaseNode(nodeId);

      const layoutPosition = SHARED_CONSTELLATION_LAYOUT.positionsById[nodeId];
      if (!layoutPosition || save.settings.reducedEffects) return;

      const familyId = nodeFamilyById[nodeId] ?? 'stellar_core';
      const familyVisual = CONSTELLATION_FAMILY_STYLES[familyId];
      const accentColor = isDarkCosmicBackdrop
        ? familyVisual.darkAccent
        : familyVisual.lightAccent;
      burstCounterRef.current += 1;
      const burstKey = burstCounterRef.current;

      setPurchaseBursts((previous) => [
        ...previous.slice(-4),
        {
          burstKey,
          worldX: layoutPosition.worldX,
          worldY: layoutPosition.worldY,
          accentColor,
        },
      ]);

      const timerId = window.setTimeout(() => {
        purchaseBurstTimersRef.current.delete(timerId);
        setPurchaseBursts((previous) =>
          previous.filter((candidate) => candidate.burstKey !== burstKey),
        );
      }, 680);
      purchaseBurstTimersRef.current.add(timerId);
    },
    [isDarkCosmicBackdrop, nodeFamilyById, onPurchaseNode, save],
  );

  const focusTargetId = hoveredTooltip?.targetId ?? selectedId;
  const lineageHighlight = useMemo(
    () => computeLineageHighlightIds(focusTargetId),
    [focusTargetId],
  );

  const constellationEdgePaths = useMemo<ConstellationEdgePath[]>(() => {
    const edgePaths: ConstellationEdgePath[] = [];

    const isRequirementOwned = (requirementId: string): boolean => {
      if (requirementId.startsWith('EC')) {
        const coreEpoch = Number.parseInt(requirementId.slice(2), 10);
        return isCoreLit(coreEpoch, litIndex);
      }
      return (save.purchasedNodes[requirementId] ?? 0) > 0;
    };

    for (const node of CONSTELLATION_NODES) {
      const targetPosition = SHARED_CONSTELLATION_LAYOUT.positionsById[node.id];
      if (!targetPosition) continue;
      const isVisible = node.epoch <= litIndex + 1;
      const nodeRank = save.purchasedNodes[node.id] ?? 0;
      const isTargetAffordable = buyEligibilityById[node.id]?.ok ?? false;
      const isBridge = node.bridgeEpochs !== null;
      const familyStyle =
        CONSTELLATION_FAMILY_STYLES[nodeFamilyById[node.id] ?? 'stellar_core'];
      const accentColor = isDarkCosmicBackdrop
        ? familyStyle.darkAccent
        : familyStyle.lightAccent;

      const uniquePrerequisites = Array.from(
        new Set([...node.requiresAny, ...node.requiresPurchased]),
      );

      for (const prerequisiteId of uniquePrerequisites) {
        const sourcePosition = SHARED_CONSTELLATION_LAYOUT.positionsById[prerequisiteId];
        if (!sourcePosition) continue;
        const sourceOwned = isRequirementOwned(prerequisiteId);
        let status: EdgeVisualStatus = 'locked';
        if (sourceOwned && nodeRank > 0) {
          status = 'studied';
        } else if (sourceOwned && isTargetAffordable) {
          status = 'available';
        } else if (isBridge) {
          status = 'bridge';
        }

        edgePaths.push({
          edgeKey: `${prerequisiteId}->${node.id}`,
          sourceId: prerequisiteId,
          targetId: node.id,
          pathData: createBezierConnectionPath(
            sourcePosition.worldX,
            sourcePosition.worldY,
            targetPosition.worldX,
            targetPosition.worldY,
            isBridge,
          ),
          status,
          accentColor,
          isVisible,
        });
      }
    }
    return edgePaths;
  }, [buyEligibilityById, isDarkCosmicBackdrop, litIndex, nodeFamilyById, save.purchasedNodes]);

  const studiedCount = useMemo(
    () =>
      CONSTELLATION_NODES.filter((node) => (save.purchasedNodes[node.id] ?? 0) > 0).length,
    [save.purchasedNodes],
  );

  const affordableTotalCount = useMemo(
    () => CONSTELLATION_NODES.filter((node) => buyEligibilityById[node.id]?.ok).length,
    [buyEligibilityById],
  );

  const filteredListNodes = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();
    return CONSTELLATION_NODES.filter((node) => {
      if (listEpochFilter === 'affordable' && !buyEligibilityById[node.id]?.ok) return false;
      if (typeof listEpochFilter === 'number' && node.epoch !== listEpochFilter) return false;
      if (activeFamilyFilter !== 'all' && nodeFamilyById[node.id] !== activeFamilyFilter) {
        return false;
      }
      if (normalizedQuery.length > 0) {
        const familyLabel =
          CONSTELLATION_FAMILY_STYLES[nodeFamilyById[node.id] ?? 'stellar_core'].label;
        const searchableText =
          `${node.displayName} ${node.desc} ${node.id} ${familyLabel}`.toLowerCase();
        if (!searchableText.includes(normalizedQuery)) return false;
      }
      return true;
    }).sort((first, second) => first.epoch - second.epoch || first.cost - second.cost);
  }, [activeFamilyFilter, buyEligibilityById, listEpochFilter, nodeFamilyById, searchQuery]);

  const jumpToEpochSector = useCallback(
    (epochIndex: number, overrideZoom?: number) => {
      const coreId = `EC${epochIndex}`;
      const corePosition = SHARED_CONSTELLATION_LAYOUT.positionsById[coreId];
      const targetWorldX =
        corePosition?.worldX ?? epochIndex * 8 * CONSTELLATION_GRID_SCALE_X;
      const targetWorldY = corePosition?.worldY ?? 0;
      setSelectedId(coreId);
      if (viewMode !== 'map') {
        setViewMode('map');
      }
      animateCameraToWorldTarget(targetWorldX, targetWorldY, overrideZoom);
    },
    [animateCameraToWorldTarget, viewMode],
  );

  const focusAndSelectTarget = useCallback(
    (targetId: string) => {
      setSelectedId(targetId);
      const targetPosition = SHARED_CONSTELLATION_LAYOUT.positionsById[targetId];
      if (targetPosition && viewMode === 'map') {
        animateCameraToWorldTarget(targetPosition.worldX, targetPosition.worldY);
      }
    },
    [animateCameraToWorldTarget, viewMode],
  );

  const resetCameraToCurrentEpoch = useCallback(() => {
    jumpToEpochSector(litIndex, DEFAULT_MAP_ZOOM);
  }, [jumpToEpochSector, litIndex]);

  const currentCenteredEpoch = useMemo(() => {
    const centerWorldX = (viewportSize.width * 0.5 - viewport.panX) / Math.max(0.1, viewport.zoom);
    const estimatedEpoch = Math.round(centerWorldX / (8 * CONSTELLATION_GRID_SCALE_X));
    return clamp(estimatedEpoch, 0, EPOCHS.length - 1);
  }, [viewport.panX, viewport.zoom, viewportSize.width]);

  const minimapGeometry = useMemo(() => {
    const worldSpanX = Math.max(
      1,
      SHARED_CONSTELLATION_LAYOUT.maxWorldX - SHARED_CONSTELLATION_LAYOUT.minWorldX,
    );
    const worldSpanY = Math.max(
      1,
      SHARED_CONSTELLATION_LAYOUT.maxWorldY - SHARED_CONSTELLATION_LAYOUT.minWorldY,
    );
    const scaleX = (MINIMAP_WIDTH - 12) / worldSpanX;
    const scaleY = (MINIMAP_HEIGHT - 12) / worldSpanY;

    const projectX = (worldX: number) =>
      6 + (worldX - SHARED_CONSTELLATION_LAYOUT.minWorldX) * scaleX;
    const projectY = (worldY: number) =>
      6 + (worldY - SHARED_CONSTELLATION_LAYOUT.minWorldY) * scaleY;

    const visibleWorldLeft = -viewport.panX / viewport.zoom;
    const visibleWorldTop = -viewport.panY / viewport.zoom;
    const visibleWorldWidth = viewportSize.width / viewport.zoom;
    const visibleWorldHeight = viewportSize.height / viewport.zoom;

    const frameX = clamp(projectX(visibleWorldLeft), 2, MINIMAP_WIDTH - 10);
    const frameY = clamp(projectY(visibleWorldTop), 2, MINIMAP_HEIGHT - 10);
    const frameWidth = clamp(visibleWorldWidth * scaleX, 12, MINIMAP_WIDTH - frameX - 2);
    const frameHeight = clamp(visibleWorldHeight * scaleY, 10, MINIMAP_HEIGHT - frameY - 2);

    return {
      scaleX,
      scaleY,
      projectX,
      projectY,
      frameX,
      frameY,
      frameWidth,
      frameHeight,
    };
  }, [viewport.panX, viewport.panY, viewport.zoom, viewportSize.height, viewportSize.width]);

  const moveCameraFromMinimapEvent = useCallback(
    (clientX: number, clientY: number, minimapElement: SVGSVGElement) => {
      const bounds = minimapElement.getBoundingClientRect();
      const localX = clamp(clientX - bounds.left - 6, 0, MINIMAP_WIDTH - 12);
      const localY = clamp(clientY - bounds.top - 6, 0, MINIMAP_HEIGHT - 12);
      const targetWorldX =
        SHARED_CONSTELLATION_LAYOUT.minWorldX + localX / minimapGeometry.scaleX;
      const targetWorldY =
        SHARED_CONSTELLATION_LAYOUT.minWorldY + localY / minimapGeometry.scaleY;
      animateCameraToWorldTarget(targetWorldX, targetWorldY);
    },
    [animateCameraToWorldTarget, minimapGeometry.scaleX, minimapGeometry.scaleY],
  );

  const selectedCore: EpochCore | undefined = EPOCH_CORE_BY_ID[selectedId];
  const selectedNode: ConstellationNode | undefined = CONSTELLATION_NODE_BY_ID[selectedId];
  const selectedBuyCheck = selectedNode ? buyEligibilityById[selectedNode.id] : null;
  const selectedRank = selectedNode ? save.purchasedNodes[selectedNode.id] ?? 0 : 0;
  const selectedNodeFamilyStyle = selectedNode
    ? CONSTELLATION_FAMILY_STYLES[nodeFamilyById[selectedNode.id] ?? 'stellar_core']
    : null;
  const selectedNodeEffects = useMemo(
    () =>
      selectedNode ? formatConstellationNodeEffects(selectedNode, selectedRank) : [],
    [selectedNode, selectedRank],
  );
  const selectedNodeChildren = useMemo(
    () => (selectedId ? SHARED_CONSTELLATION_LAYOUT.childrenById[selectedId] ?? [] : []),
    [selectedId],
  );
  const selectedCoreGrants = useMemo(
    () => (selectedCore ? formatEpochCoreGrants(selectedCore) : []),
    [selectedCore],
  );

  const hoveredNode = hoveredTooltip ? CONSTELLATION_NODE_BY_ID[hoveredTooltip.targetId] : undefined;
  const hoveredCore = hoveredTooltip ? EPOCH_CORE_BY_ID[hoveredTooltip.targetId] : undefined;

  const octagonShapeCache = useMemo(
    () => ({
      mechanicOuter: buildRegularPolygonPoints(8, 13.5, Math.PI / 8),
      mechanicInner: buildRegularPolygonPoints(8, 9.6, Math.PI / 8),
      bridgeOuter: buildRegularPolygonPoints(6, 15, 0),
      bridgeInner: buildRegularPolygonPoints(6, 10.8, 0),
      bigStarOuter: buildStarPolygonPoints(4, 19.5, 11.2, -Math.PI / 2),
      bigStarInner: buildRegularPolygonPoints(4, 10.6, 0),
    }),
    [],
  );

  const starPalette = isDarkCosmicBackdrop ? DARK_STAR_PALETTE : LIGHT_STAR_PALETTE;
  const activeRouteGlowFilterId = `${svgInstancePrefix}-route-glow`;
  const activeNodeGlowFilterId = `${svgInstancePrefix}-node-glow`;

  return (
    <div
      className={styles.constellationShell}
      data-fullscreen={isFullscreenOverlay}
      data-cosmic-dark={isDarkCosmicBackdrop}
    >
      <div className={styles.constellationHeader}>
        <div className={styles.actions}>
          <Button variant="secondary" size="sm" onPress={onClose}>
            <ChevronLeft />К арене
          </Button>
          <div className={styles.constellationTitleGroup}>
            <strong className={styles.constellationHeading}>Созвездие эволюции</strong>
            <span className={styles.constellationMetaBadge}>
              Изучено {studiedCount} / {CONSTELLATION_NODES.length} • Открыто до E{litIndex}
            </span>
          </div>
        </div>

        <div className={styles.currencyStrip}>
          <span className={styles.currencyChip} title="Звёздная пыль">
            <span className={styles.dotDust} />
            {formatBigNumber(save.stardust)} пыли
          </span>
          <span className={styles.currencyChip} title="Золото">
            <span className={styles.dotGold} />
            <span className={styles.goldText}>{formatBigNumber(save.gold)} золота</span>
          </span>
          <span className={styles.currencyChip} title="Алмазы">
            <span className={styles.dotDiamond} />
            <span className={styles.diamondText}>{formatBigNumber(save.diamond)} алмазов</span>
          </span>
        </div>

        <div className={styles.actions}>
          <Button
            size="sm"
            variant={viewMode === 'map' ? 'primary' : 'outline'}
            onPress={() => setViewMode('map')}
          >
            Карта
          </Button>
          <Button
            size="sm"
            variant={viewMode === 'list' ? 'primary' : 'outline'}
            onPress={() => setViewMode('list')}
          >
            Список
          </Button>
          <Button
            size="sm"
            variant={viewMode === 'stats' ? 'primary' : 'outline'}
            onPress={() => setViewMode('stats')}
          >
            Параметры
          </Button>
          {onToggleDarkBackdrop && (
            <Button
              isIconOnly
              size="sm"
              variant={save.settings.darkArenaBackdrop ? 'primary' : 'ghost'}
              aria-label="Тёмный космос"
              onPress={onToggleDarkBackdrop}
            >
              {save.settings.darkArenaBackdrop ? <Moon /> : <Sun />}
            </Button>
          )}
        </div>
      </div>

      <div className={styles.recommendBar}>
        <span className={styles.recommendBarLabel}>
          <Star style={{ width: 14, height: 14 }} />
          Готово к изучению ({affordableTotalCount}):
        </span>
        {recommendedNodes.length === 0 ? (
          <span className={styles.recommendEmptyText}>
            Накопите звёздную пыль в забеге для открытия следующих узлов.
          </span>
        ) : (
          recommendedNodes.map((node) => {
            const familyStyle =
              CONSTELLATION_FAMILY_STYLES[nodeFamilyById[node.id] ?? 'stellar_core'];
            const chipAccent = isDarkCosmicBackdrop
              ? familyStyle.darkAccent
              : familyStyle.lightAccent;
            return (
              <div key={node.id} className={styles.recommendActionPair}>
                <Button
                  size="sm"
                  variant="outline"
                  onPress={() => focusAndSelectTarget(node.id)}
                >
                  <span
                    className={styles.familyColorDot}
                    style={{ backgroundColor: chipAccent }}
                  />
                  {node.displayName} ({formatBigNumber(node.cost)})
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  aria-label={`Изучить ${node.displayName}`}
                  onPress={() => triggerNodePurchaseWithBurst(node.id)}
                >
                  +
                </Button>
              </div>
            );
          })
        )}
      </div>

      <div className={styles.constellationBody}>
        <div className={styles.constellationPrimaryColumn}>
          {viewMode === 'map' && (
            <div className={styles.mapCardFrame}>
              <div className={styles.mapToolbar}>
                <div className={styles.epochJumpRow}>
                  {EPOCHS.map((epochMeta) => {
                    const isEpochUnlocked = isCoreLit(epochMeta.index, litIndex);
                    const isEpochActiveInView = currentCenteredEpoch === epochMeta.index;
                    return (
                      <button
                        key={epochMeta.id}
                        type="button"
                        className={styles.epochChip}
                        data-lit={isEpochUnlocked}
                        data-current={isEpochActiveInView}
                        onClick={() => jumpToEpochSector(epochMeta.index)}
                      >
                        {epochMeta.id}
                      </button>
                    );
                  })}
                </div>

                <div className={styles.mapFilterRow}>
                  <button
                    type="button"
                    className={styles.mapFilterPill}
                    data-active={isAffordableHighlightOnly}
                    onClick={() => setIsAffordableHighlightOnly((previous) => !previous)}
                  >
                    Доступные ({affordableTotalCount})
                  </button>
                  <select
                    aria-label="Фильтр семейства механик"
                    className={styles.familyFilterSelect}
                    value={activeFamilyFilter}
                    onChange={(changeEvent) =>
                      setActiveFamilyFilter(
                        changeEvent.target.value as 'all' | ConstellationFamilyId,
                      )
                    }
                  >
                    <option value="all">Все семейства</option>
                    {CONSTELLATION_FAMILY_ORDER.map((familyId) => (
                      <option key={familyId} value={familyId}>
                        {CONSTELLATION_FAMILY_STYLES[familyId].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.epochJumpRow}>
                  <Button
                    isIconOnly
                    size="sm"
                    variant="ghost"
                    aria-label="Увеличить масштаб"
                    onPress={() => zoomViewportAtPoint(1.2)}
                  >
                    <MagnifierPlus />
                  </Button>
                  <Button
                    isIconOnly
                    size="sm"
                    variant="ghost"
                    aria-label="Уменьшить масштаб"
                    onPress={() => zoomViewportAtPoint(0.84)}
                  >
                    <MagnifierMinus />
                  </Button>
                  <Button
                    isIconOnly
                    size="sm"
                    variant="ghost"
                    aria-label="Сбросить вид к текущей эпохе"
                    onPress={resetCameraToCurrentEpoch}
                  >
                    <ArrowsRotateLeft />
                  </Button>
                </div>
              </div>

              <div
                ref={viewportRef}
                className={styles.mapViewport}
                data-cosmic-dark={isDarkCosmicBackdrop}
                onPointerDown={(pointerEvent) => {
                  if (pointerEvent.pointerType === 'touch') {
                    setHoveredTooltip(null);
                  }
                  if ((pointerEvent.target as HTMLElement).closest('[data-map-ui="true"]')) {
                    return;
                  }
                  cancelCameraFlight();
                  const currentTransform = viewportTransformRef.current;
                  activePointersRef.current.set(pointerEvent.pointerId, {
                    clientX: pointerEvent.clientX,
                    clientY: pointerEvent.clientY,
                  });

                  if (activePointersRef.current.size === 2) {
                    const pointerPair = Array.from(activePointersRef.current.values());
                    const bounds = pointerEvent.currentTarget.getBoundingClientRect();
                    const midScreenX =
                    (pointerPair[0].clientX + pointerPair[1].clientX) * 0.5 - bounds.left;
                    const midScreenY =
                    (pointerPair[0].clientY + pointerPair[1].clientY) * 0.5 - bounds.top;
                    const distance = Math.hypot(
                      pointerPair[1].clientX - pointerPair[0].clientX,
                      pointerPair[1].clientY - pointerPair[0].clientY,
                    );
                    pinchStateRef.current = {
                      initialDistance: Math.max(24, distance),
                      initialZoom: currentTransform.zoom,
                      worldMidX: (midScreenX - currentTransform.panX) / currentTransform.zoom,
                      worldMidY: (midScreenY - currentTransform.panY) / currentTransform.zoom,
                    };
                    dragStateRef.current.isActive = false;
                    dragStateRef.current.hasMoved = true;
                    dragStateRef.current.hasPendingCommit = false;
                    return;
                  }

                  dragStateRef.current = {
                    isActive: true,
                    startX: pointerEvent.clientX,
                    startY: pointerEvent.clientY,
                    originPanX: currentTransform.panX,
                    originPanY: currentTransform.panY,
                    hasMoved: false,
                    capturedPointerId: null,
                    pendingPanX: currentTransform.panX,
                    pendingPanY: currentTransform.panY,
                    hasPendingCommit: false,
                  };
                }}
                onPointerMove={(pointerEvent) => {
                  if (activePointersRef.current.has(pointerEvent.pointerId)) {
                    activePointersRef.current.set(pointerEvent.pointerId, {
                      clientX: pointerEvent.clientX,
                      clientY: pointerEvent.clientY,
                    });
                  }

                  if (activePointersRef.current.size === 2 && pinchStateRef.current) {
                    const pointerPair = Array.from(activePointersRef.current.values());
                    const bounds = pointerEvent.currentTarget.getBoundingClientRect();
                    const midScreenX =
                    (pointerPair[0].clientX + pointerPair[1].clientX) * 0.5 - bounds.left;
                    const midScreenY =
                    (pointerPair[0].clientY + pointerPair[1].clientY) * 0.5 - bounds.top;
                    const currentDistance = Math.hypot(
                      pointerPair[1].clientX - pointerPair[0].clientX,
                      pointerPair[1].clientY - pointerPair[0].clientY,
                    );
                    const pinchSnapshot = pinchStateRef.current;
                    const nextZoom = clamp(
                      pinchSnapshot.initialZoom *
                      (currentDistance / pinchSnapshot.initialDistance),
                      MIN_MAP_ZOOM,
                      MAX_MAP_ZOOM,
                    );
                    setViewport({
                      zoom: nextZoom,
                      panX: midScreenX - pinchSnapshot.worldMidX * nextZoom,
                      panY: midScreenY - pinchSnapshot.worldMidY * nextZoom,
                    });
                    return;
                  }

                  if (!dragStateRef.current.isActive) return;
                  const deltaX = pointerEvent.clientX - dragStateRef.current.startX;
                  const deltaY = pointerEvent.clientY - dragStateRef.current.startY;
                  if (!dragStateRef.current.hasMoved && Math.hypot(deltaX, deltaY) > 4) {
                    dragStateRef.current.hasMoved = true;
                    if (
                      typeof pointerEvent.currentTarget.setPointerCapture === 'function' &&
                      dragStateRef.current.capturedPointerId === null
                    ) {
                      try {
                        pointerEvent.currentTarget.setPointerCapture(pointerEvent.pointerId);
                        dragStateRef.current.capturedPointerId = pointerEvent.pointerId;
                      } catch {
                        dragStateRef.current.capturedPointerId = null;
                      }
                    }
                    setHoveredTooltip(null);
                  }
                  if (!dragStateRef.current.hasMoved) return;
                  const nextPanX = dragStateRef.current.originPanX + deltaX;
                  const nextPanY = dragStateRef.current.originPanY + deltaY;
                  dragStateRef.current.pendingPanX = nextPanX;
                  dragStateRef.current.pendingPanY = nextPanY;
                  dragStateRef.current.hasPendingCommit = true;
                  applyLiveViewportDomTransform({
                    zoom: viewportTransformRef.current.zoom,
                    panX: nextPanX,
                    panY: nextPanY,
                  });
                }}
                onPointerUp={(pointerEvent) => {
                  finishPointerDrag(pointerEvent.currentTarget, pointerEvent.pointerId);
                  activePointersRef.current.delete(pointerEvent.pointerId);
                  if (activePointersRef.current.size < 2) {
                    pinchStateRef.current = null;
                  }
                  if (activePointersRef.current.size === 0) {
                    dragStateRef.current.isActive = false;
                  }
                }}
                onPointerCancel={(pointerEvent) => {
                  finishPointerDrag(pointerEvent.currentTarget, pointerEvent.pointerId);
                  activePointersRef.current.delete(pointerEvent.pointerId);
                  pinchStateRef.current = null;
                  dragStateRef.current.isActive = false;
                }}
                onPointerLeave={(pointerEvent) => {
                  if (dragStateRef.current.capturedPointerId === pointerEvent.pointerId) {
                    return;
                  }
                  finishPointerDrag(pointerEvent.currentTarget, pointerEvent.pointerId);
                  activePointersRef.current.delete(pointerEvent.pointerId);
                  if (activePointersRef.current.size === 0) {
                    pinchStateRef.current = null;
                    dragStateRef.current.isActive = false;
                  }
                  setHoveredTooltip(null);
                }}
              >
                <svg className={styles.constellationSvg} width="100%" height="100%">
                  <defs>
                    {EPOCH_SECTOR_VISUALS.map((sectorVisual) => (
                      <radialGradient
                        key={`nebula-${sectorVisual.epoch}`}
                        id={`${svgInstancePrefix}-nebula-${sectorVisual.epoch}`}
                        cx="50%"
                        cy="50%"
                        r="50%"
                      >
                        <stop
                          offset="0%"
                          stopColor={
                            isDarkCosmicBackdrop
                              ? sectorVisual.darkNebulaCore
                              : sectorVisual.lightNebulaCore
                          }
                        />
                        <stop
                          offset="100%"
                          stopColor={
                            isDarkCosmicBackdrop
                              ? sectorVisual.darkNebulaEdge
                              : sectorVisual.lightNebulaEdge
                          }
                        />
                      </radialGradient>
                    ))}

                    {EPOCHS.map((epochMeta) => (
                      <clipPath
                        key={`core-clip-${epochMeta.id}`}
                        id={`${svgInstancePrefix}-core-clip-${epochMeta.index}`}
                      >
                        <circle cx="0" cy="0" r={EPOCH_CORE_RADIUS_PX - 4} />
                      </clipPath>
                    ))}

                    <filter
                      id={activeRouteGlowFilterId}
                      x="-25%"
                      y="-25%"
                      width="150%"
                      height="150%"
                    >
                      <feGaussianBlur stdDeviation="2.6" result="blurredStroke" />
                      <feMerge>
                        <feMergeNode in="blurredStroke" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>

                    <filter
                      id={activeNodeGlowFilterId}
                      x="-45%"
                      y="-45%"
                      width="190%"
                      height="190%"
                    >
                      <feGaussianBlur stdDeviation="4.2" result="blurredHalo" />
                      <feMerge>
                        <feMergeNode in="blurredHalo" />
                        <feMergeNode in="SourceGraphic" />
                      </feMerge>
                    </filter>
                  </defs>

                  <g
                    ref={farStarsGroupRef}
                    transform={`translate(${(viewport.panX * 0.16).toFixed(1)}, ${(viewport.panY * 0.16).toFixed(1)}) scale(${(0.75 + viewport.zoom * 0.14).toFixed(3)})`}
                    pointerEvents="none"
                  >
                    {PARALLAX_FAR_STARS.map((star) => (
                      <circle
                        key={`far-${star.id}`}
                        cx={star.baseX}
                        cy={star.baseY}
                        r={star.radiusPx}
                        fill={starPalette[star.tintIndex]}
                        opacity={isDarkCosmicBackdrop ? star.opacity * 0.55 : star.opacity * 0.24}
                      />
                    ))}
                  </g>

                  <g
                    ref={nearStarsGroupRef}
                    transform={`translate(${(viewport.panX * 0.34).toFixed(1)}, ${(viewport.panY * 0.34).toFixed(1)}) scale(${(0.82 + viewport.zoom * 0.22).toFixed(3)})`}
                    pointerEvents="none"
                  >
                    {PARALLAX_NEAR_STARS.map((star) => (
                      <circle
                        key={`near-${star.id}`}
                        cx={star.baseX}
                        cy={star.baseY}
                        r={star.radiusPx}
                        fill={starPalette[star.tintIndex]}
                        opacity={isDarkCosmicBackdrop ? star.opacity * 0.78 : star.opacity * 0.32}
                      />
                    ))}
                  </g>

                  <g
                    ref={worldGroupRef}
                    transform={`translate(${viewport.panX}, ${viewport.panY}) scale(${viewport.zoom})`}
                  >
                    {EPOCHS.map((epochMeta) => {
                      const epochIndex = epochMeta.index;
                      const coreLayout =
                      SHARED_CONSTELLATION_LAYOUT.positionsById[`EC${epochIndex}`];
                      const sectorCenterX =
                      coreLayout?.worldX ?? epochIndex * 8 * CONSTELLATION_GRID_SCALE_X;
                      const sectorHalfWidth = 4 * CONSTELLATION_GRID_SCALE_X;
                      const dividerX = sectorCenterX - sectorHalfWidth;
                      const isEpochUnlocked = isCoreLit(epochIndex, litIndex);
                      const sectorVisual =
                      EPOCH_SECTOR_VISUALS[epochIndex] ?? EPOCH_SECTOR_VISUALS[0];
                      const masterySummary = epochMasteryStats[epochIndex];
                      const sectorStrokeColor = isDarkCosmicBackdrop
                        ? sectorVisual.darkRingStroke
                        : sectorVisual.lightRingStroke;

                      return (
                        <g key={`sector-${epochMeta.id}`}>
                          <ellipse
                            cx={sectorCenterX + 95}
                            cy={18}
                            rx={290}
                            ry={310}
                            fill={`url(#${svgInstancePrefix}-nebula-${epochIndex})`}
                            opacity={isEpochUnlocked ? 1 : 0.38}
                            pointerEvents="none"
                          />

                          {epochIndex > 0 && (
                            <path
                              d={`M ${dividerX.toFixed(1)} -430 Q ${(dividerX - 34).toFixed(1)} 0 ${dividerX.toFixed(1)} 540`}
                              fill="none"
                              stroke={
                                isDarkCosmicBackdrop
                                  ? 'rgba(148, 163, 184, 0.18)'
                                  : 'rgba(71, 85, 105, 0.2)'
                              }
                              strokeWidth={1.2}
                              strokeDasharray="6 8"
                              pointerEvents="none"
                            />
                          )}

                          <circle
                            cx={sectorCenterX}
                            cy={0}
                            r={88}
                            fill="none"
                            stroke={sectorStrokeColor}
                            strokeOpacity={isEpochUnlocked ? 0.16 : 0.06}
                            strokeWidth={1}
                            strokeDasharray="3 6"
                            pointerEvents="none"
                          />

                          <g
                            transform={`translate(${sectorCenterX + 86}, -338)`}
                            style={{ cursor: 'pointer' }}
                            onClick={() => {
                              if (!dragStateRef.current.hasMoved) {
                                jumpToEpochSector(epochIndex);
                              }
                            }}
                          >
                            <rect
                              x={-118}
                              y={-22}
                              width={236}
                              height={44}
                              rx={12}
                              fill={
                                isDarkCosmicBackdrop
                                  ? 'rgba(15, 23, 42, 0.74)'
                                  : 'rgba(255, 255, 255, 0.84)'
                              }
                              stroke={sectorStrokeColor}
                              strokeOpacity={isEpochUnlocked ? 0.55 : 0.22}
                              strokeWidth={1.2}
                            />
                            <text
                              x={0}
                              y={-3}
                              textAnchor="middle"
                              fontSize={12.5}
                              fontWeight={750}
                              fill={
                                isDarkCosmicBackdrop
                                  ? isEpochUnlocked
                                    ? '#f8fafc'
                                    : '#94a3b8'
                                  : isEpochUnlocked
                                    ? '#0f172a'
                                    : '#64748b'
                              }
                            >
                              {epochMeta.id}: {epochMeta.displayName}
                            </text>
                            <text
                              x={0}
                              y={13}
                              textAnchor="middle"
                              fontSize={10}
                              fontWeight={600}
                              fill={
                                isDarkCosmicBackdrop ? '#94a3b8' : '#475569'
                              }
                            >
                            Освоено {masterySummary.masteryPercent}% • Резонанс ×
                              {masterySummary.resonanceMultiplier.toFixed(2)}
                            </text>
                          </g>
                        </g>
                      );
                    })}

                    {constellationEdgePaths.map((edge) => {
                      if (!edge.isVisible) return null;
                      const isLineageEdge = lineageHighlight.edgeKeys.has(edge.edgeKey);
                      const targetFamily =
                      nodeFamilyById[edge.targetId] ?? 'stellar_core';
                      const isFilteredOut =
                      (activeFamilyFilter !== 'all' && targetFamily !== activeFamilyFilter) ||
                      (isAffordableHighlightOnly &&
                        edge.status !== 'available' &&
                        !isLineageEdge);

                      let strokeColor = isDarkCosmicBackdrop
                        ? 'rgba(100, 116, 139, 0.34)'
                        : 'rgba(100, 116, 139, 0.36)';
                      let strokeWidth = 1.35;
                      let strokeOpacity = isFilteredOut ? 0.14 : 0.58;
                      let dashArray: string | undefined;

                      if (edge.status === 'studied') {
                        strokeColor = edge.accentColor;
                        strokeWidth = isLineageEdge ? 3.1 : 2.35;
                        strokeOpacity = isFilteredOut ? 0.24 : 0.92;
                      } else if (edge.status === 'available') {
                        strokeColor = isDarkCosmicBackdrop ? '#34d399' : '#059669';
                        strokeWidth = isLineageEdge ? 2.8 : 2.1;
                        strokeOpacity = isFilteredOut ? 0.3 : 0.9;
                        dashArray = '6 5';
                      } else if (edge.status === 'bridge') {
                        strokeColor = isDarkCosmicBackdrop ? '#eab308' : '#b45309';
                        strokeWidth = isLineageEdge ? 2.4 : 1.65;
                        strokeOpacity = isFilteredOut ? 0.16 : 0.55;
                        dashArray = '8 6';
                      } else if (isLineageEdge) {
                        strokeColor = edge.accentColor;
                        strokeWidth = 2.2;
                        strokeOpacity = 0.82;
                        dashArray = '4 4';
                      }

                      return (
                        <g key={edge.edgeKey} pointerEvents="none">
                          {(edge.status === 'studied' || isLineageEdge) && !isFilteredOut && (
                            <path
                              d={edge.pathData}
                              fill="none"
                              stroke={strokeColor}
                              strokeWidth={strokeWidth + 3.2}
                              strokeOpacity={isDarkCosmicBackdrop ? 0.2 : 0.14}
                            />
                          )}
                          <path
                            d={edge.pathData}
                            fill="none"
                            stroke={strokeColor}
                            strokeWidth={strokeWidth}
                            strokeOpacity={strokeOpacity}
                            strokeDasharray={dashArray}
                            strokeLinecap="round"
                          />
                          {edge.status === 'studied' &&
                          !save.settings.reducedEffects &&
                          !isFilteredOut && (
                            <path
                              d={edge.pathData}
                              fill="none"
                              stroke={isDarkCosmicBackdrop ? '#ffffff' : strokeColor}
                              strokeWidth={1.5}
                              strokeOpacity={isDarkCosmicBackdrop ? 0.65 : 0.5}
                              strokeDasharray="4 26"
                              strokeLinecap="round"
                              className={styles.energyFlowStroke}
                            />
                          )}
                        </g>
                      );
                    })}

                    {EPOCH_CORES.map((core) => {
                      const layoutPoint = SHARED_CONSTELLATION_LAYOUT.positionsById[core.id];
                      if (!layoutPoint) return null;
                      const isActivated = isCoreLit(core.epoch, litIndex);
                      const isSelected = selectedId === core.id;
                      const isInLineage = lineageHighlight.ancestorIds.has(core.id);
                      const epochMastery = epochMasteryStats[core.epoch];
                      const sectorVisual =
                      EPOCH_SECTOR_VISUALS[core.epoch] ?? EPOCH_SECTOR_VISUALS[0];
                      const ringStroke = isDarkCosmicBackdrop
                        ? sectorVisual.darkRingStroke
                        : sectorVisual.lightRingStroke;
                      const previewDataUrl = epochCorePreviewUrls[core.epoch];
                      const masteryArcLength = Math.max(2, epochMastery.masteryRatio * 359.5);

                      return (
                        <g
                          key={core.id}
                          transform={`translate(${layoutPoint.worldX}, ${layoutPoint.worldY})`}
                          style={{ cursor: 'pointer' }}
                          opacity={isActivated ? 1 : 0.48}
                          onClick={() => {
                            if (!dragStateRef.current.hasMoved) {
                              setSelectedId(core.id);
                            }
                          }}
                          onPointerEnter={(pointerEvent) => {
                            if (pointerEvent.pointerType === 'touch' || dragStateRef.current.isActive) {
                              return;
                            }
                            const bounds = viewportRef.current?.getBoundingClientRect();
                            if (!bounds) return;
                            setHoveredTooltip({
                              targetId: core.id,
                              screenX: pointerEvent.clientX - bounds.left,
                              screenY: pointerEvent.clientY - bounds.top,
                            });
                          }}
                          onPointerMove={(pointerEvent) => {
                            if (pointerEvent.pointerType === 'touch' || dragStateRef.current.isActive) {
                              return;
                            }
                            const bounds = viewportRef.current?.getBoundingClientRect();
                            if (!bounds) return;
                            setHoveredTooltip({
                              targetId: core.id,
                              screenX: pointerEvent.clientX - bounds.left,
                              screenY: pointerEvent.clientY - bounds.top,
                            });
                          }}
                          onPointerLeave={() => {
                            setHoveredTooltip((previous) =>
                              previous?.targetId === core.id ? null : previous,
                            );
                          }}
                        >
                          {isActivated && (
                            <circle
                              r={EPOCH_CORE_RADIUS_PX + 10}
                              fill={ringStroke}
                              opacity={isDarkCosmicBackdrop ? 0.16 : 0.12}
                            />
                          )}

                          {core.epoch === 9 && (
                            <ellipse
                              cx={0}
                              cy={0}
                              rx={EPOCH_CORE_RADIUS_PX + 11}
                              ry={10}
                              transform="rotate(-18)"
                              fill="none"
                              stroke={isDarkCosmicBackdrop ? '#fbbf24' : '#9333ea'}
                              strokeWidth={2.2}
                              strokeOpacity={0.75}
                            />
                          )}

                          <circle
                            r={EPOCH_CORE_RADIUS_PX + 4}
                            fill="none"
                            stroke={
                              isDarkCosmicBackdrop
                                ? 'rgba(148, 163, 184, 0.24)'
                                : 'rgba(100, 116, 139, 0.26)'
                            }
                            strokeWidth={2.6}
                          />

                          {epochMastery.masteryRatio > 0.005 && (
                            <path
                              d={describeCircularArcPath(
                                EPOCH_CORE_RADIUS_PX + 4,
                                0,
                                masteryArcLength,
                              )}
                              fill="none"
                              stroke={ringStroke}
                              strokeWidth={3}
                              strokeLinecap="round"
                            />
                          )}

                          <circle
                            r={EPOCH_CORE_RADIUS_PX - 2}
                            fill={isDarkCosmicBackdrop ? '#0b1220' : '#e2e8f0'}
                            stroke={
                              isSelected
                                ? isDarkCosmicBackdrop
                                  ? '#ffffff'
                                  : '#0f172a'
                                : isInLineage
                                  ? ringStroke
                                  : ringStroke
                            }
                            strokeWidth={isSelected ? 3 : 1.8}
                          />

                          {previewDataUrl && (
                            <image
                              href={previewDataUrl}
                              x={-(EPOCH_CORE_RADIUS_PX + 4)}
                              y={-(EPOCH_CORE_RADIUS_PX + 4)}
                              width={(EPOCH_CORE_RADIUS_PX + 4) * 2}
                              height={(EPOCH_CORE_RADIUS_PX + 4) * 2}
                              clipPath={`url(#${svgInstancePrefix}-core-clip-${core.epoch})`}
                              preserveAspectRatio="xMidYMid slice"
                            />
                          )}

                          <g transform={`translate(0, ${EPOCH_CORE_RADIUS_PX + 13})`}>
                            <rect
                              x={-22}
                              y={-9}
                              width={44}
                              height={17}
                              rx={8.5}
                              fill={
                                isDarkCosmicBackdrop
                                  ? 'rgba(15, 23, 42, 0.9)'
                                  : 'rgba(255, 255, 255, 0.94)'
                              }
                              stroke={ringStroke}
                              strokeWidth={1.2}
                            />
                            <text
                              y={3}
                              textAnchor="middle"
                              fontSize={10}
                              fontWeight={800}
                              fill={isDarkCosmicBackdrop ? '#f8fafc' : '#0f172a'}
                            >
                            E{core.epoch}
                            </text>
                          </g>
                        </g>
                      );
                    })}

                    {CONSTELLATION_NODES.map((node) => {
                      const layoutPoint = SHARED_CONSTELLATION_LAYOUT.positionsById[node.id];
                      if (!layoutPoint) return null;

                      const rank = save.purchasedNodes[node.id] ?? 0;
                      const isFullyStudied = rank >= node.maxRank;
                      const isPartiallyStudied = rank > 0 && !isFullyStudied;
                      const buyEligibility = buyEligibilityById[node.id];
                      const isAffordable = buyEligibility?.ok ?? false;
                      const isFutureEpoch = node.epoch > litIndex;
                      const isTooFarFuture = node.epoch > litIndex + 1;
                      if (isTooFarFuture) return null;

                      const isSelected = selectedId === node.id;
                      const isHovered = hoveredTooltip?.targetId === node.id;
                      const isLineageMember =
                      lineageHighlight.ancestorIds.has(node.id) ||
                      lineageHighlight.childIds.has(node.id);

                      const familyId = nodeFamilyById[node.id] ?? 'stellar_core';
                      const familyStyle = CONSTELLATION_FAMILY_STYLES[familyId];
                      const familyAccent = isDarkCosmicBackdrop
                        ? familyStyle.darkAccent
                        : familyStyle.lightAccent;

                      const isDimmedByFilter =
                      !isSelected &&
                      !isHovered &&
                      ((activeFamilyFilter !== 'all' && familyId !== activeFamilyFilter) ||
                        (isAffordableHighlightOnly && !isAffordable && !isLineageMember));

                      const nodeRadius = computeNodeVisualRadius(node);

                      let nodeFill = isDarkCosmicBackdrop ? '#111a2c' : '#ffffff';
                      let nodeStroke = isDarkCosmicBackdrop ? '#334155' : '#cbd5e1';
                      let glyphStroke = isDarkCosmicBackdrop ? '#94a3b8' : '#475569';

                      if (isFullyStudied) {
                        nodeFill = familyAccent;
                        nodeStroke = isDarkCosmicBackdrop ? '#f8fafc' : '#0f172a';
                        glyphStroke = isDarkCosmicBackdrop ? '#08101d' : '#ffffff';
                      } else if (isPartiallyStudied) {
                        nodeFill = isDarkCosmicBackdrop ? '#17253d' : familyStyle.lightFill;
                        nodeStroke = familyAccent;
                        glyphStroke = familyAccent;
                      } else if (isAffordable) {
                        nodeFill = isDarkCosmicBackdrop ? '#0f2926' : '#ecfdf5';
                        nodeStroke = isDarkCosmicBackdrop ? '#34d399' : '#059669';
                        glyphStroke = familyAccent;
                      } else if (node.diamondCost > 0) {
                        nodeStroke = isDarkCosmicBackdrop ? '#38bdf8' : '#0284c7';
                        glyphStroke = isDarkCosmicBackdrop ? '#7dd3fc' : '#0369a1';
                      } else if (node.goldCost > 0) {
                        nodeStroke = isDarkCosmicBackdrop ? '#facc15' : '#ca8a04';
                        glyphStroke = isDarkCosmicBackdrop ? '#fde047' : '#a16207';
                      } else if (!isFutureEpoch) {
                        nodeStroke = isDarkCosmicBackdrop
                          ? 'rgba(148, 163, 184, 0.46)'
                          : 'rgba(100, 116, 139, 0.52)';
                        glyphStroke = familyAccent;
                      }

                      const shouldDisplayLabel =
                      isSelected ||
                      isHovered ||
                      (!isFutureEpoch &&
                        !isDimmedByFilter &&
                        (viewport.zoom >= 1.12 ||
                          (viewport.zoom >= 0.76 &&
                            (node.category === 'big_node' || isLineageMember))));

                      const groupOpacity = isFutureEpoch
                        ? 0.28
                        : isDimmedByFilter
                          ? 0.22
                          : 1;

                      const rankRingRadius = nodeRadius + 3.6;

                      return (
                        <g
                          key={node.id}
                          transform={`translate(${layoutPoint.worldX}, ${layoutPoint.worldY})`}
                          style={{ cursor: 'pointer' }}
                          opacity={groupOpacity}
                          onClick={() => {
                            if (!dragStateRef.current.hasMoved) {
                              setSelectedId(node.id);
                            }
                          }}
                          onDoubleClick={() => {
                            if (!dragStateRef.current.hasMoved && isAffordable) {
                              triggerNodePurchaseWithBurst(node.id);
                            }
                          }}
                          onPointerEnter={(pointerEvent) => {
                            if (pointerEvent.pointerType === 'touch' || dragStateRef.current.isActive) {
                              return;
                            }
                            const bounds = viewportRef.current?.getBoundingClientRect();
                            if (!bounds) return;
                            setHoveredTooltip({
                              targetId: node.id,
                              screenX: pointerEvent.clientX - bounds.left,
                              screenY: pointerEvent.clientY - bounds.top,
                            });
                          }}
                          onPointerMove={(pointerEvent) => {
                            if (pointerEvent.pointerType === 'touch' || dragStateRef.current.isActive) {
                              return;
                            }
                            const bounds = viewportRef.current?.getBoundingClientRect();
                            if (!bounds) return;
                            setHoveredTooltip({
                              targetId: node.id,
                              screenX: pointerEvent.clientX - bounds.left,
                              screenY: pointerEvent.clientY - bounds.top,
                            });
                          }}
                          onPointerLeave={() => {
                            setHoveredTooltip((previous) =>
                              previous?.targetId === node.id ? null : previous,
                            );
                          }}
                        >
                          {(isFullyStudied || node.category === 'big_node') && !isFutureEpoch && (
                            <circle
                              r={nodeRadius + 6.5}
                              fill={familyAccent}
                              opacity={isDarkCosmicBackdrop ? 0.18 : 0.12}
                            />
                          )}

                          {isAffordable && (
                            <circle
                              r={nodeRadius + 5.5}
                              fill="none"
                              stroke={isDarkCosmicBackdrop ? '#34d399' : '#059669'}
                              strokeWidth={1.8}
                              strokeOpacity={0.85}
                              className={
                                save.settings.reducedEffects ? undefined : styles.affordableNodeHalo
                              }
                            />
                          )}

                          {(isSelected || isHovered || isLineageMember) && (
                            <circle
                              r={nodeRadius + 7.5}
                              fill="none"
                              stroke={
                                isSelected
                                  ? isDarkCosmicBackdrop
                                    ? '#ffffff'
                                    : '#0f172a'
                                  : familyAccent
                              }
                              strokeWidth={isSelected ? 2.3 : 1.5}
                              strokeDasharray={isSelected ? undefined : '4 3'}
                            />
                          )}

                          {node.category === 'big_node' ? (
                            <>
                              <polygon
                                points={octagonShapeCache.bigStarOuter}
                                fill={nodeFill}
                                stroke={nodeStroke}
                                strokeWidth={2.1}
                                filter={
                                  isFullyStudied && !save.settings.reducedEffects
                                    ? `url(#${activeNodeGlowFilterId})`
                                    : undefined
                                }
                              />
                              <polygon
                                points={octagonShapeCache.bigStarInner}
                                fill="none"
                                stroke={glyphStroke}
                                strokeOpacity={0.55}
                                strokeWidth={1}
                              />
                            </>
                          ) : node.bridgeEpochs ? (
                            <>
                              <polygon
                                points={octagonShapeCache.bridgeOuter}
                                fill={nodeFill}
                                stroke={nodeStroke}
                                strokeWidth={2}
                              />
                              <polygon
                                points={octagonShapeCache.bridgeInner}
                                fill="none"
                                stroke={isDarkCosmicBackdrop ? '#facc15' : '#b45309'}
                                strokeOpacity={0.6}
                                strokeWidth={1}
                              />
                            </>
                          ) : node.category === 'direct_mechanic' ? (
                            <>
                              <polygon
                                points={octagonShapeCache.mechanicOuter}
                                fill={nodeFill}
                                stroke={nodeStroke}
                                strokeWidth={1.9}
                              />
                              <polygon
                                points={octagonShapeCache.mechanicInner}
                                fill="none"
                                stroke={glyphStroke}
                                strokeOpacity={0.35}
                                strokeWidth={0.9}
                              />
                            </>
                          ) : node.category === 'synergy' ? (
                            <>
                              <circle
                                r={nodeRadius}
                                fill={nodeFill}
                                stroke={nodeStroke}
                                strokeWidth={1.9}
                              />
                              <circle
                                r={nodeRadius - 3.6}
                                fill="none"
                                stroke={glyphStroke}
                                strokeOpacity={0.62}
                                strokeWidth={1.1}
                              />
                            </>
                          ) : (
                            <circle
                              r={nodeRadius}
                              fill={nodeFill}
                              stroke={nodeStroke}
                              strokeWidth={isAffordable ? 2.2 : 1.7}
                            />
                          )}

                          {node.maxRank > 1 && !isFutureEpoch && (
                            <g pointerEvents="none">
                              {Array.from({ length: Math.min(node.maxRank, 8) }).map(
                                (_, segmentIndex) => {
                                  const segmentTotal = Math.min(node.maxRank, 8);
                                  const stepDeg = 360 / segmentTotal;
                                  const gapDeg = segmentTotal > 5 ? 9 : 13;
                                  const startAngle = segmentIndex * stepDeg + gapDeg * 0.5;
                                  const endAngle = (segmentIndex + 1) * stepDeg - gapDeg * 0.5;
                                  const filledThreshold =
                                  (rank / node.maxRank) * segmentTotal;
                                  const isSegmentFilled = segmentIndex + 0.5 <= filledThreshold;
                                  return (
                                    <path
                                      key={`${node.id}-seg-${segmentIndex}`}
                                      d={describeCircularArcPath(
                                        rankRingRadius,
                                        startAngle,
                                        endAngle,
                                      )}
                                      fill="none"
                                      stroke={
                                        isSegmentFilled
                                          ? familyAccent
                                          : isDarkCosmicBackdrop
                                            ? 'rgba(148, 163, 184, 0.28)'
                                            : 'rgba(100, 116, 139, 0.3)'
                                      }
                                      strokeWidth={2.2}
                                      strokeLinecap="round"
                                    />
                                  );
                                },
                              )}
                            </g>
                          )}

                          <g transform="scale(0.86)" pointerEvents="none">
                            {familyStyle.glyphPaths.map((glyphPath, pathIndex) => (
                              <path
                                key={`${node.id}-glyph-${pathIndex}`}
                                d={glyphPath}
                                fill={
                                  node.category === 'big_node' || isFullyStudied
                                    ? glyphStroke
                                    : 'none'
                                }
                                fillOpacity={isFullyStudied ? 0.25 : 0.16}
                                stroke={glyphStroke}
                                strokeWidth={1.55}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            ))}
                          </g>

                          {(node.goldCost > 0 || node.diamondCost > 0) && !isFullyStudied && (
                            <circle
                              cx={nodeRadius * 0.74}
                              cy={-nodeRadius * 0.74}
                              r={3.3}
                              fill={node.diamondCost > 0 ? '#38bdf8' : '#facc15'}
                              stroke={isDarkCosmicBackdrop ? '#0b1220' : '#ffffff'}
                              strokeWidth={1.1}
                            />
                          )}

                          {shouldDisplayLabel && (
                            <text
                              y={nodeRadius + (node.maxRank > 1 ? 16 : 13)}
                              textAnchor="middle"
                              fontSize={10.2}
                              fontWeight={isSelected || isHovered ? 750 : 600}
                              fill={isDarkCosmicBackdrop ? '#f1f5f9' : '#0f172a'}
                              stroke={
                                isDarkCosmicBackdrop
                                  ? 'rgba(7, 11, 20, 0.9)'
                                  : 'rgba(248, 250, 252, 0.94)'
                              }
                              strokeWidth={3.2}
                              style={{ paintOrder: 'stroke' }}
                              pointerEvents="none"
                            >
                              {node.displayName}
                            </text>
                          )}
                        </g>
                      );
                    })}

                    {purchaseBursts.map((burst) => (
                      <g
                        key={burst.burstKey}
                        transform={`translate(${burst.worldX}, ${burst.worldY})`}
                        pointerEvents="none"
                      >
                        <circle
                          r={12}
                          fill="none"
                          stroke={burst.accentColor}
                          strokeWidth={3}
                          className={styles.purchaseBurstWave}
                        />
                        <circle
                          r={6}
                          fill={burst.accentColor}
                          className={styles.purchaseBurstCore}
                        />
                      </g>
                    ))}
                  </g>
                </svg>

                {hoveredTooltip && (hoveredNode || hoveredCore) && (
                  <div
                    className={styles.mapTooltipCard}
                    style={{
                      left: `${clamp(hoveredTooltip.screenX + 14, 12, Math.max(12, viewportSize.width - 278))}px`,
                      top: `${clamp(hoveredTooltip.screenY - 14, 12, Math.max(12, viewportSize.height - 150))}px`,
                    }}
                  >
                    {hoveredCore ? (
                      <>
                        <div className={styles.tooltipTopRow}>
                          <span className={styles.tooltipCategoryTag}>
                          Ядро эпохи E{hoveredCore.epoch}
                          </span>
                          <span className={styles.tooltipRankTag}>
                            {isCoreLit(hoveredCore.epoch, litIndex) ? 'Открыто' : 'Закрыто'}
                          </span>
                        </div>
                        <strong className={styles.tooltipTitle}>{hoveredCore.displayName}</strong>
                        <p className={styles.tooltipDesc}>{hoveredCore.desc}</p>
                      </>
                    ) : hoveredNode ? (
                      <>
                        <div className={styles.tooltipTopRow}>
                          <span className={styles.tooltipCategoryTag}>
                            {
                              CONSTELLATION_FAMILY_STYLES[
                                nodeFamilyById[hoveredNode.id] ?? 'stellar_core'
                              ].shortLabel
                            }{' '}
                          • {CATEGORY_LABELS[hoveredNode.category]}
                          </span>
                          <span className={styles.tooltipRankTag}>
                            {save.purchasedNodes[hoveredNode.id] ?? 0}/{hoveredNode.maxRank}
                          </span>
                        </div>
                        <strong className={styles.tooltipTitle}>{hoveredNode.displayName}</strong>
                        <p className={styles.tooltipDesc}>{hoveredNode.desc}</p>
                        <div className={styles.tooltipFooterRow}>
                          <span>{formatBigNumber(hoveredNode.cost)} пыли</span>
                          {hoveredNode.goldCost > 0 && (
                            <span className={styles.goldText}>{hoveredNode.goldCost} зол.</span>
                          )}
                          {hoveredNode.diamondCost > 0 && (
                            <span className={styles.diamondText}>
                              {hoveredNode.diamondCost} алм.
                            </span>
                          )}
                          <span
                            className={styles.tooltipStatusText}
                            data-ok={buyEligibilityById[hoveredNode.id]?.ok ?? false}
                          >
                            {(save.purchasedNodes[hoveredNode.id] ?? 0) >= hoveredNode.maxRank
                              ? 'Изучено'
                              : buyEligibilityById[hoveredNode.id]?.ok
                                ? 'Двойной клик: изучить'
                                : buyEligibilityById[hoveredNode.id]?.reasonText}
                          </span>
                        </div>
                      </>
                    ) : null}
                  </div>
                )}

                <div className={styles.mapLegend} data-map-ui="true">
                  <span className={styles.legendItem}>
                    <span
                      className={styles.legendSwatch}
                      style={{
                        background: isDarkCosmicBackdrop ? '#38bdf8' : '#2563eb',
                        borderColor: isDarkCosmicBackdrop ? '#f8fafc' : '#0f172a',
                      }}
                    />
                  Изучено
                  </span>
                  <span className={styles.legendItem}>
                    <span
                      className={styles.legendSwatch}
                      style={{
                        background: 'transparent',
                        borderColor: isDarkCosmicBackdrop ? '#34d399' : '#059669',
                      }}
                    />
                  Доступно
                  </span>
                  <span className={styles.legendItem}>
                    <span
                      className={styles.legendSwatch}
                      style={{
                        background: 'transparent',
                        borderColor: '#facc15',
                      }}
                    />
                  Золото / Мост
                  </span>
                  <span className={styles.legendItem}>
                    <span
                      className={styles.legendSwatch}
                      style={{
                        background: 'transparent',
                        borderColor: '#38bdf8',
                      }}
                    />
                  Алмазы
                  </span>
                </div>

                <div className={styles.minimapCard} data-map-ui="true">
                  <div className={styles.minimapHeader}>
                    <span>Обзор E0–E9</span>
                    <span>{Math.round(viewport.zoom * 100)}%</span>
                  </div>
                  <svg
                    width={MINIMAP_WIDTH}
                    height={MINIMAP_HEIGHT}
                    className={styles.minimapSvg}
                    onPointerDown={(pointerEvent) => {
                      pointerEvent.stopPropagation();
                      pointerEvent.currentTarget.setPointerCapture(pointerEvent.pointerId);
                      moveCameraFromMinimapEvent(
                        pointerEvent.clientX,
                        pointerEvent.clientY,
                        pointerEvent.currentTarget,
                      );
                    }}
                    onPointerMove={(pointerEvent) => {
                      if ((pointerEvent.buttons & 1) === 0) return;
                      pointerEvent.stopPropagation();
                      moveCameraFromMinimapEvent(
                        pointerEvent.clientX,
                        pointerEvent.clientY,
                        pointerEvent.currentTarget,
                      );
                    }}
                  >
                    {CONSTELLATION_NODES.map((node) => {
                      if (node.epoch > litIndex + 1) return null;
                      const layoutPoint = SHARED_CONSTELLATION_LAYOUT.positionsById[node.id];
                      if (!layoutPoint) return null;
                      const isOwned = (save.purchasedNodes[node.id] ?? 0) > 0;
                      const isAffordable = buyEligibilityById[node.id]?.ok ?? false;
                      return (
                        <circle
                          key={`mini-${node.id}`}
                          cx={minimapGeometry.projectX(layoutPoint.worldX)}
                          cy={minimapGeometry.projectY(layoutPoint.worldY)}
                          r={isOwned || isAffordable ? 1.7 : 1.1}
                          fill={
                            isOwned
                              ? '#38bdf8'
                              : isAffordable
                                ? '#34d399'
                                : isDarkCosmicBackdrop
                                  ? 'rgba(148, 163, 184, 0.35)'
                                  : 'rgba(100, 116, 139, 0.42)'
                          }
                        />
                      );
                    })}

                    {EPOCH_CORES.map((core) => {
                      const layoutPoint = SHARED_CONSTELLATION_LAYOUT.positionsById[core.id];
                      if (!layoutPoint) return null;
                      const isUnlocked = isCoreLit(core.epoch, litIndex);
                      return (
                        <circle
                          key={`mini-core-${core.id}`}
                          cx={minimapGeometry.projectX(layoutPoint.worldX)}
                          cy={minimapGeometry.projectY(layoutPoint.worldY)}
                          r={3.2}
                          fill={isUnlocked ? '#f59e0b' : 'rgba(148, 163, 184, 0.35)'}
                        />
                      );
                    })}

                    <rect
                      x={minimapGeometry.frameX}
                      y={minimapGeometry.frameY}
                      width={minimapGeometry.frameWidth}
                      height={minimapGeometry.frameHeight}
                      rx={3}
                      fill={
                        isDarkCosmicBackdrop
                          ? 'rgba(56, 189, 248, 0.14)'
                          : 'rgba(37, 99, 235, 0.12)'
                      }
                      stroke={isDarkCosmicBackdrop ? '#38bdf8' : '#2563eb'}
                      strokeWidth={1.3}
                    />
                  </svg>
                </div>
              </div>
            </div>
          )}

          {viewMode === 'list' && (
            <div className={styles.listViewStack}>
              <div className={styles.listFilterToolbar}>
                <input
                  type="text"
                  aria-label="Поиск узлов по названию или эффекту"
                  value={searchQuery}
                  onChange={(changeEvent) => setSearchQuery(changeEvent.target.value)}
                  placeholder="Поиск по названию или эффекту..."
                  className={styles.filterInput}
                />
                <select
                  aria-label="Семейство механик"
                  className={styles.familyFilterSelect}
                  value={activeFamilyFilter}
                  onChange={(changeEvent) =>
                    setActiveFamilyFilter(
                      changeEvent.target.value as 'all' | ConstellationFamilyId,
                    )
                  }
                >
                  <option value="all">Все семейства</option>
                  {CONSTELLATION_FAMILY_ORDER.map((familyId) => (
                    <option key={familyId} value={familyId}>
                      {CONSTELLATION_FAMILY_STYLES[familyId].label}
                    </option>
                  ))}
                </select>
                <Button
                  size="sm"
                  variant={listEpochFilter === 'affordable' ? 'primary' : 'outline'}
                  onPress={() => setListEpochFilter('affordable')}
                >
                  Доступные
                </Button>
                <Button
                  size="sm"
                  variant={listEpochFilter === 'all' ? 'primary' : 'outline'}
                  onPress={() => setListEpochFilter('all')}
                >
                  Все
                </Button>
                {EPOCHS.map((epochMeta) => (
                  <Button
                    key={epochMeta.id}
                    size="sm"
                    variant={listEpochFilter === epochMeta.index ? 'primary' : 'outline'}
                    onPress={() => setListEpochFilter(epochMeta.index)}
                  >
                    {epochMeta.id}
                  </Button>
                ))}
              </div>

              <div className={styles.nodeListGrid}>
                {filteredListNodes.map((node) => {
                  const rank = save.purchasedNodes[node.id] ?? 0;
                  const buyCheck = buyEligibilityById[node.id];
                  const familyStyle =
                    CONSTELLATION_FAMILY_STYLES[nodeFamilyById[node.id] ?? 'stellar_core'];
                  const cardAccent = isDarkCosmicBackdrop
                    ? familyStyle.darkAccent
                    : familyStyle.lightAccent;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      className={styles.nodeListCard}
                      data-selected={selectedId === node.id}
                      data-canbuy={buyCheck?.ok ?? false}
                      onClick={() => setSelectedId(node.id)}
                    >
                      <div className={styles.nodeListCardTop}>
                        <span className={styles.nodeListTitleGroup}>
                          <span
                            className={styles.familyColorDot}
                            style={{ backgroundColor: cardAccent }}
                          />
                          <strong>{node.displayName}</strong>
                        </span>
                        <span className={styles.nodeListRankMeta}>
                          E{node.epoch} • {rank}/{node.maxRank}
                        </span>
                      </div>
                      <div className={styles.nodeListDesc}>{node.desc}</div>
                      <div className={styles.nodeListCostRow}>
                        <span>{formatBigNumber(node.cost)} пыли</span>
                        {node.goldCost > 0 && (
                          <span className={styles.goldText}>{node.goldCost} зол.</span>
                        )}
                        {node.diamondCost > 0 && (
                          <span className={styles.diamondText}>{node.diamondCost} алм.</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {viewMode === 'stats' && (
            <div className={styles.statsViewStack}>
              <div className={styles.summaryGrid}>
                <div className={styles.summaryStat}>
                  <span className={styles.summaryStatLabel}>Сила удара</span>
                  <span className={styles.summaryStatValue}>
                    {formatBigNumber(resolvedStats.impactPower)}
                  </span>
                </div>
                <div className={styles.summaryStat}>
                  <span className={styles.summaryStatLabel}>Множитель непрямого урона</span>
                  <span className={styles.summaryStatValue}>
                    {(resolvedStats.secondaryDamageMult * 100).toFixed(0)}%
                  </span>
                </div>
                <div className={styles.summaryStat}>
                  <span className={styles.summaryStatLabel}>Макс. скорость / Ускорение</span>
                  <span className={styles.summaryStatValue}>
                    {Math.round(resolvedStats.maxSpeed)} /{' '}
                    {Math.round(resolvedStats.acceleration)}
                  </span>
                </div>
                <div className={styles.summaryStat}>
                  <span className={styles.summaryStatLabel}>Сохранение скорости при ударе</span>
                  <span className={styles.summaryStatValue}>
                    {(resolvedStats.collisionSpeedRetention * 100).toFixed(1)}%
                  </span>
                </div>
                <div className={styles.summaryStat}>
                  <span className={styles.summaryStatLabel}>Радиус притяжения</span>
                  <span className={styles.summaryStatValue}>
                    {Math.round(resolvedStats.fragmentGravityRadius)} ед.
                  </span>
                </div>
                <div className={styles.summaryStat}>
                  <span className={styles.summaryStatLabel}>Базовое время этапа</span>
                  <span className={styles.summaryStatValue}>
                    {formatDuration(resolvedStats.baseTimeTotal)}
                  </span>
                </div>
                <div className={styles.summaryStat}>
                  <span className={styles.summaryStatLabel}>Шанс крита / Крит-урон</span>
                  <span className={styles.summaryStatValue}>
                    {(resolvedStats.criticalChance * 100).toFixed(1)}% / ×
                    {resolvedStats.criticalDamageMult}
                  </span>
                </div>
                <div className={styles.summaryStat}>
                  <span className={styles.summaryStatLabel}>Доход пыли / Набор массы</span>
                  <span className={styles.summaryStatValue}>
                    ×{resolvedStats.stardustGainMult.toFixed(2)} / ×
                    {resolvedStats.massGainMultiplier.toFixed(2)}
                  </span>
                </div>
                <div className={styles.summaryStat}>
                  <span className={styles.summaryStatLabel}>
                    Резонанс эпохи E{save.selectedMilestoneIndex}
                  </span>
                  <span className={styles.summaryStatValue}>
                    ×
                    {computeEpochResonanceMultiplier(
                      save.purchasedNodes,
                      save.selectedMilestoneIndex,
                    ).toFixed(2)}{' '}
                    (
                    {Math.round(
                      computeEpochNodeMasteryRatio(
                        save.purchasedNodes,
                        save.selectedMilestoneIndex,
                      ) * 100,
                    )}
                    %)
                  </span>
                </div>
              </div>

              <div className={styles.panelCard}>
                <h4 className={styles.panelTitle}>Активные механики и события</h4>
                <div className={styles.chipWrapGroup}>
                  {resolvedStats.unlockedEvents.map((eventId) => (
                    <span key={eventId} className={styles.currencyChip}>
                      {EVENT_LABELS[eventId] ?? eventId}
                    </span>
                  ))}
                  {resolvedStats.unlockedAffixes.map((affixId) => (
                    <span key={affixId} className={styles.currencyChip}>
                      {AFFIX_LABELS[affixId] ?? affixId}
                    </span>
                  ))}
                </div>
              </div>

              {litIndex >= 8 && (
                <div className={styles.panelCard}>
                  <h4 className={styles.panelTitle}>
                    Законы физики в эпохе E9 (Чёрная дыра)
                  </h4>
                  <div className={styles.chipWrapGroup}>
                    {m9Laws.map((law) => (
                      <span
                        key={law.id}
                        className={styles.lawPill}
                        data-disabled={law.disabled}
                      >
                        {law.label}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <aside className={styles.inspectorCard}>
          {selectedCore ? (
            <>
              <div className={styles.inspectorHeaderRow}>
                <span className={styles.currencyChip}>Ядро эпохи E{selectedCore.epoch}</span>
                <span
                  className={styles.inspectorStatusTag}
                  data-unlocked={isCoreLit(selectedCore.epoch, litIndex)}
                >
                  {isCoreLit(selectedCore.epoch, litIndex) ? 'Активировано' : 'Не открыто'}
                </span>
              </div>

              <div className={styles.coreInspectorHero}>
                {epochCorePreviewUrls[selectedCore.epoch] && (
                  <svg width={64} height={64} viewBox="-32 -32 64 64">
                    <circle
                      r={28}
                      fill={isDarkCosmicBackdrop ? '#0b1220' : '#e2e8f0'}
                      stroke={
                        isDarkCosmicBackdrop
                          ? EPOCH_SECTOR_VISUALS[selectedCore.epoch]?.darkRingStroke
                          : EPOCH_SECTOR_VISUALS[selectedCore.epoch]?.lightRingStroke
                      }
                      strokeWidth={2}
                    />
                    <image
                      href={epochCorePreviewUrls[selectedCore.epoch]}
                      x={-28}
                      y={-28}
                      width={56}
                      height={56}
                    />
                  </svg>
                )}
                <div>
                  <h3 className={styles.modalTitle}>{selectedCore.displayName}</h3>
                  <div className={styles.coreMasteryLine}>
                    Освоено {epochMasteryStats[selectedCore.epoch]?.masteryPercent ?? 0}% •
                    Резонанс ×
                    {(epochMasteryStats[selectedCore.epoch]?.resonanceMultiplier ?? 1).toFixed(2)}
                  </div>
                </div>
              </div>

              <p className={styles.modalSubtitle}>{selectedCore.desc}</p>

              {selectedCoreGrants.length > 0 && (
                <div className={styles.inspectorSection}>
                  <span className={styles.inspectorSectionLabel}>Эффекты ядра:</span>
                  <ul className={styles.inspectorEffectList}>
                    {selectedCoreGrants.map((grantLine) => (
                      <li key={grantLine}>{grantLine}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className={styles.inspectorHintBox}>
                Условие открытия: прохождение рубежа M{Math.max(0, selectedCore.epoch - 1)} (
                {MILESTONES[Math.max(0, selectedCore.epoch - 1)]?.displayName})
              </div>

              {selectedNodeChildren.length > 0 && (
                <div className={styles.inspectorSection}>
                  <span className={styles.inspectorSectionLabel}>Стартовые узлы эпохи:</span>
                  <div className={styles.chipWrapGroup}>
                    {selectedNodeChildren.map((childId) => (
                      <button
                        key={childId}
                        type="button"
                        className={styles.dependencyChip}
                        data-owned={(save.purchasedNodes[childId] ?? 0) > 0}
                        onClick={() => focusAndSelectTarget(childId)}
                      >
                        {resolvePrerequisiteDisplayTitle(childId)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : selectedNode && selectedNodeFamilyStyle ? (
            <>
              <div className={styles.inspectorHeaderRow}>
                <span className={styles.inspectorFamilyBadge}>
                  <svg width={16} height={16} viewBox="-7 -7 14 14">
                    {selectedNodeFamilyStyle.glyphPaths.map((glyphPath, pathIndex) => (
                      <path
                        key={`insp-glyph-${pathIndex}`}
                        d={glyphPath}
                        fill="none"
                        stroke={
                          isDarkCosmicBackdrop
                            ? selectedNodeFamilyStyle.darkAccent
                            : selectedNodeFamilyStyle.lightAccent
                        }
                        strokeWidth={1.6}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    ))}
                  </svg>
                  <span>{selectedNodeFamilyStyle.label}</span>
                </span>
                <span className={styles.inspectorRankLabel}>
                  Ранг {selectedRank} / {selectedNode.maxRank}
                </span>
              </div>

              <div>
                <div className={styles.inspectorSubMeta}>
                  {selectedNode.id} • E{selectedNode.epoch} •{' '}
                  {CATEGORY_LABELS[selectedNode.category]}
                  {selectedNode.bridgeEpochs
                    ? ` • Мост E${selectedNode.bridgeEpochs[0]}–E${selectedNode.bridgeEpochs[1]}`
                    : ''}
                </div>
                <h3 className={styles.modalTitle}>{selectedNode.displayName}</h3>
              </div>

              <div className={styles.rankMeterRow} aria-label="Шкала рангов узла">
                {Array.from({ length: selectedNode.maxRank }).map((_, rankStepIndex) => (
                  <span
                    key={`${selectedNode.id}-rank-bar-${rankStepIndex}`}
                    className={styles.rankMeterSegment}
                    data-filled={rankStepIndex < selectedRank}
                    style={
                      rankStepIndex < selectedRank
                        ? {
                          backgroundColor: isDarkCosmicBackdrop
                            ? selectedNodeFamilyStyle.darkAccent
                            : selectedNodeFamilyStyle.lightAccent,
                        }
                        : undefined
                    }
                  />
                ))}
              </div>

              <p className={styles.modalSubtitle}>{selectedNode.desc}</p>

              {selectedNodeEffects.length > 0 && (
                <div className={styles.inspectorSection}>
                  <span className={styles.inspectorSectionLabel}>Числовые параметры:</span>
                  <ul className={styles.inspectorEffectList}>
                    {selectedNodeEffects.map((effectLine) => (
                      <li key={effectLine}>{effectLine}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className={styles.inspectorSection}>
                <span className={styles.inspectorSectionLabel}>Стоимость ранга:</span>
                <div className={styles.chipWrapGroup}>
                  <span className={styles.currencyChip}>
                    <span className={styles.dotDust} />
                    {formatBigNumber(selectedNode.cost)} пыли
                  </span>
                  {selectedNode.goldCost > 0 && (
                    <span className={styles.currencyChip}>
                      <span className={styles.dotGold} />
                      <span className={styles.goldText}>{selectedNode.goldCost} золота</span>
                    </span>
                  )}
                  {selectedNode.diamondCost > 0 && (
                    <span className={styles.currencyChip}>
                      <span className={styles.dotDiamond} />
                      <span className={styles.diamondText}>
                        {selectedNode.diamondCost} алмазов
                      </span>
                    </span>
                  )}
                </div>
              </div>

              {(selectedNode.requiresAny.length > 0 ||
                selectedNode.requiresPurchased.length > 0) && (
                <div className={styles.inspectorSection}>
                  <span className={styles.inspectorSectionLabel}>Требуемые узлы:</span>
                  <div className={styles.chipWrapGroup}>
                    {Array.from(
                      new Set([
                        ...selectedNode.requiresPurchased,
                        ...selectedNode.requiresAny,
                      ]),
                    ).map((prerequisiteId) => {
                      const isMet = prerequisiteId.startsWith('EC')
                        ? isCoreLit(Number.parseInt(prerequisiteId.slice(2), 10), litIndex)
                        : (save.purchasedNodes[prerequisiteId] ?? 0) > 0;
                      return (
                        <button
                          key={prerequisiteId}
                          type="button"
                          className={styles.dependencyChip}
                          data-owned={isMet}
                          onClick={() => focusAndSelectTarget(prerequisiteId)}
                        >
                          {isMet ? '✓ ' : ''}
                          {resolvePrerequisiteDisplayTitle(prerequisiteId)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {selectedNodeChildren.length > 0 && (
                <div className={styles.inspectorSection}>
                  <span className={styles.inspectorSectionLabel}>Открывает ветку:</span>
                  <div className={styles.chipWrapGroup}>
                    {selectedNodeChildren.slice(0, 8).map((childId) => (
                      <button
                        key={childId}
                        type="button"
                        className={styles.dependencyChip}
                        data-owned={(save.purchasedNodes[childId] ?? 0) > 0}
                        onClick={() => focusAndSelectTarget(childId)}
                      >
                        {resolvePrerequisiteDisplayTitle(childId)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {selectedRank >= selectedNode.maxRank ? (
                <Button isDisabled variant="secondary">
                  <Check />
                  Изучено полностью
                </Button>
              ) : (
                <>
                  {!selectedBuyCheck?.ok && selectedBuyCheck?.reasonText && (
                    <div className={styles.inspectorLockNotice}>
                      <Lock style={{ width: 14, height: 14, flexShrink: 0 }} />
                      <span>{selectedBuyCheck.reasonText}</span>
                    </div>
                  )}
                  <Button
                    variant="primary"
                    isDisabled={!selectedBuyCheck?.ok}
                    onPress={() => triggerNodePurchaseWithBurst(selectedNode.id)}
                  >
                    Изучить ({formatBigNumber(selectedNode.cost)} пыли)
                  </Button>
                </>
              )}
            </>
          ) : (
            <p className={styles.modalSubtitle}>
              Выберите узел или ядро эпохи на звёздной карте.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
