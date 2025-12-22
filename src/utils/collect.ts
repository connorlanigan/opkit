/*
Tests each element of an array. Returns all truthy values that the test function produced.

Equivalent to array.map(func).filter(v => !!v)

*/
export function collect<T, V>(
  array: T[],
  func: (value: T) => undefined | null | false | V
): V[] {
  const collector: V[] = [];
  for (const value of array) {
    const result = func(value);
    if (result) {
      collector.push(result);
    }
  }
  return collector;
}
