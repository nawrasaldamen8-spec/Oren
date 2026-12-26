import {
  type BinaryOp,
  type Expr,
  type IfBranch,
  type LValue,
  type Program,
  type Stmt,
} from './ast';
import { OrenSyntaxError, tokenize } from './lexer';
import { type Token, type TokenType } from './tokens';

const COMPARE_OPS: Readonly<Partial<Record<TokenType, BinaryOp>>> = {
  EQ: '==',
  NEQ: '!=',
  LT: '<',
  LTE: '<=',
  GT: '>',
  GTE: '>=',
};

const MUL_OPS: Readonly<Partial<Record<TokenType, BinaryOp>>> = {
  STAR: '*',
  SLASH: '/',
  DIV: 'div',
  MOD: 'mod',
  PERCENT: 'mod',
};

class Parser {
  private readonly tokens: readonly Token[];
  private pos = 0;
  private loopDepth = 0;
  private functionDepth = 0;
  private blockDepth = 0;

  constructor(tokens: readonly Token[]) {
    this.tokens = tokens;
  }

  parseProgram(): Program {
    const body: Stmt[] = [];
    this.skipSeparators();
    while (!this.check('EOF')) {
      body.push(this.parseStatement());
      this.consumeStatementEnd();
    }
    return { body };
  }

  private parseBlock(stopOnElse: boolean): Stmt[] {
    const body: Stmt[] = [];
    this.blockDepth += 1;
    this.skipSeparators();
    while (!this.check('END') && !this.check('EOF') && !(stopOnElse && this.check('ELSE'))) {
      body.push(this.parseStatement());
      this.consumeStatementEnd();
    }
    this.blockDepth -= 1;
    return body;
  }

  private parseStatement(): Stmt {
    const token = this.peek();
    switch (token.type) {
      case 'FUNCTION':
        return this.parseFuncDecl();
      case 'IF':
        return this.parseIfStmt();
      case 'FOR':
        return this.parseForStmt();
      case 'WHILE':
        return this.parseWhileStmt();
      case 'RETURN':
        return this.parseReturnStmt();
      case 'BREAK':
        return this.parseLoopJump('BreakStmt');
      case 'CONTINUE':
        return this.parseLoopJump('ContinueStmt');
      case 'SWAP':
        return this.parseSwapStmt();
      case 'PRINT':
        return this.parsePrintStmt();
      default:
        return this.parseAssignOrExprStmt();
    }
  }

  private parseFuncDecl(): Stmt {
    const start = this.expect('FUNCTION', "Expected 'function'");
    if (this.blockDepth > 0 || this.functionDepth > 0) {
      throw new OrenSyntaxError('Functions can only be declared at top level', start.line, start.column);
    }
    const nameTok = this.expect('IDENT', 'Expected function name');
    this.expect('LPAREN', "Expected '(' after function name");
    const params: string[] = [];
    if (!this.check('RPAREN')) {
      params.push(this.expect('IDENT', 'Expected parameter name').lexeme);
      while (this.match('COMMA')) {
        params.push(this.expect('IDENT', 'Expected parameter name').lexeme);
      }
    }
    this.expect('RPAREN', "Expected ')' after parameters");

    const savedLoopDepth = this.loopDepth;
    this.loopDepth = 0;
    this.functionDepth += 1;
    const body = this.parseBlock(false);
    this.functionDepth -= 1;
    this.loopDepth = savedLoopDepth;

    this.expect('END', "Expected 'end' to close function");
    return { kind: 'FuncDecl', name: nameTok.lexeme, params, body, line: start.line, column: start.column };
  }

