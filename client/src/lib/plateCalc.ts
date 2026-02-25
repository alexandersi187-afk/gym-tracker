// GymTracker — Plate Calculator Engine
// Greedy algorithm for barbell plate configuration
// Supports kg/lbs, IWF color coding, favorites, history, custom plate sets

// ─── Types ────────────────────────────────────────────────────────────────────

export interface PlateConfig {
  weight: number;      // kg
  color: string;       // IWF color hex
  colorName: string;   // for accessibility
  available: number;   // how many plates of this type (total, so per side = available/2)
  enabled: boolean;    // whether user has this plate
}

export interface BarbellPreset {
  id: string;
  name: string;
  weight: number;      // kg
}

export interface CalcSettings {
  barWeight: number;       // kg (default 20)
  useCollars: boolean;     // add 2.5 kg for collars
  unit: 'kg' | 'lbs';
  plates: PlateConfig[];
  barbellType: 'olympic' | 'ez' | 'dumbbell' | 'custom';
  customBarWeight: number;
}

export interface PlateResult {
  plate: number;           // kg
  count: number;           // per side
  color: string;
  colorName: string;
}

export interface CalcResult {
  success: boolean;
  exact: boolean;
  targetWeight: number;    // requested (kg)
  achievedWeight: number;  // actual (kg)
  nearestBelow: number | null;
  nearestAbove: number | null;
  platesPerSide: PlateResult[];
  totalPlates: number;
  weightPerSide: number;
  errorMessage: string | null;
}

export interface FavoriteEntry {
  id: string;
  label: string;
  weight: number;          // kg
  createdAt: number;
}

export interface HistoryEntry {
  id: string;
  weight: number;          // kg
  timestamp: number;
}

// ─── IWF Color Standard ───────────────────────────────────────────────────────

export const IWF_PLATES: PlateConfig[] = [
  { weight: 25,   color: '#DC2626', colorName: 'Red',    available: 4, enabled: true  },
  { weight: 20,   color: '#2563EB', colorName: 'Blue',   available: 4, enabled: true  },
  { weight: 15,   color: '#CA8A04', colorName: 'Yellow', available: 4, enabled: true  },
  { weight: 10,   color: '#16A34A', colorName: 'Green',  available: 4, enabled: true  },
  { weight: 5,    color: '#D1D5DB', colorName: 'White',  available: 4, enabled: true  },
  { weight: 2.5,  color: '#374151', colorName: 'Black',  available: 4, enabled: true  },
  { weight: 1.25, color: '#6B7280', colorName: 'Gray',   available: 4, enabled: true  },
  { weight: 0.5,  color: '#9CA3AF', colorName: 'LGray',  available: 4, enabled: false },
  { weight: 0.25, color: '#D1FAE5', colorName: 'Mint',   available: 4, enabled: false },
];

export const BARBELL_PRESETS: BarbellPreset[] = [
  { id: 'olympic',   name: 'Olympic Bar',  weight: 20   },
  { id: 'womens',    name: "Women's Bar",  weight: 15   },
  { id: 'ez',        name: 'EZ-Bar',       weight: 10   },
  { id: 'dumbbell',  name: 'Dumbbell',     weight: 2    },
  { id: 'trap',      name: 'Trap Bar',     weight: 25   },
];

export const WEIGHT_PRESETS_KG = [40, 60, 80, 100, 120, 140, 160];
export const WEIGHT_PRESETS_LBS = [95, 135, 185, 225, 275, 315, 365];

// ─── Storage Keys ─────────────────────────────────────────────────────────────

const SETTINGS_KEY  = 'gt_calc_settings';
const FAVORITES_KEY = 'gt_calc_favorites';
const HISTORY_KEY   = 'gt_calc_history';

// ─── Default Settings ─────────────────────────────────────────────────────────

export function getDefaultSettings(): CalcSettings {
  return {
    barWeight: 20,
    useCollars: false,
    unit: 'kg',
    plates: IWF_PLATES.map((p) => ({ ...p })),
    barbellType: 'olympic',
    customBarWeight: 20,
  };
}

export function loadCalcSettings(): CalcSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return getDefaultSettings();
    const parsed = JSON.parse(raw) as Partial<CalcSettings>;
    const defaults = getDefaultSettings();
    return {
      ...defaults,
      ...parsed,
      plates: parsed.plates ?? defaults.plates,
    };
  } catch {
    return getDefaultSettings();
  }
}

export function saveCalcSettings(s: CalcSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

// ─── Favorites ────────────────────────────────────────────────────────────────

export function loadFavorites(): FavoriteEntry[] {
  try {
    return JSON.parse(localStorage.getItem(FAVORITES_KEY) ?? '[]') as FavoriteEntry[];
  } catch { return []; }
}

export function saveFavorite(weight: number, label: string): FavoriteEntry {
  const favs = loadFavorites();
  const entry: FavoriteEntry = {
    id: `fav_${Date.now()}`,
    label,
    weight,
    createdAt: Date.now(),
  };
  favs.unshift(entry);
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(favs.slice(0, 20)));
  return entry;
}

export function removeFavorite(id: string): void {
  const favs = loadFavorites().filter((f) => f.id !== id);
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(favs));
}

// ─── History ──────────────────────────────────────────────────────────────────

export function loadHistory(): HistoryEntry[] {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]') as HistoryEntry[];
  } catch { return []; }
}

export function addToHistory(weight: number): void {
  const hist = loadHistory().filter((h) => h.weight !== weight);
  hist.unshift({ id: `h_${Date.now()}`, weight, timestamp: Date.now() });
  localStorage.setItem(HISTORY_KEY, JSON.stringify(hist.slice(0, 10)));
}

