import { type BinaryOp, type Expr, type LValue, type Program, type Stmt } from '../language/ast';
import { OrenSyntaxError } from '../language/lexer';
import { parse } from '../language/parser';
import {
  BUILT_IN_NAMES,
  Scope,
  assertArray,
  assertBoolean,
  assertNumber,
  assertValidIndex,
  callBuiltIn,
  formatValue,
  nowMs,
  readArrayElement,
  writeArrayElement,
} from './runtime';
import {
  OrenRuntimeError,
  SAFETY_LIMITS,
  type ExecutionError,
  type MutableOpCounts,
  type OrenArray,
  type OrenValue,
  type RunOptions,
  type RunResult,
  type SafetyLimits,
  type TraceStep,
  type TraceStepKind,
} from './types';

type FuncDeclStmt = Extract<Stmt, { readonly kind: 'FuncDecl' }>;

type ExecSignal =
  | { readonly type: 'normal' }
  | { readonly type: 'break' }
  | { readonly type: 'continue' }
  | { readonly type: 'return'; readonly value: OrenValue }
  | { readonly type: 'cap' };

type ResolvedTarget =
  | { readonly kind: 'var'; readonly scope: Scope; readonly name: string }
  | {
      readonly kind: 'index';
      readonly name: string;
      readonly arr: OrenArray;
      readonly index: number;
      readonly isRootArray: boolean;
    };

const NORMAL_SIGNAL: ExecSignal = { type: 'normal' };
const BREAK_SIGNAL: ExecSignal = { type: 'break' };
const CONTINUE_SIGNAL: ExecSignal = { type: 'continue' };
const CAP_SIGNAL: ExecSignal = { type: 'cap' };

const COMPARE_OPS: ReadonlySet<BinaryOp> = new Set(['==', '!=', '<', '<=', '>', '>=']);

class Evaluator {
  private readonly limits: SafetyLimits;
  private readonly mode: 'trace' | 'benchmark';
  private readonly rootScope: Scope;
  private readonly rootArray: OrenArray;
  private readonly functions = new Map<string, FuncDeclStmt>();
  private readonly ops: MutableOpCounts = {
    comparisons: 0,
    swaps: 0,
    arrayWrites: 0,
    arrayReads: 0,
    totalOps: 0,
  };
  private readonly prints: string[] = [];
  private readonly callStack: string[] = [];
  private readonly compareIndexStack: number[][] = [];
  private readonly trace: TraceStep[] | null;
  private capped = false;
  private capError: ExecutionError | undefined;
  private lastReturn: OrenValue = null;

  constructor(options: RunOptions) {
    this.mode = options.mode;
    this.limits = { ...SAFETY_LIMITS, ...options.limits };
    this.trace = options.mode === 'trace' ? [] : null;
    this.rootScope = new Scope('global');
    this.rootArray = [...options.array];
    this.rootScope.vars.set('A', this.rootArray);
    this.rootScope.vars.set('n', this.rootArray.length);
    if (options.target !== undefined) {
      this.rootScope.vars.set('target', options.target);
    }
  }

  run(program: Program): { readonly returnValue: OrenValue; readonly error?: ExecutionError } {
    this.hoistFunctions(program);
    const signal = this.execBlock(program.body, this.rootScope);
    if (signal.type === 'return') {
      this.lastReturn = signal.value;
    } else if (signal.type !== 'cap' && this.trace !== null) {
      const lastLine = program.body[program.body.length - 1]?.line ?? 1;
      this.recordStep('done', lastLine, [], this.rootScope, 'Done');
    }
    return this.capError !== undefined
      ? { returnValue: this.lastReturn, error: this.capError }
      : { returnValue: this.lastReturn };
  }

  getResult(durationMs: number, error?: ExecutionError): RunResult {
    const base: RunResult = {
      array: [...this.rootArray],
      returnValue: this.lastReturn,
      prints: [...this.prints],
      ops: { ...this.ops },
      durationMs,
      capped: this.capped,
    };
    const withSteps = this.trace !== null ? { ...base, steps: this.trace } : base;
    const finalError = error ?? this.capError;
    return finalError !== undefined ? { ...withSteps, error: finalError } : withSteps;
  }