  private parseIfStmt(): Stmt {
    const start = this.expect('IF', "Expected 'if'");
    const branches: IfBranch[] = [];
    const firstCondition = this.parseExpr();
    this.expect('THEN', "Expected 'then' after if condition");
    branches.push({ condition: firstCondition, body: this.parseBlock(true), line: start.line, column: start.column });

    let elseBody: Stmt[] | null = null;
    while (this.match('ELSE')) {
      if (this.check('IF')) {
        const branchStart = this.advance();
        const condition = this.parseExpr();
        this.expect('THEN', "Expected 'then' after else if condition");
        branches.push({
          condition,
          body: this.parseBlock(true),
          line: branchStart.line,
          column: branchStart.column,
        });
      } else {
        elseBody = this.parseBlock(false);
        break;
      }
    }

    this.expect('END', "Expected 'end' to close if statement");
    return { kind: 'IfStmt', branches, elseBody, line: start.line, column: start.column };
  }

  private parseForStmt(): Stmt {
    const start = this.expect('FOR', "Expected 'for'");
    const varTok = this.expect('IDENT', 'Expected loop variable name');
    this.expect('ASSIGN', "Expected '=' in for loop");
    const startExpr = this.parseExpr();

    let direction: 'to' | 'downto';
    if (this.match('TO')) {
      direction = 'to';
    } else if (this.match('DOWNTO')) {
      direction = 'downto';
    } else {
      const tok = this.peek();
      throw new OrenSyntaxError("Expected 'to' or 'downto' in for loop", tok.line, tok.column);
    }

    const endExpr = this.parseExpr();
    const stepExpr = this.match('STEP') ? this.parseExpr() : null;
    this.expect('DO', "Expected 'do' in for loop");

    this.loopDepth += 1;
    const body = this.parseBlock(false);
    this.loopDepth -= 1;

    this.expect('END', "Expected 'end' to close for loop");
    return {
      kind: 'ForStmt',
      variable: varTok.lexeme,
      start: startExpr,
      direction,
      end: endExpr,
      step: stepExpr,
      body,
      line: start.line,
      column: start.column,
    };
  }

  private parseWhileStmt(): Stmt {
    const start = this.expect('WHILE', "Expected 'while'");
    const condition = this.parseExpr();
    this.expect('DO', "Expected 'do' after while condition");

    this.loopDepth += 1;
    const body = this.parseBlock(false);
    this.loopDepth -= 1;

    this.expect('END', "Expected 'end' to close while loop");
    return { kind: 'WhileStmt', condition, body, line: start.line, column: start.column };
  }

  private parseReturnStmt(): Stmt {
    const start = this.expect('RETURN', "Expected 'return'");
    const hasValue = !this.checkAny('NEWLINE', 'SEMICOLON', 'END', 'ELSE', 'EOF');
    const value = hasValue ? this.parseExpr() : null;
    return { kind: 'ReturnStmt', value, line: start.line, column: start.column };
  }

  private parseLoopJump(kind: 'BreakStmt' | 'ContinueStmt'): Stmt {
    const tok = this.advance();
    const label = kind === 'BreakStmt' ? 'break' : 'continue';
    if (this.loopDepth === 0) {
      throw new OrenSyntaxError(`'${label}' can only be used inside a loop`, tok.line, tok.column);
    }
    return { kind, line: tok.line, column: tok.column };
  }

  private parseSwapStmt(): Stmt {
    const start = this.expect('SWAP', "Expected 'swap'");
    this.expect('LPAREN', "Expected '(' after swap");
    const left = this.parseLValue('swap');
    this.expect('COMMA', "Expected ',' between swap arguments");
    const right = this.parseLValue('swap');
    this.expect('RPAREN', "Expected ')' after swap arguments");
    return { kind: 'SwapStmt', left, right, line: start.line, column: start.column };
  }

  private parseLValue(context: string): LValue {
    const nameTok = this.expect('IDENT', `Expected assignable variable or array element in ${context}`);
    if (this.match('LBRACKET')) {
      const index = this.parseExpr();
      this.expect('RBRACKET', "Expected ']' after array index");
      return { kind: 'IndexLValue', name: nameTok.lexeme, index, line: nameTok.line, column: nameTok.column };
    }
    return { kind: 'VarLValue', name: nameTok.lexeme, line: nameTok.line, column: nameTok.column };
  }

