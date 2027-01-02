'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ORE_BY_KIND } from './catalogData';
import {
  computeSkillNodePrice,
  formatGameNumber,
  getSkillLevel,
  isSkillNodeUnlocked,
} from './formulas';
import { GameSprite } from './GameSprite';
import {
  SKILL_NODE_BY_ID,
  SKILL_TREE_NODES,
  TOTAL_FINITE_SKILL_PURCHASES,
} from './skillTreeData';
import type { DerivedStats, GameSaveData, SkillNodeDefinition } from './types';
import styles from './KeepOnMiningGame.module.css';

interface SkillTreeViewProps {
  save: GameSaveData;
  stats: DerivedStats;
  onBuySkill: (nodeId: string, buyMax: boolean) => void;
}

const GRID_SCALE = 0.88;
const MIN_ZOOM = 0.36;
const MAX_ZOOM = 1.5;
const SVG_MIN_X = -1700;
const SVG_MIN_Y = -1300;
const SVG_WIDTH = 4100;
const SVG_HEIGHT = 2500;
const DRAG_THRESHOLD_PX = 6;

function getNodeScreenPosition(node: SkillNodeDefinition): { sx: number; sy: number } {
  return {
    sx: node.x * GRID_SCALE,
    sy: -node.y * GRID_SCALE,
  };
}

