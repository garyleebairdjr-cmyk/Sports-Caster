import { describe, expect, it } from 'vitest';
import { parseMedalTable } from '../src/api/olympics';

const html = `
<table class="wikitable">
<tr><th>Rank</th><th>NOC</th><th>Gold</th><th>Silver</th><th>Bronze</th><th>Total</th></tr>
<tr><td>1</td><th scope="row"><img src="//upload.wikimedia.org/a/40px-Flag_A.png" srcset="//upload.wikimedia.org/a/60px-Flag_A.png 2x"> <a href="/wiki/Alpha_at_the_2024_Summer_Olympics">Alpha</a></th><td>40</td><td>44</td><td>42</td><td>126</td></tr>
<tr><td rowspan="2">2</td><th scope="row"><a href="/wiki/Beta_at_the_2024_Summer_Olympics">Beta</a>*</th><td>10</td><td>5</td><td>5</td><td>20</td></tr>
<tr><th scope="row"><a href="/wiki/Gamma_at_the_2024_Summer_Olympics">Gamma</a></th><td>10</td><td>5</td><td>5</td><td>20</td></tr>
<tr><th colspan="2">Totals (3 entries)</th><td>60</td><td>54</td><td>52</td><td>1,166</td></tr>
</table>`;

describe('parseMedalTable', () => {
  const table = new DOMParser().parseFromString(html, 'text/html').querySelector('table')!;
  const { rows, totals } = parseMedalTable(table as HTMLTableElement);

  it('parses nations, counts and links', () => {
    expect(rows).toHaveLength(3);
    expect(rows[0]).toMatchObject({ rank: 1, noc: 'Alpha', gold: 40, silver: 44, bronze: 42, total: 126, page: 'Alpha_at_the_2024_Summer_Olympics' });
  });

  it('carries tied ranks across rowspans and strips footnote marks', () => {
    expect(rows[1]).toMatchObject({ rank: 2, noc: 'Beta' });
    expect(rows[2]).toMatchObject({ rank: 2, noc: 'Gamma' });
  });

  it('uses the high-resolution flag and reads totals', () => {
    expect(rows[0].flag).toBe('https://upload.wikimedia.org/a/60px-Flag_A.png');
    expect(totals).toEqual([60, 54, 52, 1166]);
  });
});
