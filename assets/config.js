// Configuração da fonte de dados do monitoramento.
// Os dados ficam na pasta do Google Drive abaixo, em três subpastas:
//   Empreendimentos/  GeoJSON de cada empreendimento (alimenta o Mapa 3D)
//   INDICADORES/      INDICADORES_AAAA-MM.xlsx (indicadores do art. 3º da minuta do decreto)
//   Benefícios/       BENEFICIOS_AAAA-MM.xlsx (benefícios urbanísticos e fiscais, UR, AGT, AER, Amis)
// Para o site ler direto do Drive: compartilhe a pasta como "Qualquer pessoa com o link – Leitor" e informe em apiKey
// uma chave de API do Google com a Google Drive API ativada (restrinja a chave ao domínio do site).
// Sem chave, ou se o Drive não responder, o site usa a cópia local em dados_drive/ (gerada por ferramentas/gerar_dados_drive.py).
window.OUS_CONFIG = {
  drive: {
    pasta: '1oF4pd3-PJO930m6zUQLEZEqhgDeFwi3f',
    apiKey: '',
    subpastas: { empreendimentos: 'EMPREENDIMENTOS', indicadores: 'INDICADORES', beneficios: 'BENEFICIOS' },
  },
  local: 'dados_drive/',
};