  private hoistFunctions(program: Program): void {
    for (const stmt of program.body) {
      if (stmt.kind !== 'FuncDecl') continue;
      if (BUILT_IN_NAMES.has(stmt.name)) {
        throw new OrenRuntimeError(`Cannot redefine built-in function '${stmt.name}'`, stmt.line);
      }
      if (this.functions.has(stmt.name)) {
        throw new OrenRuntimeError(`Duplicate function declaration '${stmt.name}'`, stmt.line);
      }
      this.functions.set(stmt.name, stmt);
    }
  }

  private bumpOp(kind?: 'comparisons' | 'swaps' | 'arrayWrites' | 'arrayReads', line = 1): boolean {
    if (kind !== undefined) this.ops[kind] += 1;
    this.ops.totalOps += 1;
    if (this.mode === 'benchmark' && this.ops.totalOps > this.limits.maxBenchmarkOps) {
      this.capped = true;
      return false;
    }
    void line;
    return true;
  }

  private recordStep(
    kind: TraceStepKind,
    line: number,
    indices: readonly number[],
    scope: Scope,
    message: string,
  ): boolean {
    if (this.trace === null) return true;
    if (this.trace.length >= this.limits.maxTraceSteps) {
      this.capped = true;
      this.capError = {
        message: `Trace step limit (${this.limits.maxTraceSteps}) exceeded`,
        line,
        code: 'step-limit',
      };
      return false;
    }
    this.trace.push({
      kind,
      line,
      array: [...this.rootArray],
      indices,
      variables: scope.snapshot(this.rootScope),
      callStack: [...this.callStack],
      message,
    });
    return true;
  }

  private execBlock(stmts: readonly Stmt[], scope: Scope): ExecSignal {
    for (const stmt of stmts) {
      if (stmt.kind === 'FuncDecl') continue;
      const signal = this.execStmt(stmt, scope);
      if (signal.type !== 'normal') return signal;
    }
    return NORMAL_SIGNAL;
  }

  private execStmt(stmt: Stmt, scope: Scope): ExecSignal {
    switch (stmt.kind) {
      case 'FuncDecl':
        return NORMAL_SIGNAL;
      case 'AssignStmt':
        return this.execAssign(stmt, scope);
      case 'SwapStmt':
        return this.execSwap(stmt, scope);
      case 'IfStmt':
        return this.execIf(stmt, scope);
      case 'ForStmt':
        return this.execFor(stmt, scope);
      case 'WhileStmt':
        return this.execWhile(stmt, scope);
      case 'ReturnStmt':
        return this.execReturn(stmt, scope);
      case 'BreakStmt':
        if (!this.recordStep('line', stmt.line, [], scope, 'break')) return CAP_SIGNAL;
        return BREAK_SIGNAL;
      case 'ContinueStmt':
        if (!this.recordStep('line', stmt.line, [], scope, 'continue')) return CAP_SIGNAL;
        return CONTINUE_SIGNAL;
      case 'PrintStmt':
        return this.execPrint(stmt, scope);
      case 'ExprStmt': {
        const res = this.evalExpr(stmt.expression, scope);
        return res.capped ? CAP_SIGNAL : NORMAL_SIGNAL;
      }
    }
  }

  private execAssign(stmt: Extract<Stmt, { readonly kind: 'AssignStmt' }>, scope: Scope): ExecSignal {
    const targetRes = this.resolveTarget(stmt.target, scope);
    if (targetRes.capped) return CAP_SIGNAL;
    const valRes = this.evalExpr(stmt.value, scope);
    if (valRes.capped) return CAP_SIGNAL;

    const target = targetRes.target;
    if (target.kind === 'var') {
      if (!this.bumpOp(undefined, stmt.line)) return CAP_SIGNAL;
      target.scope.write(target.name, valRes.value);
      const msg = `${target.name} = ${formatValue(valRes.value)}`;
      return this.recordStep('var-change', stmt.line, [], scope, msg) ? NORMAL_SIGNAL : CAP_SIGNAL;
    }

    if (!this.bumpOp('arrayWrites', stmt.line)) return CAP_SIGNAL;
    writeArrayElement(target.arr, target.index, valRes.value, stmt.line);
    const indices = target.isRootArray ? [target.index] : [];
    const msg = `${target.name}[${target.index}] = ${formatValue(valRes.value)}`;
    return this.recordStep('write', stmt.line, indices, scope, msg) ? NORMAL_SIGNAL : CAP_SIGNAL;
  }

