// ── Brand utility ──────────────────────────────────────────────────────────
export type Brand<T, Name extends string> = T & { __brand: Name }

// ── Financial branded types ────────────────────────────────────────────────
// These prevent accidental arithmetic/comparison between Rial and Toman
// at compile time. Both are number at runtime.
export type Rial = Brand<number, 'Rial'>
export type Toman = Brand<number, 'Toman'>

// ── Shared assertion ───────────────────────────────────────────────────────
export function assertMoney(value: number): asserts value is number {
  if (!Number.isFinite(value)) {
    throw new Error(`Invalid money value: ${value}`)
  }
}

// ── Safe constructors ──────────────────────────────────────────────────────
// Throw on NaN/Infinity/-Infinity. Negative values are valid (debt/adjustment).
export function asRial(value: number): Rial {
  assertMoney(value)
  return value as Rial
}

export function asToman(value: number): Toman {
  assertMoney(value)
  return value as Toman
}

// ── Prisma helpers ─────────────────────────────────────────────────────────
// Safe extraction from Prisma Decimal (or plain number) with validation.
export function prismaRial(value: { toNumber(): number } | number): Rial {
  return asRial(typeof value === 'number' ? value : value.toNumber())
}

export function prismaToman(value: { toNumber(): number } | number): Toman {
  return asToman(typeof value === 'number' ? value : value.toNumber())
}

// ── Arithmetic helpers ─────────────────────────────────────────────────────
// Branded-type arithmetic: keeps the result branded.
export function addRial(a: Rial, b: Rial): Rial { return (a + b) as Rial }
export function subRial(a: Rial, b: Rial): Rial { return (a - b) as Rial }
export function addToman(a: Toman, b: Toman): Toman { return (a + b) as Toman }
export function subToman(a: Toman, b: Toman): Toman { return (a - b) as Toman }
export function mulToman(a: Toman, b: number): Toman { return (a * b) as Toman }
export function divToman(a: Toman, b: number): Toman { return Math.floor(a / b) as Toman }

// ── Conversion helpers (Rial ↔ Toman) ──────────────────────────────────────
// Accept plain number (callers outside finance core) — also accept branded
// types since they extend number. Uses Math.floor for Rial→Toman and
// Math.round for Toman→Rial — DO NOT change conversion semantics.

export function toToman(rial: number): Toman {
  const n = Number(rial)
  if (!Number.isFinite(n)) return 0 as Toman
  return Math.floor(n / 10) as Toman
}

export function toRial(toman: number): Rial {
  const n = Number(toman)
  if (!Number.isFinite(n)) return 0 as Rial
  return Math.round(n * 10) as Rial
}

// Branded-input wrappers for explicit conversions within finance core.
export function rialToToman(rial: Rial): Toman { return toToman(rial) }
export function tomanToRial(toman: Toman): Rial { return toRial(toman) }
