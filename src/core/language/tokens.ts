export type TokenType =
  | 'IF'
  | 'THEN'
  | 'ELSE'
  | 'FOR'
  | 'TO'
  | 'DOWNTO'
  | 'STEP'
  | 'DO'
  | 'WHILE'
  | 'FUNCTION'
  | 'RETURN'
  | 'BREAK'
  | 'CONTINUE'
  | 'END'
  | 'AND'
  | 'OR'
  | 'NOT'
  | 'DIV'
  | 'MOD'
  | 'TRUE'
  | 'FALSE'
  | 'SWAP'
  | 'PRINT'
  | 'NUMBER'
  | 'IDENT'
  | 'ASSIGN'
  | 'EQ'
  | 'NEQ'
  | 'LT'
  | 'LTE'
  | 'GT'
  | 'GTE'
  | 'PLUS'
  | 'MINUS'
  | 'STAR'
  | 'SLASH'
  | 'PERCENT'
  | 'LPAREN'
  | 'RPAREN'
  | 'LBRACKET'
  | 'RBRACKET'
  | 'COMMA'
  | 'NEWLINE'
  | 'SEMICOLON'
  | 'EOF';

export interface Token {
  readonly type: TokenType;
  readonly lexeme: string;
  readonly line: number;
  readonly column: number;
  readonly numericValue?: number;
}

export const KEYWORDS: Readonly<Record<string, TokenType>> = {
  if: 'IF',
  then: 'THEN',
  else: 'ELSE',
  for: 'FOR',
  to: 'TO',
  downto: 'DOWNTO',
  step: 'STEP',
  do: 'DO',
  while: 'WHILE',
  function: 'FUNCTION',
  return: 'RETURN',
  break: 'BREAK',
  continue: 'CONTINUE',
  end: 'END',
  and: 'AND',
  or: 'OR',
  not: 'NOT',
  div: 'DIV',
  mod: 'MOD',
  true: 'TRUE',
  false: 'FALSE',
  swap: 'SWAP',
  print: 'PRINT',
};