  private execSwap(stmt: Extract<Stmt, { readonly kind: 'SwapStmt' }>, scope: Scope): ExecSignal {
    const leftRes = this.resolveTarget(stmt.left, scope);
    if (leftRes.capped) return CAP_SIGNAL;
    const rightRes = this.resolveTarget(stmt.right, scope);
    if (rightRes.capped) return CAP_SIGNAL;

    const leftVal = this.readResolvedTarget(leftRes.target, stmt.line);
    const rightVal = this.readResolvedTarget(rightRes.target, stmt.line);
    this.writeResolvedTarget(leftRes.target, rightVal);
    this.writeResolvedTarget(rightRes.target, leftVal);

    if (!this.bumpOp('swaps', stmt.line)) return CAP_SIGNAL;
    const indices: number[] = [];
    if (leftRes.target.kind === 'index' && leftRes.target.isRootArray) indices.push(leftRes.target.index);
    if (rightRes.target.kind === 'index' && rightRes.target.isRootArray) indices.push(rightRes.target.index);

    const leftLabel = this.targetLabel(leftRes.target);
    const rightLabel = this.targetLabel(rightRes.target);
    const msg = `swap(${leftLabel}, ${rightLabel})`;
    return this.recordStep('swap', stmt.line, indices, scope, msg) ? NORMAL_SIGNAL : CAP_SIGNAL;
  }

  private execIf(stmt: Extract<Stmt, { readonly kind: 'IfStmt' }>, scope: Scope): ExecSignal {
    for (const branch of stmt.branches) {
      if (!this.recordStep('line', branch.line, [], scope, 'Check condition')) return CAP_SIGNAL;
      const cond = this.evalExpr(branch.condition, scope);
      if (cond.capped) return CAP_SIGNAL;
      if (assertBoolean(cond.value, 'if condition', branch.line)) {
        return this.execBlock(branch.body, scope);
      }
    }
    if (stmt.elseBody !== null) {
      return this.execBlock(stmt.elseBody, scope);
    }
    return NORMAL_SIGNAL;
  }

  private execFor(stmt: Extract<Stmt, { readonly kind: 'ForStmt' }>, scope: Scope): ExecSignal {
    const startRes = this.evalExpr(stmt.start, scope);
    if (startRes.capped) return CAP_SIGNAL;
    const endRes = this.evalExpr(stmt.end, scope);
    if (endRes.capped) return CAP_SIGNAL;
    const stepRes = stmt.step !== null ? this.evalExpr(stmt.step, scope) : { capped: false as const, value: 1 as OrenValue };
    if (stepRes.capped) return CAP_SIGNAL;

    let current = assertNumber(startRes.value, 'for loop start', stmt.line);
    const finish = assertNumber(endRes.value, 'for loop end', stmt.line);
    const step = assertNumber(stepRes.value, 'for loop step', stmt.line);
    if (step <= 0) {
      throw new OrenRuntimeError('for loop step must be greater than 0', stmt.line);
    }

    const delta = stmt.direction === 'to' ? step : -step;
    while (stmt.direction === 'to' ? current <= finish : current >= finish) {
      if (!this.bumpOp(undefined, stmt.line)) return CAP_SIGNAL;
      scope.write(stmt.variable, current);
      if (!this.recordStep('line', stmt.line, [], scope, `${stmt.variable} = ${formatValue(current)}`)) {
        return CAP_SIGNAL;
      }
      const sig = this.execBlock(stmt.body, scope);
      if (sig.type === 'break') break;
      if (sig.type === 'return' || sig.type === 'cap') return sig;
      current += delta;
    }
    return NORMAL_SIGNAL;
  }

