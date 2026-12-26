import {
  OrenRuntimeError,
  type OrenArray,
  type OrenValue,
  type SafetyLimits,
  type VariableSnapshot,
} from './types';

const MAX_FORMAT_ARRAY_ITEMS = 12;

export type ScopeKind = 'global' | 'local';

export class Scope {
  readonly vars = new Map<string, OrenValue>();
  readonly parent: Scope | null;
  readonly kind: ScopeKind;

  constructor(kind: ScopeKind, parent: Scope | null = null) {
    this.kind = kind;
    this.parent = parent;
  }

  read(name: string, line: number): OrenValue {
    if (this.vars.has(name)) {
      return this.vars.get(name) ?? null;
    }
    if (this.parent !== null) {
      return this.parent.read(name, line);
    }
    throw new OrenRuntimeError(`Undefined variable '${name}'`, line);
  }

  write(name: string, value: OrenValue): void {
    // Inside a function, writes stay local unless explicitly mutating an array element reference.
    this.vars.set(name, value);
  }

  snapshot(rootGlobal: Scope): readonly VariableSnapshot[] {
    const out: VariableSnapshot[] = [];
    if (this !== rootGlobal) {
      for (const [name, value] of this.vars.entries()) {
        out.push({ name, value: formatValue(value), scope: 'local' });
      }
    }
    for (const [name, value] of rootGlobal.vars.entries()) {
      out.push({ name, value: formatValue(value), scope: 'global' });
    }
    return out;
  }
}

export function formatValue(value: OrenValue): string {
  if (value === null) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'number') return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(6)));
  if (value.length > MAX_FORMAT_ARRAY_ITEMS) {
    const head = value.slice(0, MAX_FORMAT_ARRAY_ITEMS).map(formatValue).join(', ');
    return `[${head}, ..., (n=${value.length})]`;
  }
  return `[${value.map(formatValue).join(', ')}]`;
}

export function assertNumber(value: OrenValue, context: string, line: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new OrenRuntimeError(`Expected a number for ${context}`, line);
  }
  return value;
}

export function assertBoolean(value: OrenValue, context: string, line: number): boolean {
  if (typeof value !== 'boolean') {
    throw new OrenRuntimeError(`Expected a boolean for ${context}`, line);
  }
  return value;
}

export function assertArray(value: OrenValue, name: string, line: number): OrenArray {
  if (!Array.isArray(value)) {
    throw new OrenRuntimeError(`'${name}' is not an array`, line);
  }
  return value;
}

export function assertValidIndex(arr: readonly OrenValue[], indexValue: OrenValue, line: number): number {
  const index = assertNumber(indexValue, 'array index', line);
  if (!Number.isInteger(index) || index < 1 || index > arr.length) {
    throw new OrenRuntimeError(
      `Index ${index} out of bounds (arrays are 1-based: 1..${arr.length})`,
      line,
    );
  }
  return index;
}

export function readArrayElement(arr: readonly OrenValue[], indexValue: OrenValue, line: number): {
  readonly index: number;
  readonly value: OrenValue;
} {
  const index = assertValidIndex(arr, indexValue, line);
  return { index, value: arr[index - 1] ?? null };
}

export function writeArrayElement(
  arr: OrenArray,
  indexValue: OrenValue,
  value: OrenValue,
  line: number,
): number {
  const index = assertValidIndex(arr, indexValue, line);
  arr[index - 1] = value;
  return index;
}

function assertArity(name: string, args: readonly OrenValue[], expected: number, line: number): void {
  if (args.length !== expected) {
    throw new OrenRuntimeError(`'${name}' expects ${expected} argument(s), got ${args.length}`, line);
  }
}

export const BUILT_IN_NAMES: ReadonlySet<string> = new Set([
  'length',
  'array',
  'floor',
  'ceil',
  'abs',
  'min',
  'max',
]);

export function callBuiltIn(
  name: string,
  args: readonly OrenValue[],
  limits: SafetyLimits,
  line: number,
): { readonly handled: true; readonly value: OrenValue } | { readonly handled: false } {
  switch (name) {
    case 'length': {
      assertArity(name, args, 1, line);
      const arr = assertArray(args[0] ?? null, 'length()', line);
      return { handled: true, value: arr.length };
    }
    case 'array': {
      assertArity(name, args, 1, line);
      const size = assertNumber(args[0] ?? null, 'array(size)', line);
      if (!Number.isInteger(size) || size < 0) {
        throw new OrenRuntimeError('array(size) requires a non-negative integer', line);
      }
      if (size > limits.maxArrayAllocation) {
        throw new OrenRuntimeError(
          `array(${size}) exceeds allocation limit (${limits.maxArrayAllocation})`,
          line,
        );
      }
      return { handled: true, value: new Array<OrenValue>(size).fill(0) };
    }
    case 'floor': {
      assertArity(name, args, 1, line);
      return { handled: true, value: Math.floor(assertNumber(args[0] ?? null, 'floor()', line)) };
    }
    case 'ceil': {
      assertArity(name, args, 1, line);
      return { handled: true, value: Math.ceil(assertNumber(args[0] ?? null, 'ceil()', line)) };
    }
    case 'abs': {
      assertArity(name, args, 1, line);
      return { handled: true, value: Math.abs(assertNumber(args[0] ?? null, 'abs()', line)) };
    }
    case 'min': {
      assertArity(name, args, 2, line);
      const a = assertNumber(args[0] ?? null, 'min()', line);
      const b = assertNumber(args[1] ?? null, 'min()', line);
      return { handled: true, value: Math.min(a, b) };
    }
    case 'max': {
      assertArity(name, args, 2, line);
      const a = assertNumber(args[0] ?? null, 'max()', line);
      const b = assertNumber(args[1] ?? null, 'max()', line);
      return { handled: true, value: Math.max(a, b) };
    }
    default:
      return { handled: false };
  }
}

export function nowMs(): number {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}
