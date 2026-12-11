import { Temporal } from "temporal-polyfill";
import * as z from "zod";

const DAY_MS = 86_400_000n;

// Added to a Binary Time calculated from the epoch
// to ensure no negatives and to allow for dates
// far in the past and future without overflow issues.
// Approximately 24.08 billion years in BinaryTime
const BINARY_TIME_OFFSET = (1n << 42n) << 64n;

// The @ symbol, 16 hex digits, a period, and 16 hex digits
// Represents 128 bits, or 16 bytes
// This representation is 34 bytes long
const BINARY_TIME_REGEX = /^@[0-9a-f]{16}\.[0-9a-f]{16}$/;

export type BinaryTime = bigint;
const BinaryTimeFormatError = new Error("Invalid binary time format");

export function binaryTimeFromString(s: string): BinaryTime {
  if (!BINARY_TIME_REGEX.test(s)) {
    throw BinaryTimeFormatError;
  }

  const [hi, lo] = s
    .slice(1)
    .split(".")
    .map((part) => BigInt(`0x${part}`));
  return (hi << 64n) | lo;
}

export function binaryTimeToString(b: BinaryTime): string {
  const { whole, frac } = partsFromBigInt(b);

  const hi = whole.toString(16).padStart(16, "0");
  const lo = frac.toString(16).padStart(16, "0");
  return `@${hi}.${lo}`;
}

const zBinaryTimeString = z
  .string()
  .regex(BINARY_TIME_REGEX, { error: "Invalid binary time format" });

export const zBinaryTime = z.codec(zBinaryTimeString, z.bigint(), {
  encode: binaryTimeToString,
  decode: binaryTimeFromString,
});

export function binaryTimeNow(): BinaryTime {
  const now = Temporal.Now.instant();
  return binaryTimeFromTemporalInstant(now);
}

export function binaryTimeFromTemporalInstant(instant: Temporal.Instant): BinaryTime {
  return binaryTimeFromMs(BigInt(instant.epochMilliseconds));
}

export function binaryTimeToTemporalInstant(binarytime: BinaryTime): Temporal.Instant {
  const ms = BigInt(binaryTimeToMs(binarytime));
  return new Temporal.Instant(ms * 1_000_000n);
}

export function binaryTimeFromDate(date: Date): BinaryTime {
  return binaryTimeFromMs(BigInt(date.getTime()));
}

export function binaryTimeFromMs(ms: bigint): BinaryTime {
  const whole = ms / DAY_MS;
  const remainder = ms % DAY_MS;
  const frac = (remainder << 64n) / DAY_MS;

  const deltaFromEpoch = (whole << 64n) | frac;
  return deltaFromEpoch + BINARY_TIME_OFFSET;
}

export function binaryTimeToMs(binarytime: BinaryTime): number {
  const deltaFromEpoch = binarytime - BINARY_TIME_OFFSET;
  const { whole, frac } = partsFromBigInt(deltaFromEpoch);

  return Number(whole * DAY_MS + ((frac * DAY_MS + (1n << 63n)) >> 64n));
}

export function binaryTimeFromMsNumber(ms: number): BinaryTime {
  return binaryTimeFromMs(BigInt(ms));
}

export function binaryTimeToMsNumber(binarytime: BinaryTime): number {
  return Number(binaryTimeToMs(binarytime));
}

export function binaryTimeToDate(binarytime: BinaryTime): Date {
  return new Date(binaryTimeToMs(binarytime));
}

function partsFromBigInt(num: bigint): {
  whole: bigint;
  frac: bigint;
} {
  const whole = num >> 64n;
  const frac = num & 0xffffffff_ffffffffn;

  return { whole, frac };
}

export function binaryTimeToUint8array(binarytime: BinaryTime): Uint8Array<ArrayBuffer> {
  const { whole, frac } = partsFromBigInt(binarytime);
  const buffer = new ArrayBuffer(16);
  const view = new DataView(buffer);
  view.setBigUint64(0, whole);
  view.setBigUint64(8, frac);
  return new Uint8Array(buffer);
}

export function binaryTimeFromUint8array(array: Uint8Array<ArrayBuffer>): BinaryTime {
  if (array.length !== 16) {
    throw new Error("Invalid binary time array length");
  }
  const view = new DataView(array.buffer);
  const whole = view.getBigUint64(0);
  const frac = view.getBigUint64(8);
  return (whole << 64n) | frac;
}
