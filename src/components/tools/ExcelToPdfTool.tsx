'use client';

import { useState } from 'react';
import { Checkbox, Field, Select } from '@/components/ui';
import { SimpleFileTool } from './SimpleFileTool';
import { bytesToBlob } from '@/lib/pdf/download';
import { formatBytes, safeBaseName } from '@/lib/format';
import { excelToPdfDetailed } from '@/lib/convert/excel-to-pdf';

export function ExcelToPdfTool() {
  const [pageSize, setPageSize] = useState<'a4' | 'letter'>('a4');
  const [orientation, setOrientation] = useState<'auto' | 'portrait' | 'landscape'>('auto');
  const [gridlines, setGridlines] = useState(true);

  return (
    <SimpleFileTool
      tool="excel-to-pdf"
      extensions={['.xlsx', '.xlsm']}
      accept=".xlsx,.xlsm,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      dropTitle="Drop a workbook here"
      dropHint="Excel .xlsx files are read in this tab. Each sheet becomes paginated pages."
      runLabel="Convert to PDF"
      runNote="Wide sheets are split into column groups with the first column repeated."
      action={async (item) => {
        const { bytes, warnings } = await excelToPdfDetailed(item.file, { pageSize, orientation, gridlines });
        return {
          name: `${safeBaseName(item.name)}.pdf`,
          blob: bytesToBlob(bytes),
          meta: formatBytes(bytes.byteLength),
          note:
            'Sheet layout is approximated for print. Cached formula values are shown; charts and pivot tables are not rendered.' +
            (warnings.length ? ` Note: ${warnings.join(' ')}` : ''),
        };
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Paper size">
          <Select value={pageSize} onChange={(event) => setPageSize(event.target.value as 'a4' | 'letter')}>
            <option value="a4">A4</option>
            <option value="letter">US Letter</option>
          </Select>
        </Field>
        <Field label="Orientation">
          <Select
            value={orientation}
            onChange={(event) => setOrientation(event.target.value as 'auto' | 'portrait' | 'landscape')}
          >
            <option value="auto">Auto (fit the columns)</option>
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
          </Select>
        </Field>
      </div>
      <div className="mt-4">
        <Checkbox
          checked={gridlines}
          onChange={(event) => setGridlines(event.target.checked)}
          label="Draw cell gridlines"
          description="Gridlines make dense tables easier to follow. Turn them off for a cleaner report."
        />
      </div>
    </SimpleFileTool>
  );
}
