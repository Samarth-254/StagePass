import { centsToDbString, centsToNumber, multiplyCents, toCents } from '../../src/utils/money';

describe('money integer-cents helper', () => {
  it('converts decimal prices to integer cents without floating-point drift', () => {
    expect(toCents(0)).toBe(0);
    expect(toCents(19.99)).toBe(1999);
    expect(toCents(0.1 + 0.2)).toBe(30);
    expect(toCents(100)).toBe(10000);
    expect(toCents('49.95')).toBe(4995);
  });

  it('rejects negative prices or more than 2 decimal places', () => {
    expect(() => toCents(-1)).toThrow();
    expect(() => toCents(12.345)).toThrow();
    expect(() => toCents(Number.NaN)).toThrow();
  });

  it('multiplies cents by integer quantity accurately', () => {
    expect(multiplyCents(1999, 3)).toBe(5997);
    expect(multiplyCents(0, 5)).toBe(0);
  });

  it('converts cents back to 2-decimal number and DB string', () => {
    expect(centsToNumber(1999)).toBe(19.99);
    expect(centsToNumber(10000)).toBe(100);
    expect(centsToDbString(1999)).toBe('19.99');
    expect(centsToDbString(1005)).toBe('10.05');
    expect(centsToDbString(0)).toBe('0.00');
  });
});
