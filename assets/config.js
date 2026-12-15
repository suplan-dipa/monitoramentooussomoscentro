// Configuração da fonte de dados do monitoramento.
// Os dados ficam na pasta do Google Drive abaixo, em três subpastas:
//   EMPREENDIMENTOS/  GeoJSON de cada empreendimento (alimenta o Mapa 3D)
//   INDICADORES/      INDICADORES_AAAA-MM.xlsx (indicadores do art. 3º da minuta do decreto)
//   BENEFICIOS/       BENEFICIOS_AAAA-MM.xlsx (benefícios urbanísticos e fiscais, UR, AGT, AER, Amis)
// A pasta é pública ("Qualquer pessoa com o link – Leitor"): as opções abaixo estão em PUBLICAR.md, seção 4.
//   listas  lista de arquivos feita pelo robô do GitHub (.github/workflows/atualizar-dados.yml), que confere a pasta a cada
//           5 dias ou quando acionado em Actions; se ela não responder, vale a que foi junto com o site. As planilhas são lidas ao vivo do Drive e os
//           GeoJSON, da cópia do robô, porque o Google não deixa outros sites listarem a pasta nem baixarem GeoJSON
//   apiKey  chave da Google Drive API, restrita ao domínio do site: lista e baixa tudo ao vivo, sem o robô
//   leitor  App da Web criado com ferramentas/leitor_drive.gs: idem, e serve também para pasta privada
// Se o Drive não responder, o painel usa a cópia em dados_drive/.
window.OUS_CONFIG = {
  drive: {
    pasta: '1oF4pd3-PJO930m6zUQLEZEqhgDeFwi3f',
    listas: [
      'https://raw.githubusercontent.com/suplan-dipa/monitoramentooussomoscentro/dados-drive/lista_drive.json',
      'dados_drive/lista_drive.json',
    ],
    leitor: '',
    apiKey: '',
    subpastas: { empreendimentos: 'EMPREENDIMENTOS', indicadores: 'INDICADORES', beneficios: 'BENEFICIOS' },
  },
  local: 'dados_drive/',
  // intervalo, em segundos, para procurar arquivos novos ou alterados com a página aberta
  atualizarSegundos: 60,
};
