import { strToU8, zipSync } from 'fflate';

type Sheet = { name: string; rows: (string | number)[][] };
const escape = (value: string) => value.replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
})[character]!);
const xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const sheetNS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const relNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageNS = 'http://schemas.openxmlformats.org/package/2006/relationships';

export function writeDemoWorkbook(sheets: Sheet[]) {
  const files: Record<string, Uint8Array> = {};
  const add = (name: string, markup: string) => { files[name] = strToU8(xml + markup); };
  add('[Content_Types].xml', '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') + '</Types>');
  add('_rels/.rels', `<Relationships xmlns="${packageNS}"><Relationship Id="rId1" Type="${relNS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  add('xl/_rels/workbook.xml.rels', `<Relationships xmlns="${packageNS}">` +
    sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${relNS}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('') +
    `<Relationship Id="rStyles" Type="${relNS}/styles" Target="styles.xml"/></Relationships>`);
  add('xl/workbook.xml', `<workbook xmlns="${sheetNS}" xmlns:r="${relNS}"><bookViews><workbookView/></bookViews><sheets>` +
    sheets.map((sheet, i) => `<sheet name="${escape(sheet.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('') + '</sheets></workbook>');
  add('xl/styles.xml', `<styleSheet xmlns="${sheetNS}">` +
    '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFAF6F0"/><sz val="11"/><name val="Calibri"/></font></fonts>' +
    '<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0F172A"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
  sheets.forEach(({ rows }, i) => {
    const letter = (column: number) => String.fromCharCode(65 + column);
    const widths = rows[0].map((_, column) => Math.min(80, Math.max(9, ...rows.map((row) => String(row[column] ?? '').length + 3))));
    add(`xl/worksheets/sheet${i + 1}.xml`, `<worksheet xmlns="${sheetNS}">` +
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      '<cols>' + widths.map((width, j) => `<col min="${j + 1}" max="${j + 1}" width="${width}" customWidth="1"/>`).join('') +
      '</cols><sheetData>' + rows.map((row, j) => `<row r="${j + 1}">` + row.map((value, k) =>
        typeof value === 'number' ? `<c r="${letter(k)}${j + 1}"><v>${value}</v></c>` :
          `<c r="${letter(k)}${j + 1}" t="inlineStr"${j === 0 ? ' s="1"' : ''}><is><t xml:space="preserve">${escape(value)}</t></is></c>`).join('') + '</row>').join('') +
      `</sheetData><autoFilter ref="A1:${letter(rows[0].length - 1)}${rows.length}"/></worksheet>`);
  });
  return zipSync(files);
}

