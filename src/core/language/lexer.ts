import { KEYWORDS, type Token, type TokenType } from './tokens';

export class OrenSyntaxError extends Error {
  readonly line: number;
  readonly column: number;

  constructor(message: string, line: number, column: number) {
    super(`Line ${line}, Col ${column}: ${message}`);
    this.name = 'OrenSyntaxError';
    this.line = line;
    this.column = column;
  }
}

const SINGLE_CHAR_TOKENS: Readonly<Record<string, TokenType>> = {
  '+': 'PLUS',
  '-': 'MINUS',
  '*': 'STAR',
  '/': 'SLASH',
  '%': 'PERCENT',
  '(': 'LPAREN',
  ')': 'RPAREN',
  '[': 'LBRACKET',
  ']': 'RBRACKET',
  ',': 'COMMA',
  ';': 'SEMICOLON',
  '←': 'ASSIGN',
};

function isDigit(ch: string): boolean {
  return ch >= '0' && ch <= '9';
}

function isIdentStart(ch: string): boolean {
  return (ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z') || ch === '_';
}

function isIdentPart(ch: string): boolean {
  return isIdentStart(ch) || isDigit(ch);
}

class Lexer {
  private readonly source: string;
  private index = 0;
  private line = 1;
  private column = 1;
  private readonly tokens: Token[] = [];

  constructor(source: string) {
    this.source = source;
  }

  scanAll(): Token[] {
    while (!this.isAtEnd()) {
      this.scanNext();
    }
    this.tokens.push({ type: 'EOF', lexeme: '', line: this.line, column: this.column });
    return this.tokens;
  }

  private isAtEnd(): boolean {
    return this.index >= this.source.length;
  }

  private peek(offset = 0): string {
    return this.source[this.index + offset] ?? '';
  }

  private advance(): string {
    const ch = this.source[this.index] ?? '';
    this.index += 1;
    this.column += 1;
    return ch;
  }

  private push(type: TokenType, lexeme: string, line: number, column: number, numericValue?: number): void {
    const token: Token =
      numericValue === undefined ? { type, lexeme, line, column } : { type, lexeme, line, column, numericValue };
    this.tokens.push(token);
  }

  private scanNext(): void {
    const startLine = this.line;
    const startCol = this.column;
    const ch = this.peek();

    if (ch === ' ' || ch === '\t') {
      this.advance();
      return;
    }

    if (ch === '\r' || ch === '\n') {
      this.advance();
      if (ch === '\r' && this.peek() === '\n') this.advance();
      this.push('NEWLINE', '\n', startLine, startCol);
      this.line += 1;
      this.column = 1;
      return;
    }

    if (ch === '/' && this.peek(1) === '/') {
      while (!this.isAtEnd() && this.peek() !== '\n' && this.peek() !== '\r') {
        this.advance();
      }
      return;
    }

    if (isDigit(ch)) {
      this.scanNumber(startLine, startCol);
      return;
    }

    if (isIdentStart(ch)) {
      this.scanIdentifier(startLine, startCol);
      return;
    }

    if (this.scanTwoCharOperator(startLine, startCol)) {
      return;
    }

    const singleType = SINGLE_CHAR_TOKENS[ch];
    if (singleType !== undefined) {
      this.advance();
      this.push(singleType, ch, startLine, startCol);
      return;
    }

    if (ch === '=') {
      this.advance();
      this.push('ASSIGN', '=', startLine, startCol);
      return;
    }

    if (ch === '<') {
      this.advance();
      this.push('LT', '<', startLine, startCol);
      return;
    }

    if (ch === '>') {
      this.advance();
      this.push('GT', '>', startLine, startCol);
      return;
    }

    throw new OrenSyntaxError(`Unexpected character '${ch}'`, startLine, startCol);
  }

  private scanTwoCharOperator(line: number, col: number): boolean {
    const pair = this.peek() + this.peek(1);
    const map: Readonly<Record<string, TokenType>> = {
      ':=': 'ASSIGN',
      '==': 'EQ',
      '!=': 'NEQ',
      '<=': 'LTE',
      '>=': 'GTE',
    };
    const tokenType = map[pair];
    if (tokenType === undefined) return false;
    this.advance();
    this.advance();
    this.push(tokenType, pair, line, col);
    return true;
  }

  private scanNumber(line: number, col: number): void {
    const start = this.index;
    while (isDigit(this.peek())) {
      this.advance();
    }

    if (this.peek() === '.') {
      this.advance();
      if (!isDigit(this.peek())) {
        throw new OrenSyntaxError('Invalid number literal', line, col);
      }
      while (isDigit(this.peek())) {
        this.advance();
      }
      if (this.peek() === '.') {
        throw new OrenSyntaxError('Invalid number literal', line, col);
      }
    }

    const lexeme = this.source.slice(start, this.index);
    this.push('NUMBER', lexeme, line, col, Number(lexeme));
  }

  private scanIdentifier(line: number, col: number): void {
    const start = this.index;
    while (isIdentPart(this.peek())) {
      this.advance();
    }
    const lexeme = this.source.slice(start, this.index);
    const keywordType = KEYWORDS[lexeme.toLowerCase()];
    this.push(keywordType ?? 'IDENT', lexeme, line, col);
  }
}

export function tokenize(source: string): Token[] {
  return new Lexer(source).scanAll();
}