export function clearHistory(): void {
  localStorage.removeItem(HISTORY_KEY);
}

// ─── Unit Conversion ──────────────────────────────────────────────────────────

export const KG_TO_LBS = 2.20462;
export const LBS_TO_KG = 1 / KG_TO_LBS;

export function toDisplay(kg: number, unit: 'kg' | 'lbs'): number {
  return unit === 'lbs' ? Math.round(kg * KG_TO_LBS * 4) / 4 : kg;
}

export function toKg(val: number, unit: 'kg' | 'lbs'): number {
  return unit === 'lbs' ? val * LBS_TO_KG : val;
}

export function formatWeight(kg: number, unit: 'kg' | 'lbs'): string {
  const v = toDisplay(kg, unit);
  return `${v % 1 === 0 ? v : v.toFixed(2)} ${unit}`;
}

// ─── Greedy Algorithm ─────────────────────────────────────────────────────────

/**
 * Given a target weight per side (kg) and available plates (sorted desc),
 * returns the optimal plate configuration using a greedy approach.
 */
function greedyPlates(
  targetPerSide: number,
  plates: PlateConfig[],
): { plates: PlateResult[]; achieved: number } {
  // Sort descending by weight, only enabled plates
  const available = plates
    .filter((p) => p.enabled && p.available >= 2)
    .sort((a, b) => b.weight - a.weight);

  let remaining = Math.round(targetPerSide * 1000) / 1000; // avoid float drift
  const result: PlateResult[] = [];

  for (const plate of available) {
    if (remaining <= 0) break;
    const maxPerSide = Math.floor(plate.available / 2);
    const canUse = Math.min(maxPerSide, Math.floor(remaining / plate.weight + 1e-9));
    if (canUse > 0) {
      result.push({
        plate: plate.weight,
        count: canUse,
        color: plate.color,
        colorName: plate.colorName,
      });
      remaining = Math.round((remaining - plate.weight * canUse) * 1000) / 1000;
    }
  }

  const achieved = targetPerSide - remaining;
  return { plates: result, achieved };
}

/**
 * Find the nearest achievable weight (below and above) given available plates.
 */
function findNearest(
  targetPerSide: number,
  plates: PlateConfig[],
  step = 0.25,
): { below: number | null; above: number | null } {
  let below: number | null = null;
  let above: number | null = null;

  // Search ±20 kg per side (±40 kg total)
  for (let delta = step; delta <= 20; delta += step) {
    if (below === null) {
      const t = Math.round((targetPerSide - delta) * 1000) / 1000;
      if (t >= 0) {
        const { achieved } = greedyPlates(t, plates);
        if (Math.abs(achieved - t) < 1e-6) below = t;
      }
    }
    if (above === null) {
      const t = Math.round((targetPerSide + delta) * 1000) / 1000;
      const { achieved } = greedyPlates(t, plates);
      if (Math.abs(achieved - t) < 1e-6) above = t;
    }
    if (below !== null && above !== null) break;
  }

  return { below, above };
}

// ─── Main Calculate Function ──────────────────────────────────────────────────

export function calculate(
  targetWeight: number, // kg
  settings: CalcSettings,
  lang: string = 'ru',
): CalcResult {
  const ru = lang === 'ru';
  const barWeight = settings.barWeight + (settings.useCollars ? 2.5 : 0);

  if (targetWeight < barWeight) {
    return {
      success: false,
      exact: false,
      targetWeight,
      achievedWeight: barWeight,
      nearestBelow: null,
      nearestAbove: null,
      platesPerSide: [],
      totalPlates: 0,
      weightPerSide: 0,
      errorMessage: ru
        ? `Минимальный вес: ${barWeight} кг (вес грифа)`
        : `Minimum weight: ${barWeight} kg (bar weight)`,
    };
  }

  const loadWeight = targetWeight - barWeight;
  const weightPerSide = loadWeight / 2;

  const { plates: platesPerSide, achieved } = greedyPlates(weightPerSide, settings.plates);
  const achievedTotal = barWeight + achieved * 2;
  const exact = Math.abs(achievedTotal - targetWeight) < 1e-6;

  if (!exact) {
    const { below, above } = findNearest(weightPerSide, settings.plates);
    const nearestBelow = below !== null ? Math.round((barWeight + below * 2) * 1000) / 1000 : null;
    const nearestAbove = above !== null ? Math.round((barWeight + above * 2) * 1000) / 1000 : null;

    const belowStr = nearestBelow !== null ? `${nearestBelow} ${ru ? 'кг' : 'kg'}` : null;
    const aboveStr = nearestAbove !== null ? `${nearestAbove} ${ru ? 'кг' : 'kg'}` : null;
    const options = [belowStr, aboveStr].filter(Boolean).join(ru ? ' или ' : ' or ');

    return {
      success: false,
      exact: false,
      targetWeight,
      achievedWeight: achievedTotal,
      nearestBelow,
      nearestAbove,
      platesPerSide,
      totalPlates: platesPerSide.reduce((s, p) => s + p.count * 2, 0),
      weightPerSide,
      errorMessage: ru
        ? `Невозможно собрать точно. Ближайший: ${options}`
        : `Cannot achieve exact weight. Nearest: ${options}`,
    };
  }

  return {
    success: true,
    exact: true,
    targetWeight,
    achievedWeight: achievedTotal,
    nearestBelow: null,
    nearestAbove: null,
    platesPerSide,
    totalPlates: platesPerSide.reduce((s, p) => s + p.count * 2, 0),
    weightPerSide,
    errorMessage: null,
  };
}
