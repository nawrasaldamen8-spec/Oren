export type AlgorithmMode = 'sort' | 'search-unsorted' | 'search-sorted';

export interface PresetDefinition {
  readonly id: string;
  readonly name: string;
  readonly fileName: string;
  readonly defaultMode: AlgorithmMode;
  readonly defaultArray: readonly number[];
  readonly defaultTarget?: number;
  readonly code: string;
}

export const PRESETS: readonly PresetDefinition[] = [
  {
    id: 'bubble-sort',
    name: 'Bubble Sort',
    fileName: 'bubble-sort.oren',
    defaultMode: 'sort',
    defaultArray: [5, 2, 9, 1, 5, 6],
    code: `for i = 1 to n - 1 do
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
end`,
  },
  {
    id: 'insertion-sort',
    name: 'Insertion Sort',
    fileName: 'insertion-sort.oren',
    defaultMode: 'sort',
    defaultArray: [8, 3, 5, 2, 9, 1],
    code: `for i = 2 to n do
  key = A[i]
  j = i - 1
  while j >= 1 and A[j] > key do
    A[j + 1] = A[j]
    j = j - 1
  end
  A[j + 1] = key
end`,
  },
  {
    id: 'selection-sort',
    name: 'Selection Sort',
    fileName: 'selection-sort.oren',
    defaultMode: 'sort',
    defaultArray: [29, 10, 14, 37, 13, 5],
    code: `for i = 1 to n - 1 do
  minIdx = i
  for j = i + 1 to n do
    if A[j] < A[minIdx] then
      minIdx = j
    end
  end
  if minIdx != i then
    swap(A[i], A[minIdx])
  end
end`,
  },
  {
    id: 'merge-sort',
    name: 'Merge Sort',
    fileName: 'merge-sort.oren',
    defaultMode: 'sort',
    defaultArray: [38, 27, 43, 3, 9, 82, 10],
    code: `function merge(A, left, mid, right)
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

mergeSort(A, 1, n)`,
  },
  {
    id: 'quick-sort',
    name: 'Quick Sort',
    fileName: 'quick-sort.oren',
    defaultMode: 'sort',
    defaultArray: [10, 7, 8, 9, 1, 5],
    code: `function partition(A, low, high)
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

quickSort(A, 1, n)`,
  },
  {
    id: 'linear-search',
    name: 'Linear Search',
    fileName: 'linear-search.oren',
    defaultMode: 'search-unsorted',
    defaultArray: [14, 7, 23, 9, 42, 18],
    defaultTarget: 42,
    code: `for i = 1 to n do
  if A[i] == target then
    return i
  end
end
return -1`,
  },
  {
    id: 'binary-search',
    name: 'Binary Search',
    fileName: 'binary-search.oren',
    defaultMode: 'search-sorted',
    defaultArray: [2, 5, 8, 12, 16, 23, 38, 56, 72, 91],
    defaultTarget: 23,
    code: `low = 1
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
return -1`,
  },
];

export function getPresetById(id: string): PresetDefinition | undefined {
  return PRESETS.find((preset) => preset.id === id);
}