  private parsePrintStmt(): Stmt {
    const start = this.expect('PRINT', "Expected 'print'");
    this.expect('LPAREN', "Expected '(' after print");
    const args = this.parseArgList();
    this.expect('RPAREN', "Expected ')' after print arguments");
    return { kind: 'PrintStmt', args, line: start.line, column: start.column };
  }

  private parseAssignOrExprStmt(): Stmt {
    const start = this.peek();
    const savedPos = this.pos;

    if (start.type === 'IDENT') {
      const candidate = this.tryParseAssignTarget();
      if (candidate !== null && this.match('ASSIGN')) {
        const value = this.parseExpr();
        return { kind: 'AssignStmt', target: candidate, value, line: start.line, column: start.column };
      }
      this.pos = savedPos;
    }

    const expression = this.parseExpr();
    return { kind: 'ExprStmt', expression, line: start.line, column: start.column };
  }

  private tryParseAssignTarget(): LValue | null {
    const nameTok = this.advance();
    if (!this.match('LBRACKET')) {
      return this.check('ASSIGN')
        ? { kind: 'VarLValue', name: nameTok.lexeme, line: nameTok.line, column: nameTok.column }
        : null;
    }
    const index = this.parseExpr();
    if (!this.match('RBRACKET')) return null;
    if (!this.check('ASSIGN')) return null;
    return { kind: 'IndexLValue', name: nameTok.lexeme, index, line: nameTok.line, column: nameTok.column };
  }

  private parseArgList(): Expr[] {
    const args: Expr[] = [];
    if (this.check('RPAREN')) return args;
    args.push(this.parseExpr());
    while (this.match('COMMA')) {
      args.push(this.parseExpr());
    }
    return args;
  }

  private parseExpr(): Expr {
    return this.parseOr();
  }

  private parseOr(): Expr {
    let expr = this.parseAnd();
    while (this.match('OR')) {
      const right = this.parseAnd();
      expr = { kind: 'BinaryExpr', op: 'or', left: expr, right, line: expr.line, column: expr.column };
    }
    return expr;
  }

  private parseAnd(): Expr {
    let expr = this.parseNot();
    while (this.match('AND')) {
      const right = this.parseNot();
      expr = { kind: 'BinaryExpr', op: 'and', left: expr, right, line: expr.line, column: expr.column };
    }
    return expr;
  }

  private parseNot(): Expr {
    if (this.check('NOT')) {
      const opTok = this.advance();
      const operand = this.parseNot();
      return { kind: 'UnaryExpr', op: 'not', operand, line: opTok.line, column: opTok.column };
    }
    return this.parseCompare();
  }

  private parseCompare(): Expr {
    const left = this.parseAdd();
    const op = COMPARE_OPS[this.peek().type];
    if (op === undefined) return left;

    this.advance();
    const right = this.parseAdd();
    if (COMPARE_OPS[this.peek().type] !== undefined) {
      const extra = this.peek();
      throw new OrenSyntaxError('Chained comparisons are not allowed', extra.line, extra.column);
    }
    return { kind: 'BinaryExpr', op, left, right, line: left.line, column: left.column };
  }

  private parseAdd(): Expr {
    let expr = this.parseMul();
    while (this.check('PLUS') || this.check('MINUS')) {
      const op = this.advance().type === 'PLUS' ? '+' : '-';
      const right = this.parseMul();
      expr = { kind: 'BinaryExpr', op, left: expr, right, line: expr.line, column: expr.column };
    }
    return expr;
  }

  private parseMul(): Expr {
    let expr = this.parseUnary();
    while (true) {
      const op = MUL_OPS[this.peek().type];
      if (op === undefined) break;
      this.advance();
      const right = this.parseUnary();
      expr = { kind: 'BinaryExpr', op, left: expr, right, line: expr.line, column: expr.column };
    }
    return expr;
  }