  private execWhile(stmt: Extract<Stmt, { readonly kind: 'WhileStmt' }>, scope: Scope): ExecSignal {
    while (true) {
      if (!this.recordStep('line', stmt.line, [], scope, 'Check while condition')) return CAP_SIGNAL;
      const cond = this.evalExpr(stmt.condition, scope);
      if (cond.capped) return CAP_SIGNAL;
      if (!assertBoolean(cond.value, 'while condition', stmt.line)) break;
      const sig = this.execBlock(stmt.body, scope);
      if (sig.type === 'break') break;
      if (sig.type === 'return' || sig.type === 'cap') return sig;
    }
    return NORMAL_SIGNAL;
  }

  private execReturn(stmt: Extract<Stmt, { readonly kind: 'ReturnStmt' }>, scope: Scope): ExecSignal {
    let value: OrenValue = null;
    if (stmt.value !== null) {
      const res = this.evalExpr(stmt.value, scope);
      if (res.capped) return CAP_SIGNAL;
      value = res.value;
    }
    const msg = stmt.value !== null ? `return ${formatValue(value)}` : 'return';
    if (!this.recordStep('return', stmt.line, [], scope, msg)) return CAP_SIGNAL;
    return { type: 'return', value };
  }

  private execPrint(stmt: Extract<Stmt, { readonly kind: 'PrintStmt' }>, scope: Scope): ExecSignal {
    const parts: string[] = [];
    for (const arg of stmt.args) {
      const res = this.evalExpr(arg, scope);
      if (res.capped) return CAP_SIGNAL;
      parts.push(formatValue(res.value));
    }
    const line = parts.join(' ');
    this.prints.push(line);
    return this.recordStep('print', stmt.line, [], scope, `print(${line})`) ? NORMAL_SIGNAL : CAP_SIGNAL;
  }

  private resolveTarget(
    target: LValue,
    scope: Scope,
  ): { readonly capped: true } | { readonly capped: false; readonly target: ResolvedTarget } {
    if (target.kind === 'VarLValue') {
      return { capped: false, target: { kind: 'var', scope, name: target.name } };
    }
    const arr = assertArray(scope.read(target.name, target.line), target.name, target.line);
    const idxRes = this.evalExpr(target.index, scope);
    if (idxRes.capped) return { capped: true };
    const index = assertValidIndex(arr, idxRes.value, target.line);
    return {
      capped: false,
      target: {
        kind: 'index',
        name: target.name,
        arr,
        index,
        isRootArray: arr === this.rootArray,
      },
    };
  }

  private readResolvedTarget(target: ResolvedTarget, line: number): OrenValue {
    if (target.kind === 'var') return target.scope.read(target.name, line);
    return target.arr[target.index - 1] ?? null;
  }

  private writeResolvedTarget(target: ResolvedTarget, value: OrenValue): void {
    if (target.kind === 'var') {
      target.scope.write(target.name, value);
    } else {
      target.arr[target.index - 1] = value;
    }
  }

  private targetLabel(target: ResolvedTarget): string {
    return target.kind === 'var' ? target.name : `${target.name}[${target.index}]`;
  }

  private evalExpr(
    expr: Expr,
    scope: Scope,
  ): { readonly capped: true } | { readonly capped: false; readonly value: OrenValue } {
    switch (expr.kind) {
      case 'NumberLiteral':
      case 'BoolLiteral':
        return { capped: false, value: expr.value };
      case 'IdentifierExpr':
        return { capped: false, value: scope.read(expr.name, expr.line) };
      case 'ArrayLiteral': {
        const values: OrenValue[] = [];
        for (const el of expr.elements) {
          const res = this.evalExpr(el, scope);
          if (res.capped) return { capped: true };
          values.push(res.value);
        }
        return { capped: false, value: values };
      }
      case 'IndexExpr': {
        const arr = assertArray(scope.read(expr.name, expr.line), expr.name, expr.line);
        const idxRes = this.evalExpr(expr.index, scope);
        if (idxRes.capped) return { capped: true };
        if (!this.bumpOp('arrayReads', expr.line)) return { capped: true };
        const { index, value } = readArrayElement(arr, idxRes.value, expr.line);
        const top = this.compareIndexStack[this.compareIndexStack.length - 1];
        if (top !== undefined && arr === this.rootArray) {
          top.push(index);
        }
        return { capped: false, value };
      }
      case 'UnaryExpr':
        return this.evalUnary(expr, scope);
      case 'BinaryExpr':
        return this.evalBinary(expr, scope);
      case 'CallExpr':
        return this.evalCall(expr, scope);
    }
  }

