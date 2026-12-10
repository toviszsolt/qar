import Qar from '../src/qar.js';
import * as qarModule from '../src/qar.js';

describe('Qar convenience methods', () => {
  test('the module exposes only the default export', () => {
    expect(Object.keys(qarModule)).toEqual(['default']);
    expect(qarModule.default).toBe(Qar);
  });

  test('constructor throws on non-array', () => {
    // @ts-ignore
    expect(() => new Qar({})).toThrow(TypeError);
  });

  const items = [
    { id: 1, cat: 'a', nested: { x: 1 } },
    { id: 2, cat: 'b', nested: { x: 2 } },
    { id: 3, cat: 'a' },
  ];

  test('toArray returns deep copy', () => {
    const q = new Qar(items);
    const out = q.toArray();
    expect(Array.isArray(out)).toBe(true);
    expect(out).toEqual(items);
    // mutating returned array should not change internal items
    // @ts-ignore
    out.push({ id: 4 });
    expect(q.toArray().length).toBe(3);
  });

  test('toArray handles non-array internal items', () => {
    const q = new Qar(items);
    // @ts-ignore
    q._items = null;
    expect(q.toArray()).toEqual([]);
  });

  test('toArray returns deep copy (mutating nested field does not change source)', () => {
    const q = new Qar(items);
    const out = q.toArray();
    // mutate a nested field of the returned copy
    out[0].nested.x = 999;
    // source array must remain unchanged
    expect(q.toArray()[0].nested.x).toBe(1);
  });

  test('find results are deep copies', () => {
    const q = new Qar(items);
    const res = q.find({ id: 1 }).toArray();
    res[0].nested.x = 999;
    expect(q.toArray()[0].nested.x).toBe(1);
  });

  test('indexed find results are deep copies', () => {
    const source = [{ id: 1, nested: { x: 1 } }];
    const q = new Qar(source);
    const index = new Map([[1, source]]);
    const res = q.find({ id: 1 }, null, { indexes: { id: index } }).toArray();
    res[0].nested.x = 999;
    expect(source[0].nested.x).toBe(1);
  });

  test('findOne result is a deep copy', () => {
    const q = new Qar(items);
    const res = q.findOne({ id: 1 });
    res.nested.x = 999;
    expect(q.toArray()[0].nested.x).toBe(1);
  });

  test('distinct returns deep copies of object values', () => {
    const q = new Qar([{ meta: { tag: 'a' } }, { meta: { tag: 'b' } }]);
    const res = q.distinct('meta');
    res[0].tag = 'changed';
    expect(q.toArray()[0].meta.tag).toBe('a');
  });

  test('findOne returns object or null', () => {
    const q = new Qar(items);
    expect(q.findOne({ id: 2 })).toEqual(items[1]);
    expect(q.findOne({ id: 99 })).toBeNull();
  });

  test('count and exists', () => {
    const q = new Qar(items);
    expect(q.count({ cat: 'a' })).toBe(2);
    expect(q.exists({ cat: 'b' })).toBe(true);
    expect(q.exists({ cat: 'z' })).toBe(false);
  });

  test('distinct field variants', () => {
    const q = new Qar(items);
    // @ts-ignore
    expect(q.distinct()).toEqual([]);
    const cats = q.distinct('cat');
    expect(Array.isArray(cats)).toBe(true);
    expect(cats.sort()).toEqual(['a', 'b'].sort());

    // dotted path
    expect(q.distinct('nested.x').sort()).toEqual([1, 2].sort());

    // $field syntax (leading $)
    expect(q.distinct('$cat').sort()).toEqual(['a', 'b'].sort());
  });

  test('aggregate delegates to runAggregate', () => {
    const q = new Qar(items);
    const res = q.aggregate([{ $match: { cat: 'a' } }, { $group: { _id: '$cat', count: { $sum: 1 } } }]);
    expect(Array.isArray(res)).toBe(true);
    // group should produce an object with _id 'a' and count 2
    const m = {};
    for (const r of res) m[r._id] = r.count;
    expect(m['a']).toBe(2);
  });

  test('find with index option uses index for $eq lookup', () => {
    const items = [
      { id: 1, v: 'x' },
      { id: 2, v: 'y' },
    ];
    const index = new Map();
    index.set('x', [items[0]]);
    const q = new Qar(items);
    const res = q.find({ v: 'x' }, {}, { indexes: { v: index } }).toArray();
    expect(res).toEqual([items[0]]);
  });

  test('findOne with index option uses index', () => {
    const items = [
      { id: 1, v: 'x' },
      { id: 2, v: 'y' },
    ];
    const index = new Map();
    index.set('x', [items[0]]);
    const q = new Qar(items);
    const res = q.findOne({ v: 'x' }, {}, { indexes: { v: index } });
    expect(res).toEqual(items[0]);
  });

  test('distinct with query filter', () => {
    const items = [
      { id: 1, cat: 'a', active: true },
      { id: 2, cat: 'b', active: true },
      { id: 3, cat: 'a', active: false },
    ];
    const q = new Qar(items);
    expect(q.distinct('cat', { active: true }).sort()).toEqual(['a', 'b'].sort());
    expect(q.distinct('cat', { active: false }).sort()).toEqual(['a'].sort());
  });
});
