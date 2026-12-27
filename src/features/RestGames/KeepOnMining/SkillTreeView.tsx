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

const NODE_BY_ID: Record<string, SkillNodeDefinition> = Object.fromEntries(
  SKILL_TREE_NODES.map((node) => [node.id, node]),
);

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
  const [selectedId, setSelectedId] = useState<string>('spawnMoreRocks_1');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const affordableCycleRef = useRef(0);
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
    const el = viewportRef.current;
    if (!el) {
      return;
    }
    const nextZoom = targetZoom ?? zoomRef.current;
    const rect = el.getBoundingClientRect();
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
  }, [centerOnWorldPoint]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) {
      return;
    }
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = el.getBoundingClientRect();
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
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', onWheel);
    };
  }, [updateCamera]);

  const unlockedMap = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const node of SKILL_TREE_NODES) {
      map.set(node.id, isSkillNodeUnlocked(node, save));
    }
    return map;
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
    const list: {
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
      const childPos = getNodeScreenPosition(node);
      const childBought = getSkillLevel(save, node.id) > 0;
      const childUnlocked = Boolean(unlockedMap.get(node.id));
      for (const parentId of node.parents) {
        if (!visibleIdSet.has(parentId)) {
          continue;
        }
        const parent = NODE_BY_ID[parentId];
        if (!parent) {
          continue;
        }
        const parentPos = getNodeScreenPosition(parent);
        const parentBought = getSkillLevel(save, parentId) > 0;
        const state: 'bought' | 'unlocked' | 'locked' =
          childBought && parentBought
            ? 'bought'
            : childUnlocked && parentBought
              ? 'unlocked'
              : 'locked';
        list.push({
          key: `${parentId}->${node.id}`,
          x1: parentPos.sx,
          y1: parentPos.sy,
          x2: childPos.sx,
          y2: childPos.sy,
          state,
        });
      }
    }
    return list;
  }, [save, unlockedMap, visibleIdSet, visibleNodes]);

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return;
    }
    const target = event.target as HTMLElement;
    if (target.closest('[data-tree-ui="true"]')) {
      return;
    }
    dragStateRef.current = {
      active: true,
      moved: false,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      originPanX: panRef.current.x,
      originPanY: panRef.current.y,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setIsDragging(true);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== event.pointerId) {
      return;
    }
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
      drag.moved = true;
    }
    updateCamera({
      x: drag.originPanX + dx,
      y: drag.originPanY + dy,
    });
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== event.pointerId) {
      return;
    }
    drag.active = false;
    setIsDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const jumpToAffordable = () => {
    if (affordableNodes.length === 0) {
      return;
    }
    const idx = affordableCycleRef.current % affordableNodes.length;
    affordableCycleRef.current += 1;
    const targetNode = affordableNodes[idx];
    const pos = getNodeScreenPosition(targetNode);
    setSelectedId(targetNode.id);
    centerOnWorldPoint(pos.sx, pos.sy, Math.max(zoom, 0.82));
  };

  const adjustZoom = (delta: number) => {
    const el = viewportRef.current;
    if (!el) {
      return;
    }
    const rect = el.getBoundingClientRect();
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

  const inspectedNode = NODE_BY_ID[hoveredId ?? selectedId] ?? SKILL_TREE_NODES[0];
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
      className={`${styles.skillTreeViewport} ${isDragging ? styles.skillTreeViewportDragging : ''}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
    >
      <div className={styles.skillToolbar} data-tree-ui="true">
        <div className={styles.skillToolbarPill}>
          Улучшения: {stats.totalFiniteSkillPurchases} / {TOTAL_FINITE_SKILL_PURCHASES}
        </div>
        {stats.allFiniteSkillsPurchased && (
          <div className={styles.skillToolbarPill} style={{ borderColor: 'rgba(192, 132, 252, 0.7)', color: '#e9d5ff' }}>
            Бесконечные улучшения открыты!
          </div>
        )}
        {affordableNodes.length > 0 && (
          <button type="button" className={styles.secondaryBtn} onClick={jumpToAffordable}>
            Доступно: {affordableNodes.length} →
          </button>
        )}
      </div>

      <div className={styles.skillZoomControls} data-tree-ui="true">
        <button type="button" className={styles.secondaryBtn} onClick={() => adjustZoom(-0.15)}>
          −
        </button>
        <button type="button" className={styles.secondaryBtn} onClick={() => centerOnWorldPoint(0, 0, 0.86)}>
          Центр
        </button>
        <button type="button" className={styles.secondaryBtn} onClick={() => adjustZoom(0.15)}>
          +
        </button>
      </div>

      <div
        className={styles.skillTreeLayer}
        style={{ transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` }}
      >
        <svg className={styles.skillTreeEdgesSvg} width="1" height="1">
          {edges.map((edge) => (
            <line
              key={edge.key}
              x1={edge.x1}
              y1={edge.y1}
              x2={edge.x2}
              y2={edge.y2}
              stroke={
                edge.state === 'bought'
                  ? 'rgba(74, 222, 128, 0.72)'
                  : edge.state === 'unlocked'
                    ? 'rgba(122, 162, 255, 0.62)'
                    : 'rgba(255, 255, 255, 0.12)'
              }
              strokeWidth={edge.state === 'locked' ? 1.5 : 2.5}
              strokeDasharray={edge.state === 'locked' ? '6 6' : undefined}
              strokeLinecap="round"
            />
          ))}
        </svg>

        {visibleNodes.map((node) => {
          const pos = getNodeScreenPosition(node);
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
              data-tree-ui="true"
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
                left: `${pos.sx}px`,
                top: `${pos.sy}px`,
                borderColor: maxed
                  ? '#4ade80'
                  : unlocked
                    ? oreColor
                    : 'rgba(148, 163, 184, 0.25)',
              }}
              onMouseEnter={() => setHoveredId(node.id)}
              onMouseLeave={() => setHoveredId(null)}
              onClick={(event) => {
                event.stopPropagation();
                setSelectedId(node.id);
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

      <aside className={styles.skillInspector} data-tree-ui="true" aria-label="Сведения об улучшении">
        <div className={styles.skillInspectorHeader}>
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

        <p className={styles.skillInspectorDesc}>{inspectedNode.ruDesc}</p>

        {inspectedMaxed ? (
          <div className={styles.skillCostRow}>
            <span className={styles.costOk}>Улучшено на максимум</span>
            <span className={styles.costOk}>✓</span>
          </div>
        ) : !inspectedUnlocked ? (
          <div className={styles.skillCostRow}>
            <span style={{ color: '#94a3b8' }}>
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
                style={{ padding: '0.58rem 0.9rem', fontSize: '0.86rem' }}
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
      </aside>
    </div>
  );
}