  private parseUnary(): Expr {
    if (this.check('MINUS') || this.check('PLUS')) {
      const opTok = this.advance();
      const op = opTok.type === 'MINUS' ? '-' : '+';
      const operand = this.parseUnary();
      return { kind: 'UnaryExpr', op, operand, line: opTok.line, column: opTok.column };
    }
    return this.parsePrimary();
  }

  private parsePrimary(): Expr {
    const tok = this.peek();
    switch (tok.type) {
      case 'NUMBER':
        this.advance();
        return { kind: 'NumberLiteral', value: tok.numericValue ?? 0, line: tok.line, column: tok.column };
      case 'TRUE':
        this.advance();
        return { kind: 'BoolLiteral', value: true, line: tok.line, column: tok.column };
      case 'FALSE':
        this.advance();
        return { kind: 'BoolLiteral', value: false, line: tok.line, column: tok.column };
      case 'IDENT':
        return this.parseIdentPrimary();
      case 'LBRACKET':
        return this.parseArrayLiteral();
      case 'LPAREN': {
        this.advance();
        const inner = this.parseExpr();
        this.expect('RPAREN', "Expected ')' after expression");
        return inner;
      }
      default:
        throw new OrenSyntaxError(`Unexpected token '${tok.lexeme || tok.type}'`, tok.line, tok.column);
    }
  }

  private parseIdentPrimary(): Expr {
    const tok = this.advance();
    if (this.match('LPAREN')) {
      const args = this.parseArgList();
      this.expect('RPAREN', "Expected ')' after function arguments");
      return { kind: 'CallExpr', name: tok.lexeme, args, line: tok.line, column: tok.column };
    }
    if (this.match('LBRACKET')) {
      const index = this.parseExpr();
      this.expect('RBRACKET', "Expected ']' after array index");
      return { kind: 'IndexExpr', name: tok.lexeme, index, line: tok.line, column: tok.column };
    }
    return { kind: 'IdentifierExpr', name: tok.lexeme, line: tok.line, column: tok.column };
  }

  private parseArrayLiteral(): Expr {
    const start = this.expect('LBRACKET', "Expected '['");
    const elements: Expr[] = [];
    if (!this.check('RBRACKET')) {
      elements.push(this.parseExpr());
      while (this.match('COMMA')) {
        elements.push(this.parseExpr());
      }
    }
    this.expect('RBRACKET', "Expected ']' to close array literal");
    return { kind: 'ArrayLiteral', elements, line: start.line, column: start.column };
  }

  private skipSeparators(): void {
    while (this.check('NEWLINE') || this.check('SEMICOLON')) {
      this.advance();
    }
  }

  private consumeStatementEnd(): void {
    if (this.checkAny('END', 'ELSE', 'EOF')) return;
    if (!this.check('NEWLINE') && !this.check('SEMICOLON')) {
      const tok = this.peek();
      throw new OrenSyntaxError(`Unexpected token '${tok.lexeme || tok.type}' after statement`, tok.line, tok.column);
    }
    this.skipSeparators();
  }

  private peek(): Token {
    return this.tokens[this.pos] ?? this.tokens[this.tokens.length - 1];
  }

  private advance(): Token {
    const current = this.peek();
    if (this.pos < this.tokens.length - 1) this.pos += 1;
    return current;
  }

  private check(type: TokenType): boolean {
    return this.peek().type === type;
  }

  private checkAny(...types: readonly TokenType[]): boolean {
    const current = this.peek().type;
    return types.includes(current);
  }

  private match(type: TokenType): boolean {
    if (!this.check(type)) return false;
    this.advance();
    return true;
  }

  private expect(type: TokenType, message: string): Token {
    const tok = this.peek();
    if (tok.type !== type) {
      throw new OrenSyntaxError(message, tok.line, tok.column);
    }
    return this.advance();
  }
}

export function parse(source: string): Program {
  const tokens = tokenize(source);
  return new Parser(tokens).parseProgram();
}
