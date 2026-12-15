// Acesso aos dados do monitoramento: pasta do Google Drive (API v3 com chave) ou cópia local dados_drive/.
// Expõe window.OUSDados = { catalogo, json, planilha, linhas, mesDe, rotuloMes, fonte }.
(function () {
  const C = window.OUS_CONFIG || { drive: {}, local: 'dados_drive/' };
  const API = 'https://www.googleapis.com/drive/v3/files';
  const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  let promessa = null, fonte = { tipo: 'carregando', texto: 'Carregando dados…' };

  async function listar(q) {
    const out = []; let token = '';
    do {
      const u = `${API}?q=${encodeURIComponent(q)}&fields=nextPageToken,files(id,name,mimeType,modifiedTime)` +
        `&pageSize=1000&supportsAllDrives=true&includeItemsFromAllDrives=true&key=${C.drive.apiKey}` + (token ? `&pageToken=${token}` : '');
      const r = await fetch(u);
      if (!r.ok) throw new Error(`Drive respondeu ${r.status}`);
      const j = await r.json(); out.push(...(j.files || [])); token = j.nextPageToken;
    } while (token);
    return out;
  }

  async function doDrive() {
    const filhos = await listar(`'${C.drive.pasta}' in parents and trashed = false and mimeType = 'application/vnd.google-apps.folder'`);
    const cat = {};
    for (const [chave, nome] of Object.entries(C.drive.subpastas)) {
      const p = filhos.find(f => norm(f.name) === norm(nome));
      cat[chave] = [];
      if (!p) continue;
      const arqs = await listar(`'${p.id}' in parents and trashed = false`);
      cat[chave] = arqs.filter(f => f.mimeType !== 'application/vnd.google-apps.folder')
        .map(f => ({ nome: f.name, id: f.id, mime: f.mimeType, modificado: f.modifiedTime, origem: 'drive' }));
    }
    return cat;
  }

  async function doLocal() {
    const r = await fetch(C.local + 'manifest.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error('manifest.json não encontrado em ' + C.local);
    const man = await r.json();
    const mapa = { emp: 'empreendimentos', ind: 'indicadores', ben: 'beneficios' };
    const cat = {};
    for (const [k, p] of Object.entries(man.pastas)) {
      cat[mapa[k] || k] = p.arquivos.map(a => ({ nome: a.nome, url: C.local + a.caminho.split('/').map(encodeURIComponent).join('/'), origem: 'local' }));
    }
    cat.geradoEm = man.gerado_em;
    return cat;
  }

  function catalogo() {
    if (promessa) return promessa;
    promessa = (async () => {
      if (C.drive.apiKey && C.drive.pasta) {
        try {
          const cat = await doDrive();
          fonte = { tipo: 'drive', texto: 'Dados: pasta do Google Drive', link: `https://drive.google.com/drive/folders/${C.drive.pasta}` };
          return cat;
        } catch (e) { console.warn('Drive indisponível, usando a cópia local:', e); fonte = { tipo: 'aviso', texto: 'Drive indisponível – ' }; }
      }
      const cat = await doLocal();
      fonte = { tipo: 'local', texto: (fonte.tipo === 'aviso' ? fonte.texto : '') + 'Dados: cópia local da pasta do Drive' +
        (cat.geradoEm ? ` (gerada em ${new Date(cat.geradoEm).toLocaleDateString('pt-BR')})` : ''),
        link: C.drive.pasta ? `https://drive.google.com/drive/folders/${C.drive.pasta}` : null };
      return cat;
    })();
    return promessa;
  }

  async function baixar(arq) {
    let url = arq.url;
    if (arq.origem === 'drive') {
      url = arq.mime === 'application/vnd.google-apps.spreadsheet'
        ? `${API}/${arq.id}/export?mimeType=${encodeURIComponent(XLSX_MIME)}&key=${C.drive.apiKey}`
        : `${API}/${arq.id}?alt=media&supportsAllDrives=true&key=${C.drive.apiKey}`;
    }
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`${arq.nome}: ${r.status}`);
    return r;
  }
  const json = async arq => (await baixar(arq)).json();
  async function planilha(arq) {
    if (typeof XLSX === 'undefined') throw new Error('Biblioteca de planilhas (SheetJS) não carregada');
    return XLSX.read(await (await baixar(arq)).arrayBuffer(), { type: 'array', cellDates: true });
  }
  function linhas(wb, aba) {
    const ws = wb.Sheets[aba];
    return ws ? XLSX.utils.sheet_to_json(ws, { defval: null }) : [];
  }
  const mesDe = nome => { const m = /(\d{4})-(\d{2})/.exec(nome || ''); return m ? `${m[1]}-${m[2]}` : null; };
  const rotuloMes = m => { const [a, mm] = m.split('-'); return `${MESES[+mm - 1]}/${a}`; };
  // arquivos mensais de uma subpasta, em ordem cronológica
  async function mensais(chave) {
    const cat = await catalogo();
    return (cat[chave] || []).filter(a => /\.xlsx$/i.test(a.nome) || a.mime === 'application/vnd.google-apps.spreadsheet')
      .map(a => ({ ...a, mes: mesDe(a.nome) })).filter(a => a.mes).sort((a, b) => a.mes.localeCompare(b.mes));
  }

  window.OUSDados = { catalogo, json, planilha, linhas, mesDe, rotuloMes, mensais, fonte: () => fonte };
})();
