# Monitoramento · OUS Somos Centro (protótipo)

Site estático do protótipo de monitoramento da Operação Urbana Simplificada Somos Centro (Lei nº 12.151/2026, Belo Horizonte).

- `index.html`: indicadores e metas do art. 3º da minuta do decreto, com linha de base de dez/2026 (planilhas mensais da subpasta INDICADORES).
- `beneficios.html`: benefícios fiscais e urbanísticos (UR, AGT, AER, Amis, ODC, IPTU/ITBI), das planilhas da subpasta Benefícios.
- `mapa.html`: mapa 3D com o relevo (MDT reconstruído), as edificações existentes e os empreendimentos (GeoJSON da subpasta
  Empreendimentos), com vista do observador (nível da rua, céu e horizonte 360°, trajetória do sol).

**Os dados são fictícios.** O site lê as planilhas direto da pasta pública do Google Drive. Sem `apiKey` ou `leitor` em
`assets/config.js`, a relação de arquivos vem de `dados_drive/lista_drive.json` (`ferramentas/listar_drive.py`) e os GeoJSON, da cópia em `dados_drive/`.

O mapa consulta em tempo real os serviços WMS/WFS da IDE BHGEO (bhmap.pbh.gov.br). Se eles estiverem fora do ar,
o mapa base, a hipsometria e as edificações não aparecem. Os envelopes enviados pelo usuário ficam só no navegador dele.

Publicado a partir de `publicar/` em 15/12/2026.
