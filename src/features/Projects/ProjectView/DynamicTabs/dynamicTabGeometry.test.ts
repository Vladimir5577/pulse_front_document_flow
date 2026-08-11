import { describe, expect, it } from 'vitest';

import { DYN_TAB, computeTabShape, easeOutCubic, lerpMetrics } from './dynamicTabGeometry';

describe('easeOutCubic', () => {
  it('uses a clamped cubic ease-out curve', () => {
    expect(easeOutCubic(-1)).toBe(0);
    expect(easeOutCubic(0)).toBe(0);
    expect(easeOutCubic(0.5)).toBe(0.875);
    expect(easeOutCubic(1)).toBe(1);
    expect(easeOutCubic(2)).toBe(1);
  });
});

describe('computeTabShape', () => {
  it('clamps both morphs at their maximum radii', () => {
    const shape = computeTabShape({ x: 30, width: 40, canvasWidth: 100 });

    expect(shape).toMatchObject({
      rTop: DYN_TAB.R_TOP,
      rCutoutL: DYN_TAB.R_CUTOUT,
      rCutoutR: DYN_TAB.R_CUTOUT,
      rCanvasL: DYN_TAB.R_CANVAS,
      rCanvasR: DYN_TAB.R_CANVAS,
    });
  });

  it('sets both side radii to zero when the blob is flush with the canvas', () => {
    const shape = computeTabShape({ x: 0, width: 100, canvasWidth: 100 });

    expect(shape).toMatchObject({
      rCutoutL: 0,
      rCutoutR: 0,
      rCanvasL: 0,
      rCanvasR: 0,
      wingPathL: '',
      wingPathR: '',
    });
  });

  it('scales each radius linearly with its side distance', () => {
    const shape = computeTabShape({ x: 7, width: 40, canvasWidth: 54 });

    expect(shape.rCutoutL).toBeCloseTo(2.8);
    expect(shape.rCutoutR).toBeCloseTo(2.8);
    expect(shape.rCanvasL).toBeCloseTo(3.5);
    expect(shape.rCanvasR).toBeCloseTo(3.5);
  });

  it('clamps negative left and right distances to zero independently', () => {
    const leftOutside = computeTabShape({ x: -5, width: 40, canvasWidth: 100 });
    const rightOutside = computeTabShape({ x: 70, width: 40, canvasWidth: 100 });

    expect(leftOutside.rCutoutL).toBe(0);
    expect(leftOutside.rCanvasL).toBe(0);
    expect(leftOutside.rCutoutR).toBe(DYN_TAB.R_CUTOUT);
    expect(rightOutside.rCutoutR).toBe(0);
    expect(rightOutside.rCanvasR).toBe(0);
    expect(rightOutside.rCutoutL).toBe(DYN_TAB.R_CUTOUT);
  });

  it('returns the specified mirrored wing path endpoints', () => {
    const shape = computeTabShape({ x: 10, width: 75, canvasWidth: 100 });

    expect(shape.wingPathL).toBe('M 4 0 L 4 4 L 0 4 A 4 4 0 0 0 4 0 Z');
    expect(shape.wingPathR).toBe('M 0 0 L 0 6 L 6 6 A 6 6 0 0 1 0 0 Z');
  });

  it('curves the wings around the outer corner, not the inner one', () => {
    // Флаг направления дуги решает, что закрашено: квадрат минус четверть круга
    // (вогнутый переход в холст) или сама четверть круга (выпуклый кругляш в
    // углу вкладки). Центр обязан лежать в наружном углу, поэтому у левого
    // крыла sweep-flag 0, у зеркального правого — 1.
    const { wingPathL, wingPathR } = computeTabShape({ x: 40, width: 40, canvasWidth: 200 });

    expect(wingPathL).toMatch(/A 8 8 0 0 0 8 0 Z$/);
    expect(wingPathR).toMatch(/A 8 8 0 0 1 0 0 Z$/);
  });

  it('omits a wing path below the degeneracy threshold', () => {
    const shape = computeTabShape({ x: 0.5, width: 99, canvasWidth: 100 });

    expect(shape.rCutoutL).toBeCloseTo(0.2);
    expect(shape.rCutoutR).toBeCloseTo(0.2);
    expect(shape.wingPathL).toBe('');
    expect(shape.wingPathR).toBe('');
  });

  it('keeps the wing exactly at the degeneracy threshold', () => {
    // 0.25px — граница, ниже которой дуга схлопывается в невидимую точку:
    // ровно на ней путь ещё строится, а любой шаг вниз его уже убирает.
    const atThreshold = (DYN_TAB.DIST_MAX * 0.25) / DYN_TAB.R_CUTOUT;
    const shape = computeTabShape({ x: atThreshold, width: 10, canvasWidth: 1000 });

    expect(shape.rCutoutL).toBeCloseTo(0.25);
    expect(shape.wingPathL).not.toBe('');
  });

  it('reaches full radii exactly at the morph distance', () => {
    const shape = computeTabShape({
      x: DYN_TAB.DIST_MAX,
      width: 10,
      canvasWidth: DYN_TAB.DIST_MAX * 2 + 10,
    });

    expect(shape.rCutoutL).toBe(DYN_TAB.R_CUTOUT);
    expect(shape.rCutoutR).toBe(DYN_TAB.R_CUTOUT);
    expect(shape.rCanvasL).toBe(DYN_TAB.R_CANVAS);
    expect(shape.rCanvasR).toBe(DYN_TAB.R_CANVAS);
  });

  it('morphs each side independently between the edge and the full distance', () => {
    // Левый край вплотную, правый — на половине дистанции: стороны не связаны.
    const shape = computeTabShape({
      x: 0,
      width: 50,
      canvasWidth: 50 + DYN_TAB.DIST_MAX / 2,
    });

    expect(shape.rCutoutL).toBe(0);
    expect(shape.rCutoutR).toBeCloseTo(DYN_TAB.R_CUTOUT / 2);
    expect(shape.rCanvasR).toBeCloseTo(DYN_TAB.R_CANVAS / 2);
  });
});

describe('lerpMetrics', () => {
  const from = { x: 10, width: 40, canvasWidth: 200 };
  const to = { x: 50, width: 80, canvasWidth: 240 };

  it('interpolates x and width at the midpoint and uses the target canvas width', () => {
    expect(lerpMetrics(from, to, 0.5)).toEqual({ x: 30, width: 60, canvasWidth: 240 });
  });

  it('returns the endpoints at t=0 and t=1', () => {
    // На t=0 берётся исходная геометрия, но ширина холста — уже целевая:
    // холст к началу анимации мог смениться, и кадры не должны ехать по старой.
    expect(lerpMetrics(from, to, 0)).toEqual({ x: 10, width: 40, canvasWidth: 240 });
    expect(lerpMetrics(from, to, 1)).toEqual(to);
  });
});
