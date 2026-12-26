import { describe, expect, it } from 'vitest';
import { findTargetReference } from '../ast';
import { OrenSyntaxError } from '../lexer';
import { parse } from '../parser';

const BUBBLE_SORT = `
for i = 1 to n - 1 do
  swapped = false
  for j = 1 to n - i do
    if A[j] > A[j + 1] then
      swap(A[j], A[j + 1])
      swapped = true
    end
  end
  if not swapped then
    break
  end
end
`;

const INSERTION_SORT = `
for i = 2 to n do
  key = A[i]
  j = i - 1
  while j >= 1 and A[j] > key do
    A[j + 1] = A[j]
    j = j - 1
  end
  A[j + 1] = key
end
`;

const SELECTION_SORT = `
for i = 1 to n - 1 do
  minIdx = i
  for j = i + 1 to n do
    if A[j] < A[minIdx] then
      minIdx = j
    end
  end
  if minIdx != i then
    swap(A[i], A[minIdx])
  end
end
`;

const MERGE_SORT = `
function merge(A, left, mid, right)
  n1 = mid - left + 1
  n2 = right - mid
  L = array(n1)
  R = array(n2)

  for i = 1 to n1 do
    L[i] = A[left + i - 1]
  end
  for j = 1 to n2 do
    R[j] = A[mid + j]
  end

  i = 1
  j = 1
  k = left

  while i <= n1 and j <= n2 do
    if L[i] <= R[j] then
      A[k] = L[i]
      i = i + 1
    else
      A[k] = R[j]
      j = j + 1
    end
    k = k + 1
  end

  while i <= n1 do
    A[k] = L[i]
    i = i + 1
    k = k + 1
  end

  while j <= n2 do
    A[k] = R[j]
    j = j + 1
    k = k + 1
  end
end

function mergeSort(A, left, right)
  if left < right then
    mid = (left + right) div 2
    mergeSort(A, left, mid)
    mergeSort(A, mid + 1, right)
    merge(A, left, mid, right)
  end
end

mergeSort(A, 1, n)
`;

const QUICK_SORT = `
function partition(A, low, high)
  pivot = A[high]
  i = low - 1
  for j = low to high - 1 do
    if A[j] <= pivot then
      i = i + 1
      if i != j then
        swap(A[i], A[j])
      end
    end
  end
  if i + 1 != high then
    swap(A[i + 1], A[high])
  end
  return i + 1
end

function quickSort(A, low, high)
  if low < high then
    p = partition(A, low, high)
    quickSort(A, low, p - 1)
    quickSort(A, p + 1, high)
  end
end

quickSort(A, 1, n)
`;

const LINEAR_SEARCH = `
for i = 1 to n do
  if A[i] == target then
    return i
  end
end
return -1
`;

const BINARY_SEARCH = `
low = 1
high = n
while low <= high do
  mid = (low + high) div 2
  if A[mid] == target then
    return mid
  else if A[mid] < target then
    low = mid + 1
  else
    high = mid - 1
  end
end
return -1
`;

function expectSyntaxError(source: string, line: number, column?: number): OrenSyntaxError {
  try {
    parse(source);
  } catch (err) {
    expect(err).toBeInstanceOf(OrenSyntaxError);
    const syntaxErr = err as OrenSyntaxError;
    expect(syntaxErr.line).toBe(line);
    if (column !== undefined) expect(syntaxErr.column).toBe(column);
    return syntaxErr;
  }
  throw new Error('Expected OrenSyntaxError to be thrown');
}

describe('Oren parser — canonical algorithms', () => {
  it.each([
    ['Bubble Sort', BUBBLE_SORT],
    ['Insertion Sort', INSERTION_SORT],
    ['Selection Sort', SELECTION_SORT],
    ['Merge Sort', MERGE_SORT],
    ['Quick Sort', QUICK_SORT],
    ['Linear Search', LINEAR_SEARCH],
    ['Binary Search', BINARY_SEARCH],
  ])('parses %s without errors', (_name, code) => {
    const program = parse(code);
    expect(program.body.length).toBeGreaterThan(0);
  });
});

