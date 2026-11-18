"""Comparación dirigida con reglas publicadas. No sustituye al XSD/XSL ni a una CDR."""
import json
import re
from pathlib import Path
from lxml import etree

root = Path(__file__).resolve().parent
ns = {
    'inv': 'urn:oasis:names:specification:ubl:schema:xsd:Invoice-2',
    'gre': 'urn:oasis:names:specification:ubl:schema:xsd:DespatchAdvice-2',
    'cac': 'urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2',
    'cbc': 'urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2',
}
invoice = etree.parse(str(root / 'factura-fixture-NO-ENVIAR.xml'))
guide = etree.parse(str(root / 'gre-fixture-NO-ENVIAR.xml'))
checks = []

def check(document, description, expression, source, cell, code, expected=None, pattern=None):
    values = document.xpath(expression, namespaces=ns)
    texts = [str(value.text if isinstance(value, etree._Element) else value) for value in values]
    ok = bool(texts) and all(text and text != 'None' for text in texts)
    if expected is not None:
        ok = ok and texts == [expected]
    if pattern:
        ok = ok and all(re.fullmatch(pattern, text) is not None for text in texts)
    checks.append(dict(description=description, xpath=expression, actual=texts, passed=ok, source=source, cell=cell, potential_sunat_code=code))

cpe = 'fuentes/reglas-cpe-2026-08-26.xlsx'
gre = 'fuentes/reglas-gre-2026-09-25.xlsx'
check(invoice, 'Tipo de operación en InvoiceTypeCode/listID', '/inv:Invoice/cbc:InvoiceTypeCode/@listID', cpe, 'Factura2_0!H435:M435', '3205')
check(invoice, 'Identificación del emisor en PartyIdentification', '/inv:Invoice/cac:AccountingSupplierParty/cac:Party/cac:PartyIdentification/cbc:ID/@schemeID', cpe, 'Factura2_0!H43:M43', '1008', expected='6')
check(invoice, 'Identificación del receptor en PartyIdentification', '/inv:Invoice/cac:AccountingCustomerParty/cac:Party/cac:PartyIdentification/cbc:ID/@schemeID', cpe, 'Factura2_0!H96:M96', '2015', expected='6')
check(invoice, 'Código local en dirección de PartyLegalEntity', '/inv:Invoice/cac:AccountingSupplierParty/cac:Party/cac:PartyLegalEntity/cac:RegistrationAddress/cbc:AddressTypeCode', cpe, 'Factura2_0!H80:M80', '3030', expected='0000')
check(invoice, 'Indicador PaymentTerms de detracción', '/inv:Invoice/cac:PaymentTerms/cbc:ID[text()="Detraccion"]', cpe, 'Factura2_0!H539:M539', '3127')
check(invoice, 'Código BBSS de detracción', '/inv:Invoice/cac:PaymentTerms[cbc:ID="Detraccion"]/cbc:PaymentMeansID', cpe, 'Factura2_0!H541:M545', '3127', expected='027')
check(invoice, 'Indicador PaymentMeans de detracción', '/inv:Invoice/cac:PaymentMeans/cbc:ID[text()="Detraccion"]', cpe, 'Factura2_0!H549:M549', '3034')
check(guide, 'RUC emisor GRE coincide con RUC del nombre de envío', '/gre:DespatchAdvice/cac:DespatchSupplierParty/cac:Party/cac:PartyIdentification/cbc:ID', gre, 'Guía-Transportista2_0!H31:L31', '1034', expected='20613059548')
check(guide, 'RUC emisor del documento relacionado', '/gre:DespatchAdvice/cac:AdditionalDocumentReference/cac:IssuerParty/cac:PartyIdentification/cbc:ID', gre, 'Guía-Transportista2_0!H82:L82', '3380')
check(guide, 'Tipo de documento del emisor relacionado', '/gre:DespatchAdvice/cac:AdditionalDocumentReference/cac:IssuerParty/cac:PartyIdentification/cbc:ID/@schemeID', gre, 'Guía-Transportista2_0!H86:L86', '3382', expected='6')
check(guide, 'Documento del remitente en DespatchParty', '/gre:DespatchAdvice/cac:Shipment/cac:Delivery/cac:Despatch/cac:DespatchParty/cac:PartyIdentification/cbc:ID', gre, 'Guía-Transportista2_0!H96:L96', '3383')
check(guide, 'Tipo de documento del remitente en DespatchParty', '/gre:DespatchAdvice/cac:Shipment/cac:Delivery/cac:Despatch/cac:DespatchParty/cac:PartyIdentification/cbc:ID/@schemeID', gre, 'Guía-Transportista2_0!H91:L91', '2541')
check(guide, 'Hora GRE hh:mm:ss', '/gre:DespatchAdvice/cbc:IssueTime', gre, 'Guía-Transportista2_0!F17:L18', '3438', pattern=r'\d{2}:\d{2}:\d{2}')

result = dict(method='Comprobación local dirigida sobre fixtures sin firma; no es una respuesta emitida por SUNAT ni validación completa XSD/XSL. Las comprobaciones de detracción consideran la intención del fixture, aunque falte listID.', checks=checks, failed=sum(not item['passed'] for item in checks))
(root / 'comparacion-reglas.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps({'checked': len(checks), 'failed': result['failed'], 'codes': [item['potential_sunat_code'] for item in checks if not item['passed']]}, ensure_ascii=False))
