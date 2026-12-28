import { isFestiveSeason } from './site-flags';

describe('isFestiveSeason', () => {
  it('10 января по Казахстану оформление ещё есть', () => {
    expect(isFestiveSeason(new Date('2027-01-10T23:59:59+05:00'))).toBe(true);
  });

  it('11 января по Казахстану оформления уже нет', () => {
    expect(isFestiveSeason(new Date('2027-01-11T00:00:00+05:00'))).toBe(false);
  });
});