describe('Oren parser — lexical & grammar rules', () => {
  it('supports case-insensitive keywords and case-sensitive identifiers', () => {
    const program = parse(`
      A = 1
      a = 2
      IF A < a AND NOT FALSE THEN
        PRINT(A, a)
      END
    `);
    expect(program.body).toHaveLength(3);
    const first = program.body[0];
    const second = program.body[1];
    expect(first?.kind).toBe('AssignStmt');
    expect(second?.kind).toBe('AssignStmt');
    if (first?.kind === 'AssignStmt' && second?.kind === 'AssignStmt') {
      expect(first.target.name).toBe('A');
      expect(second.target.name).toBe('a');
    }
  });

  it('supports =, :=, and ← assignment operators equivalently', () => {
    const program = parse(`
      x = 1
      y := 2
      z ← 3
    `);
    expect(program.body).toHaveLength(3);
    for (const stmt of program.body) {
      expect(stmt.kind).toBe('AssignStmt');
    }
  });

  it('parses not above comparison precedence (EBNF §7)', () => {
    const program = parse('x = not A[1] < target');
    const stmt = program.body[0];
    expect(stmt?.kind).toBe('AssignStmt');
    if (stmt?.kind === 'AssignStmt') {
      expect(stmt.value.kind).toBe('UnaryExpr');
      if (stmt.value.kind === 'UnaryExpr') {
        expect(stmt.value.op).toBe('not');
        expect(stmt.value.operand.kind).toBe('BinaryExpr');
        if (stmt.value.operand.kind === 'BinaryExpr') {
          expect(stmt.value.operand.op).toBe('<');
        }
      }
    }
  });

  it('parses arithmetic precedence, div, and % normalized to mod', () => {
    const program = parse('x = 1 + 2 * 3\ny = (1 + 4) div 2\nz = 10 % 3');
    const [first, second, third] = program.body;
    if (first?.kind === 'AssignStmt' && first.value.kind === 'BinaryExpr') {
      expect(first.value.op).toBe('+');
      expect(first.value.right.kind).toBe('BinaryExpr');
    }
    if (second?.kind === 'AssignStmt' && second.value.kind === 'BinaryExpr') {
      expect(second.value.op).toBe('div');
    }
    if (third?.kind === 'AssignStmt' && third.value.kind === 'BinaryExpr') {
      expect(third.value.op).toBe('mod');
    }
  });

  it('parses for loops with to, downto, and optional step', () => {
    const program = parse(`
      for i = 1 to n step 2 do
        continue
      end
      for j = n downto 1 do
        if j == 3 then
          break
        end
      end
    `);
    const [up, down] = program.body;
    expect(up?.kind).toBe('ForStmt');
    expect(down?.kind).toBe('ForStmt');
    if (up?.kind === 'ForStmt' && down?.kind === 'ForStmt') {
      expect(up.direction).toBe('to');
      expect(up.step).not.toBeNull();
      expect(down.direction).toBe('downto');
      expect(down.step).toBeNull();
    }
  });

  it('parses bare return without consuming the next line', () => {
    const program = parse(`
      function foo()
        return
        x = 5
      end
    `);
    const fn = program.body[0];
    expect(fn?.kind).toBe('FuncDecl');
    if (fn?.kind === 'FuncDecl') {
      expect(fn.body).toHaveLength(2);
      expect(fn.body[0]?.kind).toBe('ReturnStmt');
      if (fn.body[0]?.kind === 'ReturnStmt') {
        expect(fn.body[0].value).toBeNull();
      }
      expect(fn.body[1]?.kind).toBe('AssignStmt');
    }
  });

  it('parses semicolon-separated statements and array indexing expressions', () => {
    const program = parse('x = 1; y = A[x] + 2; arr = [1, 2, 3]');
    expect(program.body).toHaveLength(3);
    expect(program.body[1]?.kind).toBe('AssignStmt');
    expect(program.body[2]?.kind).toBe('AssignStmt');
  });

  it('parses expression statement calls cleanly without backtracking errors', () => {
    const program = parse('foo(A[1] + 2)\nA[1] + 1');
    expect(program.body).toHaveLength(2);
    expect(program.body[0]?.kind).toBe('ExprStmt');
    expect(program.body[1]?.kind).toBe('ExprStmt');
  });
});

describe('Oren parser — static errors & positions', () => {
  it('rejects chained comparisons', () => {
    expectSyntaxError('x = 1 < 2 < 3', 1, 11);
  });

  it('rejects break and continue outside loops', () => {
    expectSyntaxError('break', 1, 1);
    expectSyntaxError('continue', 1, 1);
  });

  it('resets loopDepth inside function declarations', () => {
    expectSyntaxError('function f()\n  break\nend', 2, 3);
  });

  it('rejects invalid characters and malformed numbers with exact positions', () => {
    expectSyntaxError('x = @', 1, 5);
    expectSyntaxError('x = 1.2.3', 1, 5);
    expectSyntaxError('x = 1.', 1, 5);
  });

  it('rejects invalid swap arguments and missing block keywords', () => {
    expectSyntaxError('swap(1, 2)', 1, 6);
    expectSyntaxError('if true\n  x = 1\nend', 1, 8);
    expectSyntaxError('while true\n  x = 1\nend', 1, 11);
    expectSyntaxError('for i = 1 to 5 do\n  x = i', 2, 8);
  });

  it('rejects nested function declarations', () => {
    expectSyntaxError('if true then\n  function inner()\n  end\nend', 2, 3);
  });
});

describe('findTargetReference', () => {
  it('detects target in search algorithms', () => {
    expect(findTargetReference(parse(LINEAR_SEARCH))).toBe(true);
    expect(findTargetReference(parse(BINARY_SEARCH))).toBe(true);
  });

  it('ignores target mentioned only in comments', () => {
    const code = `// search for target later\n${BUBBLE_SORT}`;
    expect(findTargetReference(parse(code))).toBe(false);
  });

  it('ignores target shadowed by a function parameter', () => {
    const code = `
      function helper(target)
        return target + 1
      end
    `;
    expect(findTargetReference(parse(code))).toBe(false);
  });
});
