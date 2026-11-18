import json
from pathlib import Path
import openpyxl

root = Path(__file__).resolve().parent
for filename in ('reglas-gre-2026-09-25.xlsx', 'manual-url-gre.xlsx', 'reglas-cpe-2026-08-26.xlsx'):
    workbook = openpyxl.load_workbook(root / 'fuentes' / filename, read_only=True, data_only=True)
    with (root / (filename + '.txt')).open('w', encoding='utf-8') as output:
        for sheet in workbook:
            if filename.startswith('reglas-cpe') and sheet.title not in ('Factura2_0', 'Firma', 'General ', 'Parámetros'):
                continue
            output.write('\nSHEET ' + sheet.title + '\n')
            for row_number, row in enumerate(sheet.iter_rows(), start=1):
                cells = [f'{cell.column_letter}={cell.value}' for cell in row if cell.value is not None]
                if cells:
                    output.write(f'ROW {row_number} ' + ' | '.join(cells) + '\n')
    print(filename, [(sheet.title, sheet.max_row, sheet.max_column) for sheet in workbook])
