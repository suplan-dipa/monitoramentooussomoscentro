# Monitoramento · OUS Somos Centro (protótipo)

Site estático do protótipo de monitoramento da Operação Urbana Simplificada Somos Centro (Lei nº 12.151/2026, Belo Horizonte).

- `index.html`: indicadores e metas do art. 3º da minuta do decreto, com linha de base de dez/2026 (planilhas mensais da subpasta INDICADORES).
- `beneficios.html`: benefícios fiscais e urbanísticos (UR, AGT, AER, Amis, ODC, IPTU/ITBI), das planilhas da subpasta Benefícios.
- `mapa.html`: mapa 3D com o relevo (MDT reconstruído), as edificações existentes e os empreendimentos (GeoJSON da subpasta
  Empreendimentos), com vista do observador (nível da rua, céu e horizonte 360°, trajetória do sol).

**Os dados são fictícios.** O site lê as planilhas direto da pasta pública do Google Drive. A relação de arquivos e os
GeoJSON vêm do ramo `dados-drive`, que o robô `.github/workflows/atualizar-dados.yml` atualiza quando a pasta muda.
Se o robô ou o Drive não responderem, o site usa a cópia em `dados_drive/`.

O mapa consulta em tempo real os serviços WMS/WFS da IDE BHGEO (bhmap.pbh.gov.br). Se eles estiverem fora do ar,
o mapa base, a hipsometria e as edificações não aparecem. Os envelopes enviados pelo usuário ficam só no navegador dele.

Publicado a partir de `publicar/` em 15/12/2026.
