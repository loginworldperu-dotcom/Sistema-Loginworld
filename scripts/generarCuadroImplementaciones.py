"""Cuadro de las mejoras implementadas en esta colaboración."""
from pathlib import Path
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / 'output' / 'pdf' / 'cuadro_implementaciones_loginworld.pdf'
OUTPUT.parent.mkdir(parents=True, exist_ok=True)
NAVY = colors.HexColor('#103C50')
TEAL = colors.HexColor('#087F8C')
INK = colors.HexColor('#213E4A')
MUTED = colors.HexColor('#5B717C')

body = ParagraphStyle('body', fontName='Helvetica', fontSize=8.3, leading=11.4, textColor=INK, alignment=TA_LEFT)
bold = ParagraphStyle('bold', parent=body, fontName='Helvetica-Bold', textColor=NAVY)
head = ParagraphStyle('head', parent=bold, textColor=colors.white, fontSize=8.6)
title = ParagraphStyle('title', fontName='Helvetica-Bold', fontSize=23, leading=27, textColor=NAVY)
sub = ParagraphStyle('sub', parent=body, fontSize=9.3, leading=13, textColor=MUTED)
note = ParagraphStyle('note', parent=body, fontSize=8.2, leading=11.8)

rows = [
    ('01 · Gestión de servicios',
     'Centraliza la consulta y las acciones de cada servicio en una tabla con menú de tres puntos.',
     'Archivar conserva documentos y saldos. La papelera permite recuperar cotizaciones sin documentos derivados; no elimina el historial en cascada.'),
    ('02 · Historial y auditoría',
     'Permite conocer quién hizo un cambio, cuándo, por qué y qué valores cambió.',
     'Los cambios y su auditoría se confirman juntos. Protecciones de historial y controles de versión evitan borrados y cambios simultáneos inconsistentes.'),
    ('03 · Revisión de preliquidaciones',
     'Ordena la preparación, envío a revisión, aprobación y observación con motivo antes de usar los importes.',
     'El costo aprobado queda protegido al vincular una factura o cuenta del proveedor. La reapertura tiene restricciones.'),
    ('04 · Permisos por rol',
     'Controla quién puede consultar, aprobar o modificar información.',
     'ADMIN conserva todas las facultades, incluida la aprobación de documentos propios. Los demás roles mantienen sus límites de acceso.'),
    ('05 · Cobros de clientes',
     'Registra cobros realizados y calcula el saldo real de las facturas. Incluye consulta, filtros y exportación.',
     'Contado y crédito exigen el pago completo del componente directo. Solo un acuerdo explícito de negociación permite fraccionarlo; se conserva en la factura.'),
    ('06 · Detracciones y sustentos',
     'Distingue el pago directo del depósito de detracción y permite respaldar los movimientos.',
     'La detracción esperada no reduce el saldo hasta registrar el depósito. Cobros y pagos admiten sustentos PDF, PNG o JPG de hasta 5 MB, con acceso autenticado.'),
    ('07 · Anular registros de cobro',
     'Corrige cobros duplicados, equivocados o nunca recibidos y restituye su importe al saldo.',
     'Exige causa y explicación; conserva el movimiento original y su historial. No representa devolución de dinero ni anulación fiscal.'),
    ('08 · Cuentas y pagos a proveedores',
     'Controla comprobantes, vencimientos, pagos completos, detracciones y saldos por servicio.',
     'La cuenta nace de la preliquidación aprobada. Evita duplicados, incluye filtros y CSV y registra impuestos y detracción según el documento recibido.'),
    ('09 · Corrección de pagos y cuentas',
     'Permite corregir errores sin perder la trazabilidad de lo registrado.',
     'Anular un registro de pago requiere causa y motivo. El comprobante se corrige sin pagos vigentes; el proveedor y el costo aprobado se conservan.'),
    ('10 · Resumen financiero por servicio',
     'Reúne resultado aprobado, facturas, cobros, pagos y saldos en BI / Reportes. Añade vencimientos, alertas, detalle y CSV.',
     'Separa venta menos costo sin impuestos del neto directo registrado. Conserva obligaciones archivadas y advierte comprobantes pendientes. Consulta exclusiva de ADMIN.'),
]

table_rows = [[Paragraph('IMPLEMENTACIÓN', head), Paragraph('PARA QUÉ SIRVE', head), Paragraph('REGLA PRINCIPAL', head)]]
table_rows += [[Paragraph(a, bold), Paragraph(b, body), Paragraph(c, body)] for a,b,c in rows]
table = Table(table_rows, colWidths=[127, 183, A4[0]-72-310], repeatRows=1, hAlign='LEFT')
table.setStyle(TableStyle([
    ('BACKGROUND',(0,0),(-1,0),NAVY),
    ('ROWBACKGROUNDS',(0,1),(-1,-1),[colors.white, colors.HexColor('#F0F6F8')]),
    ('GRID',(0,0),(-1,-1),0.45,colors.HexColor('#CBD9DF')),
    ('VALIGN',(0,0),(-1,-1),'TOP'),
    ('LEFTPADDING',(0,0),(-1,-1),9), ('RIGHTPADDING',(0,0),(-1,-1),9),
    ('TOPPADDING',(0,0),(-1,-1),8), ('BOTTOMPADDING',(0,0),(-1,-1),8),
]))

story = [
    Paragraph('LOGIN WORLD', ParagraphStyle('brand',parent=bold,fontSize=10,leading=14,textColor=TEAL)),
    Spacer(1,7), Paragraph('Implementaciones realizadas', title),
    Spacer(1,8), Paragraph('Cuadro de mejoras de esta colaboración · 28 de octubre de 2026', sub),
    Spacer(1,17), table,
    Spacer(1,12), Paragraph('<b>Verificación:</b> 136 comprobaciones aprobadas: 75 de reglas y lógica, y 61 de integración con base temporal. Pantalla del resumen revisada con datos ficticios.',note),
    Spacer(1,6), Paragraph('<b>Lectura financiera:</b> el resultado aprobado y el neto directo son indicadores diferentes. El neto no equivale al saldo bancario disponible. Registrar un pago no ejecuta una transferencia.',note),
]

def footer(canvas, doc):
    canvas.setStrokeColor(colors.HexColor('#CBD9DF'))
    canvas.line(36,31,A4[0]-36,31)
    canvas.setFont('Helvetica',7)
    canvas.setFillColor(MUTED)
    canvas.drawString(36,19,'Sistema Loginworld | Resumen funcional de mejoras')
    canvas.drawRightString(A4[0]-36,19,str(doc.page))

doc = SimpleDocTemplate(str(OUTPUT),pagesize=A4,rightMargin=36,leftMargin=36,topMargin=30,bottomMargin=43,
                        title='Implementaciones realizadas - Sistema Loginworld',author='Sistema Loginworld')
doc.build(story,onFirstPage=footer,onLaterPages=footer)
pdf = PdfReader(str(OUTPUT))
assert len(pdf.pages) == 1, f'Se esperaba una página, se generaron {len(pdf.pages)}'
text = ' '.join(pdf.pages[0].extract_text().split())
for label in ['Gestión de servicios','Historial y auditoría','Cobros de clientes','Cuentas y pagos a proveedores','Resumen financiero por servicio','136']:
    assert label in text, f'Contenido faltante: {label}'
print(f'PDF validado: {len(pdf.pages)} página, {len(rows)} implementaciones. {OUTPUT}')
