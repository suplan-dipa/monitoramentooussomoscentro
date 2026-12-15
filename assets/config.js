// Configuração da fonte de dados do monitoramento.
// Os dados ficam na pasta do Google Drive abaixo, em três subpastas:
//   EMPREENDIMENTOS/  GeoJSON de cada empreendimento (alimenta o Mapa 3D)
//   INDICADORES/      INDICADORES_AAAA-MM.xlsx (indicadores do art. 3º da minuta do decreto)
//   BENEFICIOS/       BENEFICIOS_AAAA-MM.xlsx (benefícios urbanísticos e fiscais, UR, AGT, AER, Amis)
// A pasta é pública ("Qualquer pessoa com o link – Leitor"): as opções abaixo estão em PUBLICAR.md, seção 4.
//   apiKey  chave da Google Drive API, restrita ao domínio do site: lista e baixa tudo ao vivo (recomendado)
//   leitor  App da Web criado com ferramentas/leitor_drive.gs: idem, e serve também para pasta privada
//   listas  sem chave nem leitor: as planilhas são lidas ao vivo, mas arquivos novos só entram quando a lista é refeita
//           (ferramentas/listar_drive.py), porque o Google não deixa o navegador listar a pasta nem baixar GeoJSON
// Se o Drive não responder, o painel usa a cópia em dados_drive/.
window.OUS_CONFIG = {
  drive: {
    pasta: '1oF4pd3-PJO930m6zUQLEZEqhgDeFwi3f',
    listas: ['dados_drive/lista_drive.json'],
    leitor: '',
    apiKey: '',
    subpastas: { empreendimentos: 'EMPREENDIMENTOS', indicadores: 'INDICADORES', beneficios: 'BENEFICIOS' },
  },
  local: 'dados_drive/',
  // intervalo, em segundos, para procurar arquivos novos ou alterados com a página aberta
  atualizarSegundos: 60,
};