export function SkillTreeView({ save, stats, onBuySkill }: SkillTreeViewProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(0.86);
  const panRef = useRef({ x: 0, y: 0 });
  const zoomRef = useRef(0.86);
  const [isDragging, setIsDragging] = useState(false);
  const [isInspectorCollapsed, setIsInspectorCollapsed] = useState(false);
  const [selectedId, setSelectedId] = useState<string>('spawnMoreRocks_1');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const affordableCycleRef = useRef(0);
  const suppressNextClickRef = useRef(false);
  const lastPointerTypeRef = useRef<string>('mouse');
  const dragStateRef = useRef<{
    active: boolean;
    moved: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    originPanX: number;
    originPanY: number;
  }>({
    active: false,
    moved: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    originPanX: 0,
    originPanY: 0,
  });

  const updateCamera = useCallback((nextPan: { x: number; y: number }, nextZoom?: number) => {
    panRef.current = nextPan;
    setPan(nextPan);
    if (nextZoom !== undefined) {
      zoomRef.current = nextZoom;
      setZoom(nextZoom);
    }
  }, []);

  const centerOnWorldPoint = useCallback((wx: number, wy: number, targetZoom?: number) => {
    const viewportElement = viewportRef.current;
    if (!viewportElement) {
      return;
    }
    const nextZoom = targetZoom ?? zoomRef.current;
    const rect = viewportElement.getBoundingClientRect();
    updateCamera(
      {
        x: rect.width / 2 - wx * nextZoom,
        y: rect.height / 2 - wy * nextZoom,
      },
      targetZoom,
    );
  }, [updateCamera]);

  useEffect(() => {
    centerOnWorldPoint(0, 0, 0.86);
    if (typeof window !== 'undefined' && window.innerWidth <= 760) {
      setIsInspectorCollapsed(true);
    }
  }, [centerOnWorldPoint]);

  useEffect(() => {
    const viewportElement = viewportRef.current;
    if (!viewportElement) {
      return;
    }
    const zoomViewportAtWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = viewportElement.getBoundingClientRect();
      const pointerX = event.clientX - rect.left;
      const pointerY = event.clientY - rect.top;
      const curZoom = zoomRef.current;
      const curPan = panRef.current;
      const factor = event.deltaY < 0 ? 1.12 : 0.89;
      const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, curZoom * factor));
      const worldX = (pointerX - curPan.x) / curZoom;
      const worldY = (pointerY - curPan.y) / curZoom;
      updateCamera(
        {
          x: pointerX - worldX * nextZoom,
          y: pointerY - worldY * nextZoom,
        },
        nextZoom,
      );
    };
    viewportElement.addEventListener('wheel', zoomViewportAtWheel, { passive: false });
    return () => {
      viewportElement.removeEventListener('wheel', zoomViewportAtWheel);
    };
  }, [updateCamera]);

  const unlockedMap = useMemo(() => {
    const unlockedById = new Map<string, boolean>();
    for (const node of SKILL_TREE_NODES) {
      unlockedById.set(node.id, isSkillNodeUnlocked(node, save));
    }
    return unlockedById;
  }, [save]);

  const visibleNodes = useMemo(() => {
    return SKILL_TREE_NODES.filter((node) => {
      if (node.isEndless) {
        return stats.allFiniteSkillsPurchased;
      }
      if (unlockedMap.get(node.id) || getSkillLevel(save, node.id) > 0) {
        return true;
      }
      return node.parents.some((parentId) => unlockedMap.get(parentId));
    });
  }, [save, stats.allFiniteSkillsPurchased, unlockedMap]);

  const visibleIdSet = useMemo(() => {
    return new Set(visibleNodes.map((node) => node.id));
  }, [visibleNodes]);

  const affordableNodes = useMemo(() => {
    return visibleNodes.filter((node) => {
      if (!unlockedMap.get(node.id)) {
        return false;
      }
      const level = getSkillLevel(save, node.id);
      if (!node.isEndless && level >= node.maxLevel) {
        return false;
      }
      const price = computeSkillNodePrice(node, save);
      return save.bars[node.currency] >= price;
    });
  }, [save, unlockedMap, visibleNodes]);

  const edges = useMemo(() => {
    const visibleEdges: {
      key: string;
      x1: number;
      y1: number;
      x2: number;
      y2: number;
      state: 'bought' | 'unlocked' | 'locked';
    }[] = [];

    for (const node of visibleNodes) {
      if (node.isEndless) {
        continue;
      }
      const childPosition = getNodeScreenPosition(node);
      const childBought = getSkillLevel(save, node.id) > 0;
      const childUnlocked = Boolean(unlockedMap.get(node.id));
      for (const parentId of node.parents) {
        if (!visibleIdSet.has(parentId)) {
          continue;
        }
        const parent = SKILL_NODE_BY_ID[parentId];
        if (!parent) {
          continue;
        }
        const parentPosition = getNodeScreenPosition(parent);
        const parentBought = getSkillLevel(save, parentId) > 0;
        const state: 'bought' | 'unlocked' | 'locked' =
          childBought && parentBought
            ? 'bought'
            : childUnlocked && parentBought
              ? 'unlocked'
              : 'locked';
        visibleEdges.push({
          key: `${parentId}->${node.id}`,
          x1: parentPosition.sx,
          y1: parentPosition.sy,
          x2: childPosition.sx,
          y2: childPosition.sy,
          state,
        });
      }
    }
    return visibleEdges;
  }, [save, unlockedMap, visibleIdSet, visibleNodes]);

  const beginViewportPan = (event: React.PointerEvent<HTMLDivElement>) => {
    lastPointerTypeRef.current = event.pointerType;
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return;
    }
    const target = event.target as HTMLElement;
    if (target.closest('[data-tree-overlay="true"]')) {
      return;
    }
    suppressNextClickRef.current = false;
    dragStateRef.current = {
      active: true,
      moved: false,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originPanX: panRef.current.x,
      originPanY: panRef.current.y,
    };
  };

  const moveViewportPan = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== event.pointerId) {
      return;
    }
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (!drag.moved) {
      if (Math.hypot(dx, dy) <= DRAG_THRESHOLD_PX) {
        return;
      }
      drag.moved = true;
      suppressNextClickRef.current = true;
      setIsDragging(true);
      event.currentTarget.setPointerCapture(event.pointerId);
    }
    updateCamera({
      x: drag.originPanX + dx,
      y: drag.originPanY + dy,
    });
  };

  const endViewportPan = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== event.pointerId) {
      return;
    }
    drag.active = false;
    if (drag.moved) {
      setIsDragging(false);
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const suppressClickAfterPan = (event: React.MouseEvent<HTMLDivElement>) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      event.stopPropagation();
      event.preventDefault();
    }
  };

  const focusNextAffordableNode = () => {
    if (affordableNodes.length === 0) {
      return;
    }
    const affordableIndex = affordableCycleRef.current % affordableNodes.length;
    affordableCycleRef.current += 1;
    const targetNode = affordableNodes[affordableIndex];
    const targetPosition = getNodeScreenPosition(targetNode);
    setSelectedId(targetNode.id);
    centerOnWorldPoint(targetPosition.sx, targetPosition.sy, Math.max(zoom, 0.82));
  };

  const adjustZoom = (delta: number) => {
    const viewportElement = viewportRef.current;
    if (!viewportElement) {
      return;
    }
    const rect = viewportElement.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    const curZoom = zoomRef.current;
    const curPan = panRef.current;
    const nextZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, curZoom + delta));
    const worldX = (cx - curPan.x) / curZoom;
    const worldY = (cy - curPan.y) / curZoom;
    updateCamera(
      {
        x: cx - worldX * nextZoom,
        y: cy - worldY * nextZoom,
      },
      nextZoom,
    );
  };

  const toggleInspectorCollapse = () => {
    setIsInspectorCollapsed((previousCollapsed) => !previousCollapsed);
  };

  const inspectedNode = SKILL_NODE_BY_ID[hoveredId ?? selectedId] ?? SKILL_TREE_NODES[0];
  const inspectedLevel = getSkillLevel(save, inspectedNode.id);
  const inspectedUnlocked = Boolean(unlockedMap.get(inspectedNode.id));
  const inspectedMaxed = !inspectedNode.isEndless && inspectedLevel >= inspectedNode.maxLevel;
  const inspectedPrice = computeSkillNodePrice(inspectedNode, save);
  const inspectedOre = ORE_BY_KIND[inspectedNode.currency];
  const canAffordInspected =
    inspectedUnlocked &&
    !inspectedMaxed &&
    save.bars[inspectedNode.currency] >= inspectedPrice;

  return (
    <div
      ref={viewportRef}
      className={[
        styles.skillTreeViewport,
        isDragging ? styles.skillTreeViewportDragging : '',
        isInspectorCollapsed ? styles.skillTreeViewportInspectorCollapsed : '',
      ]
        .filter(Boolean)
        .join(' ')}
      onPointerDown={beginViewportPan}
      onPointerMove={moveViewportPan}
      onPointerUp={endViewportPan}
      onPointerCancel={endViewportPan}
      onClickCapture={suppressClickAfterPan}
    >
      <div className={styles.skillToolbar} data-tree-overlay="true">
        <div className={styles.skillToolbarPill}>
          Улучшения: {stats.totalFiniteSkillPurchases} / {TOTAL_FINITE_SKILL_PURCHASES}
        </div>
        {stats.allFiniteSkillsPurchased && (
          <button
            type="button"
            className={styles.secondaryBtn}
            style={{ borderColor: 'var(--ag-endless)', color: 'var(--ag-endless)' }}
            onClick={() => {
              setSelectedId('endlessCobalt');
              centerOnWorldPoint(0, -1040 * GRID_SCALE, Math.max(zoom, 0.78));
            }}
          >
            Бесконечные улучшения →
          </button>
        )}
        {affordableNodes.length > 0 && (
          <button type="button" className={styles.secondaryBtn} onClick={focusNextAffordableNode}>
            Доступно: {affordableNodes.length} →
          </button>
        )}
      </div>

      <div className={styles.skillZoomControls} data-tree-overlay="true">
        <button type="button" className={styles.secondaryBtn} onClick={() => adjustZoom(-0.15)} aria-label="Отдалить">
          −
        </button>
        <button type="button" className={styles.secondaryBtn} onClick={() => centerOnWorldPoint(0, 0, 0.86)}>
          Центр
        </button>
        <button type="button" className={styles.secondaryBtn} onClick={() => adjustZoom(0.15)} aria-label="Приблизить">
          +
        </button>
      </div>

      <div
        className={styles.skillTreeLayer}
        style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
      >
        <svg
          className={styles.skillTreeEdgesSvg}
          width={SVG_WIDTH}
          height={SVG_HEIGHT}
          viewBox={`${SVG_MIN_X} ${SVG_MIN_Y} ${SVG_WIDTH} ${SVG_HEIGHT}`}
          style={{ left: `${SVG_MIN_X}px`, top: `${SVG_MIN_Y}px` }}
        >
          {edges.map((edge) => (
            <line
              key={edge.key}
              x1={edge.x1}
              y1={edge.y1}
              x2={edge.x2}
              y2={edge.y2}
              stroke={
                edge.state === 'bought'
                  ? 'color-mix(in srgb, var(--success) 72%, transparent)'
                  : edge.state === 'unlocked'
                    ? 'color-mix(in srgb, var(--ag-accent) 62%, transparent)'
                    : 'color-mix(in srgb, var(--foreground) 12%, transparent)'
              }
              strokeWidth={edge.state === 'locked' ? 1.5 : 2.5}
              strokeDasharray={edge.state === 'locked' ? '6 6' : undefined}
              strokeLinecap="round"
            />
          ))}
        </svg>

        {visibleNodes.map((node) => {
          const nodePosition = getNodeScreenPosition(node);
          const level = getSkillLevel(save, node.id);
          const unlocked = Boolean(unlockedMap.get(node.id));
          const maxed = !node.isEndless && level >= node.maxLevel;
          const price = computeSkillNodePrice(node, save);
          const affordable = unlocked && !maxed && save.bars[node.currency] >= price;
          const oreColor = ORE_BY_KIND[node.currency].color;
          const isSelected = selectedId === node.id;

          return (
            <button
              key={node.id}
              type="button"
              className={[
                styles.skillNodeBtn,
                isSelected ? styles.skillNodeSelected : '',
                affordable ? styles.skillNodeAffordable : '',
                maxed ? styles.skillNodeMaxed : '',
                node.isEndless ? styles.skillNodeEndless : '',
                !unlocked ? styles.skillNodeLocked : '',
              ]
                .filter(Boolean)
                .join(' ')}
              style={{
                left: `${nodePosition.sx}px`,
                top: `${nodePosition.sy}px`,
                borderColor: maxed
                  ? 'var(--success)'
                  : unlocked
                    ? oreColor
                    : 'color-mix(in srgb, var(--muted) 25%, transparent)',
              }}
              onMouseEnter={() => setHoveredId(node.id)}
              onMouseLeave={() => setHoveredId(null)}
              onClick={(event) => {
                event.stopPropagation();
                const wasSelected = selectedId === node.id;
                setSelectedId(node.id);
                if (lastPointerTypeRef.current === 'touch' && !wasSelected) {
                  return;
                }
                if (unlocked && !maxed && affordable) {
                  onBuySkill(node.id, event.shiftKey);
                } else if (unlocked && !maxed) {
                  onBuySkill(node.id, false);
                }
              }}
            >
              <GameSprite spriteKey={node.icon} size={42} alt={node.ruTitle} />
              {affordable && <span className={styles.skillNodePlusTag}>+</span>}
              <span className={styles.skillNodeLevelTag}>
                {node.isEndless ? `∞ ${level}` : maxed ? '✓' : `${level}/${node.maxLevel}`}
              </span>
            </button>
          );
        })}
      </div>

      <aside
        className={`${styles.skillInspector} ${isInspectorCollapsed ? styles.skillInspectorCollapsed : ''}`}
        data-tree-overlay="true"
        aria-label="Сведения об улучшении"
      >
        <div className={styles.skillInspectorHeader}>
          <div className={styles.skillInspectorTitleGroup}>
            <div className={styles.skillInspectorIconWrap}>
              <GameSprite spriteKey={inspectedNode.icon} size={36} alt={inspectedNode.ruTitle} />
            </div>
            <div>
              <h3 className={styles.skillInspectorTitle}>{inspectedNode.ruTitle}</h3>
              <div className={styles.skillInspectorSub}>
                {inspectedNode.isEndless
                  ? `Бесконечный узел • Уровень ${inspectedLevel}`
                  : `Уровень ${inspectedLevel} / ${inspectedNode.maxLevel}`}
              </div>
            </div>
          </div>
          <button
            type="button"
            className={styles.skillInspectorToggleBtn}
            aria-expanded={!isInspectorCollapsed}
            onClick={toggleInspectorCollapse}
          >
            {isInspectorCollapsed ? 'Развернуть' : 'Свернуть'}
          </button>
        </div>

        <div className={styles.skillInspectorBody}>
          <p className={styles.skillInspectorDesc}>{inspectedNode.ruDesc}</p>

          {inspectedMaxed ? (
            <div className={styles.skillCostRow}>
              <span className={styles.costOk}>Улучшено на максимум</span>
              <span className={styles.costOk}>✓</span>
            </div>
          ) : !inspectedUnlocked ? (
            <div className={styles.skillCostRow}>
              <span style={{ color: 'var(--muted)' }}>
                Откройте сначала соседний узел дерева
              </span>
            </div>
          ) : (
            <>
              <div className={styles.skillCostRow}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
                  <GameSprite spriteKey={inspectedOre.barSprite} size={22} alt={inspectedOre.ruName} />
                  <span>{inspectedOre.ruName} (слитки)</span>
                </span>
                <span className={canAffordInspected ? styles.costOk : styles.costShort}>
                  {formatGameNumber(save.bars[inspectedNode.currency])} / {formatGameNumber(inspectedPrice)}
                </span>
              </div>
              <div className={styles.skillBuyActions}>
                <button
                  type="button"
                  className={styles.primaryActionBtn}
                  disabled={!canAffordInspected}
                  onClick={() => onBuySkill(inspectedNode.id, false)}
                  style={{ padding: '0.58rem 0.9rem', fontSize: 'var(--text-sm)' }}
                >
                  Купить
                </button>
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  disabled={!canAffordInspected}
                  onClick={() => onBuySkill(inspectedNode.id, true)}
                  style={{ padding: '0.58rem 0.85rem' }}
                >
                  Макс.
                </button>
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
