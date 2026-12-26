export interface SourcePos {
  readonly line: number;
  readonly column: number;
}

export type BinaryOp =
  | 'or'
  | 'and'
  | '=='
  | '!='
  | '<'
  | '<='
  | '>'
  | '>='
  | '+'
  | '-'
  | '*'
  | '/'
  | 'div'
  | 'mod';

export type UnaryOp = '-' | '+' | 'not';

export type LValue =
  | ({ readonly kind: 'VarLValue'; readonly name: string } & SourcePos)
  | ({ readonly kind: 'IndexLValue'; readonly name: string; readonly index: Expr } & SourcePos);

export type Expr =
  | ({ readonly kind: 'NumberLiteral'; readonly value: number } & SourcePos)
  | ({ readonly kind: 'BoolLiteral'; readonly value: boolean } & SourcePos)
  | ({ readonly kind: 'ArrayLiteral'; readonly elements: readonly Expr[] } & SourcePos)
  | ({ readonly kind: 'IdentifierExpr'; readonly name: string } & SourcePos)
  | ({ readonly kind: 'IndexExpr'; readonly name: string; readonly index: Expr } & SourcePos)
  | ({ readonly kind: 'CallExpr'; readonly name: string; readonly args: readonly Expr[] } & SourcePos)
  | ({ readonly kind: 'UnaryExpr'; readonly op: UnaryOp; readonly operand: Expr } & SourcePos)
  | ({ readonly kind: 'BinaryExpr'; readonly op: BinaryOp; readonly left: Expr; readonly right: Expr } & SourcePos);

export interface IfBranch extends SourcePos {
  readonly condition: Expr;
  readonly body: readonly Stmt[];
}

export type Stmt =
  | ({ readonly kind: 'FuncDecl'; readonly name: string; readonly params: readonly string[]; readonly body: readonly Stmt[] } & SourcePos)
  | ({ readonly kind: 'IfStmt'; readonly branches: readonly IfBranch[]; readonly elseBody: readonly Stmt[] | null } & SourcePos)
  | ({
      readonly kind: 'ForStmt';
      readonly variable: string;
      readonly start: Expr;
      readonly direction: 'to' | 'downto';
      readonly end: Expr;
      readonly step: Expr | null;
      readonly body: readonly Stmt[];
    } & SourcePos)
  | ({ readonly kind: 'WhileStmt'; readonly condition: Expr; readonly body: readonly Stmt[] } & SourcePos)
  | ({ readonly kind: 'ReturnStmt'; readonly value: Expr | null } & SourcePos)
  | ({ readonly kind: 'BreakStmt' } & SourcePos)
  | ({ readonly kind: 'ContinueStmt' } & SourcePos)
  | ({ readonly kind: 'SwapStmt'; readonly left: LValue; readonly right: LValue } & SourcePos)
  | ({ readonly kind: 'PrintStmt'; readonly args: readonly Expr[] } & SourcePos)
  | ({ readonly kind: 'AssignStmt'; readonly target: LValue; readonly value: Expr } & SourcePos)
  | ({ readonly kind: 'ExprStmt'; readonly expression: Expr } & SourcePos);

export interface Program {
  readonly body: readonly Stmt[];
}

function exprReferencesTarget(expr: Expr): boolean {
  switch (expr.kind) {
    case 'IdentifierExpr':
      return expr.name === 'target';
    case 'IndexExpr':
      return expr.name === 'target' || exprReferencesTarget(expr.index);
    case 'ArrayLiteral':
      return expr.elements.some(exprReferencesTarget);
    case 'CallExpr':
      return expr.args.some(exprReferencesTarget);
    case 'UnaryExpr':
      return exprReferencesTarget(expr.operand);
    case 'BinaryExpr':
      return exprReferencesTarget(expr.left) || exprReferencesTarget(expr.right);
    case 'NumberLiteral':
    case 'BoolLiteral':
      return false;
  }
}

function lValueReferencesTarget(lValue: LValue): boolean {
  if (lValue.kind === 'VarLValue') return lValue.name === 'target';
  return lValue.name === 'target' || exprReferencesTarget(lValue.index);
}

function stmtsReferenceTarget(stmts: readonly Stmt[], shadowed: boolean): boolean {
  if (shadowed) return false;
  for (const stmt of stmts) {
    switch (stmt.kind) {
      case 'FuncDecl':
        if (!stmt.params.includes('target') && stmtsReferenceTarget(stmt.body, false)) return true;
        break;
      case 'IfStmt':
        if (stmt.branches.some((b) => exprReferencesTarget(b.condition) || stmtsReferenceTarget(b.body, false))) return true;
        if (stmt.elseBody !== null && stmtsReferenceTarget(stmt.elseBody, false)) return true;
        break;
      case 'ForStmt':
        if (exprReferencesTarget(stmt.start) || exprReferencesTarget(stmt.end)) return true;
        if (stmt.step !== null && exprReferencesTarget(stmt.step)) return true;
        if (stmt.variable !== 'target' && stmtsReferenceTarget(stmt.body, false)) return true;
        break;
      case 'WhileStmt':
        if (exprReferencesTarget(stmt.condition) || stmtsReferenceTarget(stmt.body, false)) return true;
        break;
      case 'ReturnStmt':
        if (stmt.value !== null && exprReferencesTarget(stmt.value)) return true;
        break;
      case 'SwapStmt':
        if (lValueReferencesTarget(stmt.left) || lValueReferencesTarget(stmt.right)) return true;
        break;
      case 'PrintStmt':
        if (stmt.args.some(exprReferencesTarget)) return true;
        break;
      case 'AssignStmt':
        if (lValueReferencesTarget(stmt.target) || exprReferencesTarget(stmt.value)) return true;
        break;
      case 'ExprStmt':
        if (exprReferencesTarget(stmt.expression)) return true;
        break;
      case 'BreakStmt':
      case 'ContinueStmt':
        break;
    }
  }
  return false;
}

/**
 * Walks the parsed AST (ignoring comments) to check whether the program
 * references the pre-injected `target` global.
 */
export function findTargetReference(program: Program): boolean {
  return stmtsReferenceTarget(program.body, false);
}