  private evalUnary(
    expr: Extract<Expr, { readonly kind: 'UnaryExpr' }>,
    scope: Scope,
  ): { readonly capped: true } | { readonly capped: false; readonly value: OrenValue } {
    const operand = this.evalExpr(expr.operand, scope);
    if (operand.capped) return { capped: true };
    if (!this.bumpOp(undefined, expr.line)) return { capped: true };
    if (expr.op === 'not') {
      return { capped: false, value: !assertBoolean(operand.value, "'not'", expr.line) };
    }
    const num = assertNumber(operand.value, `unary '${expr.op}'`, expr.line);
    return { capped: false, value: expr.op === '-' ? -num : num };
  }

  private evalBinary(
    expr: Extract<Expr, { readonly kind: 'BinaryExpr' }>,
    scope: Scope,
  ): { readonly capped: true } | { readonly capped: false; readonly value: OrenValue } {
    if (expr.op === 'and' || expr.op === 'or') {
      const left = this.evalExpr(expr.left, scope);
      if (left.capped) return { capped: true };
      const leftBool = assertBoolean(left.value, `'${expr.op}'`, expr.line);
      if (!this.bumpOp(undefined, expr.line)) return { capped: true };
      if (expr.op === 'and' && !leftBool) return { capped: false, value: false };
      if (expr.op === 'or' && leftBool) return { capped: false, value: true };
      const right = this.evalExpr(expr.right, scope);
      if (right.capped) return { capped: true };
      return { capped: false, value: assertBoolean(right.value, `'${expr.op}'`, expr.line) };
    }

    if (COMPARE_OPS.has(expr.op)) {
      this.compareIndexStack.push([]);
      let indices: number[];
      let left: { readonly capped: true } | { readonly capped: false; readonly value: OrenValue };
      let right: { readonly capped: true } | { readonly capped: false; readonly value: OrenValue };
      try {
        left = this.evalExpr(expr.left, scope);
        if (left.capped) return { capped: true };
        right = this.evalExpr(expr.right, scope);
        if (right.capped) return { capped: true };
      } finally {
        indices = this.compareIndexStack.pop() ?? [];
      }
      if (!this.bumpOp('comparisons', expr.line)) return { capped: true };
      const result = this.computeComparison(expr.op, left.value, right.value, expr.line);
      const uniqueIndices = indices.length > 2 ? indices.slice(0, 2) : indices;
      const msg = `Compare ${formatValue(left.value)} ${expr.op} ${formatValue(right.value)} -> ${result}`;
      if (!this.recordStep('compare', expr.line, uniqueIndices, scope, msg)) return { capped: true };
      return { capped: false, value: result };
    }

    const left = this.evalExpr(expr.left, scope);
    if (left.capped) return { capped: true };
    const right = this.evalExpr(expr.right, scope);
    if (right.capped) return { capped: true };
    if (!this.bumpOp(undefined, expr.line)) return { capped: true };

    const a = assertNumber(left.value, `'${expr.op}'`, expr.line);
    const b = assertNumber(right.value, `'${expr.op}'`, expr.line);
    switch (expr.op) {
      case '+':
        return { capped: false, value: a + b };
      case '-':
        return { capped: false, value: a - b };
      case '*':
        return { capped: false, value: a * b };
      case '/':
        if (b === 0) throw new OrenRuntimeError('Division by zero', expr.line);
        return { capped: false, value: a / b };
      case 'div':
        if (b === 0) throw new OrenRuntimeError('Division by zero', expr.line);
        return { capped: false, value: Math.floor(a / b) };
      case 'mod':
        if (b === 0) throw new OrenRuntimeError('Modulo by zero', expr.line);
        return { capped: false, value: a % b };
      default:
        throw new OrenRuntimeError(`Unsupported operator '${expr.op}'`, expr.line);
    }
  }

