import { useMemo, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';

export interface Column<T> {
  key: string;
  label: ReactNode;
  title?: string;
  align?: 'left' | 'right' | 'center';
  sticky?: boolean;
  /** Value used for sorting */
  sortValue?: (row: T) => number | string;
  render: (row: T, index: number) => ReactNode;
  className?: string;
}

function toNumber(v: string | number) {
  if (typeof v === 'number') return v;
  const s = v.replace(/,/g, '');
  if (/^[+-]?\d*\.?\d+$/.test(s)) return parseFloat(s);
  return NaN;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  footer,
  dense,
  initialSort,
  rowClassName,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T, i: number) => string;
  footer?: ReactNode;
  dense?: boolean;
  initialSort?: { key: string; dir: 'asc' | 'desc' };
  rowClassName?: (row: T) => string | undefined;
}) {
  const [sort, setSort] = useState(initialSort);
  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sortValue) return rows;
    const arr = [...rows];
    arr.sort((a, b) => {
      const va = col.sortValue!(a);
      const vb = col.sortValue!(b);
      const na = toNumber(va as any);
      const nb = toNumber(vb as any);
      let r: number;
      if (!isNaN(na) && !isNaN(nb)) r = na - nb;
      else r = String(va).localeCompare(String(vb));
      return sort.dir === 'asc' ? r : -r;
    });
    return arr;
  }, [rows, sort, columns]);

  const onSort = (c: Column<T>) => {
    if (!c.sortValue) return;
    setSort((s) => (s?.key === c.key ? { key: c.key, dir: s.dir === 'desc' ? 'asc' : 'desc' } : { key: c.key, dir: 'desc' }));
  };

  return (
    <div className="table-wrap">
      <table className={`data ${dense ? 'dense' : ''}`}>
        <thead>
          <tr>
            {columns.map((c) => (
              <th
                key={c.key}
                title={c.title}
                className={`${c.align ?? 'right'} ${c.sticky ? 'sticky' : ''} ${c.sortValue ? 'sortable' : ''} ${c.className ?? ''}`}
                onClick={() => onSort(c)}
                aria-sort={sort?.key === c.key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
              >
                <span className="th-inner">
                  {c.label}
                  {sort?.key === c.key && (sort.dir === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />)}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sorted.map((r, i) => (
            <tr key={rowKey(r, i)} className={rowClassName?.(r)}>
              {columns.map((c) => (
                <td key={c.key} className={`${c.align ?? 'right'} ${c.sticky ? 'sticky' : ''} ${c.className ?? ''}`}>
                  {c.render(r, i)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
        {footer && <tfoot>{footer}</tfoot>}
      </table>
    </div>
  );
}

/** Simple table for label/values arrays, as returned by most ESPN stat endpoints. */
export function ArrayTable({
  labels,
  descriptions,
  rows,
  totals,
  firstHeader = '',
}: {
  labels: string[];
  descriptions?: string[];
  rows: { key: string; first: ReactNode; firstSort?: string; values: string[] }[];
  totals?: string[];
  firstHeader?: string;
}) {
  const columns: Column<(typeof rows)[number]>[] = [
    { key: '__first', label: firstHeader, align: 'left', sticky: true, render: (r) => r.first, sortValue: (r) => r.firstSort ?? '' },
    ...labels.map((l, i) => ({
      key: `c${i}`,
      label: l,
      title: descriptions?.[i],
      render: (r: (typeof rows)[number]) => r.values[i] ?? '–',
      sortValue: (r: (typeof rows)[number]) => r.values[i] ?? '',
    })),
  ];
  return (
    <DataTable
      columns={columns}
      rows={rows}
      rowKey={(r) => r.key}
      dense
      footer={
        totals ? (
          <tr>
            <td className="left sticky">Total</td>
            {totals.map((t, i) => (
              <td key={i} className="right">
                {t}
              </td>
            ))}
          </tr>
        ) : undefined
      }
    />
  );
}
