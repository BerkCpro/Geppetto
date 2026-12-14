import React from 'react';
import { useI18n } from '../../i18n/I18nContext';

export interface ResponsiveTableProps {
  caption: string;
  captionId: string;
  headers: readonly string[];
  children: React.ReactNode;
  emptyMessage?: string;
  isEmpty?: boolean;
  maxHeightClass?: string;
}

export const ResponsiveTable: React.FC<ResponsiveTableProps> = ({
  caption,
  captionId,
  headers,
  children,
  emptyMessage,
  isEmpty = false,
  maxHeightClass = 'max-h-[540px]',
}) => {
  const { t } = useI18n();

  if (isEmpty) {
    return (
      <div className="bg-cream/60 border border-cream-dark/70 rounded-2xl py-10 px-6 text-center">
        <p className="text-sm font-semibold text-ink-muted">
          {emptyMessage ?? t.common.emptyTable}
        </p>
      </div>
    );
  }

  return (
    <div
      tabIndex={0}
      role="region"
      aria-labelledby={captionId}
      className={`table-scroll-region ${maxHeightClass} rounded-2xl border border-cream-dark/80 bg-white shadow-card`}
    >
      <table className="geppetto-table text-sm">
        <caption id={captionId} className="visually-hidden">
          {caption}
        </caption>
        <thead>
          <tr className="bg-cream text-left text-xs font-bold uppercase tracking-wider text-ink-muted border-b border-cream-dark">
            {headers.map((header) => (
              <th
                key={header}
                scope="col"
                className="px-4 py-3.5 whitespace-nowrap border-b border-cream-dark"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-cream/90">{children}</tbody>
      </table>
    </div>
  );
};