  private computeComparison(op: BinaryOp, left: OrenValue, right: OrenValue, line: number): boolean {
    if (op === '==') return left === right;
    if (op === '!=') return left !== right;
    const a = assertNumber(left, `'${op}'`, line);
    const b = assertNumber(right, `'${op}'`, line);
    switch (op) {
      case '<':
        return a < b;
      case '<=':
        return a <= b;
      case '>':
        return a > b;
      case '>=':
        return a >= b;
      default:
        throw new OrenRuntimeError(`Unsupported comparison '${op}'`, line);
    }
  }

  private evalCall(
    expr: Extract<Expr, { readonly kind: 'CallExpr' }>,
    scope: Scope,
  ): { readonly capped: true } | { readonly capped: false; readonly value: OrenValue } {
    const args: OrenValue[] = [];
    for (const arg of expr.args) {
      const res = this.evalExpr(arg, scope);
      if (res.capped) return { capped: true };
      args.push(res.value);
    }

    const builtIn = callBuiltIn(expr.name, args, this.limits, expr.line);
    if (builtIn.handled) {
      return { capped: false, value: builtIn.value };
    }

    const fn = this.functions.get(expr.name);
    if (fn === undefined) {
      throw new OrenRuntimeError(`Undefined function '${expr.name}'`, expr.line);
    }
    if (args.length !== fn.params.length) {
      throw new OrenRuntimeError(
        `Function '${fn.name}' expects ${fn.params.length} argument(s), got ${args.length}`,
        expr.line,
      );
    }
    if (this.callStack.length >= this.limits.maxRecursionDepth) {
      throw new OrenRuntimeError(
        `Recursion depth limit (${this.limits.maxRecursionDepth}) exceeded`,
        expr.line,
        'recursion-limit',
      );
    }

    const localScope = new Scope('local', this.rootScope);
    for (let i = 0; i < fn.params.length; i += 1) {
      localScope.vars.set(fn.params[i], args[i] ?? null);
    }

    const label = `${fn.name}(${args.map(formatValue).join(', ')})`;
    this.callStack.push(label);
    // Barrier prevents array reads inside the callee from leaking into an outer comparison's indices.
    this.compareIndexStack.push([]);
    try {
      if (!this.recordStep('call', expr.line, [], localScope, `call ${label}`)) {
        return { capped: true };
      }
      const sig = this.execBlock(fn.body, localScope);
      if (sig.type === 'cap') return { capped: true };
      return { capped: false, value: sig.type === 'return' ? sig.value : null };
    } finally {
      this.compareIndexStack.pop();
      this.callStack.pop();
    }
  }
}

export function runProgram(program: Program, options: RunOptions): RunResult {
  const start = nowMs();
  const evaluator = new Evaluator(options);
  try {
    const outcome = evaluator.run(program);
    return evaluator.getResult(nowMs() - start, outcome.error);
  } catch (err) {
    if (err instanceof OrenRuntimeError) {
      return evaluator.getResult(nowMs() - start, { message: err.message, line: err.line, code: err.code });
    }
    throw err;
  }
}

export function executeSource(source: string, options: RunOptions): RunResult {
  const start = nowMs();
  try {
    const program = parse(source);
    return runProgram(program, options);
  } catch (err) {
    if (err instanceof OrenSyntaxError) {
      return {
        array: [...options.array],
        returnValue: null,
        prints: [],
        ops: { comparisons: 0, swaps: 0, arrayWrites: 0, arrayReads: 0, totalOps: 0 },
        durationMs: nowMs() - start,
        steps: options.mode === 'trace' ? [] : undefined,
        capped: false,
        error: { message: err.message, line: err.line, column: err.column, code: 'syntax' },
      };
    }
    throw err;
  }
}
