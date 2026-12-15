// Acesso aos dados do monitoramento: pasta do Google Drive (pasta pública com lista pronta, App da Web ou API v3 com chave)
// ou cópia local dados_drive/.
// Com a página aberta, confere a pasta periodicamente e avisa quem usa OUSDados.aoMudar(subpasta, recarregar).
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

  const usaDrive = () => !!(C.drive.pasta && (C.drive.leitor || C.drive.apiKey || (C.drive.listas || []).length));
  const arqDrive = f => ({ nome: f.name, id: f.id, mime: f.mimeType, modificado: f.modifiedTime, copia: f.copia, origem: 'drive' });

  // App da Web (ferramentas/leitor_drive.gs): sem cabeçalhos extras, para não disparar a pré-verificação de CORS
  async function doLeitor(params = '') {
    const r = await fetch(C.drive.leitor + params, { cache: 'no-store' });
    if (!r.ok) throw new Error(`leitor do Drive respondeu ${r.status}`);
    const j = await r.json();
    if (j.erro) throw new Error(j.erro);
    return j;
  }

  // Lista pronta da pasta pública (ferramentas/listar_drive.py), feita pelo robô ou enviada junto com o site.
  // Ela pode estar alguns minutos atrasada: por isso os arquivos não ficam guardados no navegador (guardar: false).
  let listaDe = null, fonteLista = null;
  async function daLista() {
    let erro;
    // depois de ler a lista do robô, não volta para a do site, que é mais antiga
    for (const [i, url] of C.drive.listas.entries()) {
      if (fonteLista !== null && i > fonteLista) break;
      try {
        const r = await fetch(url, { cache: 'no-cache' });
        if (!r.ok) throw new Error(`lista de arquivos respondeu ${r.status}`);
        const j = await r.json();
        listaDe = j.verificado_em; fonteLista = i;
        const base = new URL(url, location.href);
        for (const f of Object.values(j.pastas).flat()) {
          if (f.copia) f.copia = `${new URL(f.copia, base)}?v=${encodeURIComponent(f.modifiedTime)}`;
        }
        return { pastas: j.pastas, guardar: false };
      } catch (e) { erro = e; }
    }
    throw erro;
  }

  async function doDrive() {
    const cat = {};
    if (C.drive.leitor || !C.drive.apiKey) {
      const { pastas, guardar = true } = C.drive.leitor ? await doLeitor() : await daLista();
      for (const [chave, nome] of Object.entries(C.drive.subpastas)) {
        const k = Object.keys(pastas).find(x => norm(x) === norm(nome));
        cat[chave] = (pastas[k] || []).map(f => ({ ...arqDrive(f), guardar }));
      }
      return cat;
    }
    const filhos = await listar(`'${C.drive.pasta}' in parents and trashed = false and mimeType = 'application/vnd.google-apps.folder'`);
    for (const [chave, nome] of Object.entries(C.drive.subpastas)) {
      const p = filhos.find(f => norm(f.name) === norm(nome));
      cat[chave] = [];
      if (!p) continue;
      const arqs = await listar(`'${p.id}' in parents and trashed = false`);
      cat[chave] = arqs.filter(f => f.mimeType !== 'application/vnd.google-apps.folder').map(arqDrive);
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
      cat[mapa[k] || k] = p.arquivos.map(a => ({ nome: a.nome, url: C.local + a.caminho.split('/').map(encodeURIComponent).join('/'), modificado: man.gerado_em, origem: 'local' }));
    }
    cat.geradoEm = man.gerado_em;
    return cat;
  }

  const link = C.drive.pasta ? `https://drive.google.com/drive/folders/${C.drive.pasta}` : null;
  const hora = () => new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  const dataHora = iso => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const fonteDrive = () => ({ tipo: 'drive', link, texto: 'Dados: pasta do Google Drive ' +
    (listaDe ? `(lista de arquivos de ${dataHora(listaDe)})` : `(verificada às ${hora()})`) });

  async function buscar() {
    let aviso = '';
    if (usaDrive()) {
      try { const cat = await doDrive(); fonte = fonteDrive(); return cat; }
      catch (e) { console.warn('Drive indisponível, usando a cópia local:', e); aviso = 'Drive indisponível – '; }
    }
    const cat = await doLocal();
    fonte = { tipo: 'local', link, texto: aviso + 'Dados: cópia local da pasta do Drive' +
      (cat.geradoEm ? ` (gerada em ${new Date(cat.geradoEm).toLocaleDateString('pt-BR')})` : '') };
    return cat;
  }
  function catalogo() {
    if (!promessa) { promessa = buscar(); promessa.catch(() => { promessa = null; }); }
    return promessa;
  }

  // ---------- atualização automática ----------
  // Confere a pasta a cada C.atualizarSegundos (só com a página visível) e ao voltar para a página.
  // cb é chamado quando algum arquivo da subpasta foi incluído, alterado ou removido.
  const assinatura = arqs => (arqs || []).map(a => `${a.id || a.url}|${a.nome}|${a.modificado || ''}`).sort().join('\n');
  const ouvintes = [];
  let verificando = false, ultima = 0, iniciado = false;
  async function verificar() {
    if (verificando || document.hidden) return;
    verificando = true; ultima = Date.now();
    try {
      const antes = await catalogo();
      let novo;
      if (usaDrive()) {
        // falha passageira: mantém o que está na tela em vez de voltar para a cópia local
        try { novo = await doDrive(); fonte = fonteDrive(); } catch (e) { console.warn('Drive não respondeu à verificação:', e); return; }
      } else novo = await doLocal();
      promessa = Promise.resolve(novo);
      for (const o of ouvintes) {
        const mudou = assinatura(antes[o.chave]) !== assinatura(novo[o.chave]);
        if (!mudou && !o.pendente) { o.semMudanca && o.semMudanca(); continue; }
        const velhos = new Set((antes[o.chave] || []).map(a => a.nome));
        const incluidos = (novo[o.chave] || []).filter(a => !velhos.has(a.nome)).map(a => a.nome);
        // se a recarga falhar, tenta de novo na próxima verificação
        try { o.pendente = true; await o.cb(); o.pendente = false; avisar(incluidos); } catch (e) { console.warn('Falha ao recarregar:', e); }
      }
    } catch (e) { console.warn('Falha ao verificar a pasta de dados:', e); } finally { verificando = false; }
  }
  function aoMudar(chave, cb, semMudanca) {
    ouvintes.push({ chave, cb, semMudanca });
    if (iniciado) return;
    iniciado = true;
    const seg = Math.max(15, C.atualizarSegundos || 60);
    ultima = Date.now();
    setInterval(verificar, seg * 1000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - ultima > 15000) verificar(); });
  }
  function avisar(incluidos) {
    let t = document.getElementById('aviso-atualizacao');
    if (!t) { t = document.createElement('div'); t.id = 'aviso-atualizacao'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = incluidos.length ? `Painel atualizado: ${incluidos.length === 1 ? incluidos[0] : incluidos.length + ' arquivos novos'}`
      : 'Painel atualizado com as alterações da pasta';
    t.classList.add('on');
    clearTimeout(avisar.t); avisar.t = setTimeout(() => t.classList.remove('on'), 8000);
  }

  // ---------- download ----------
  // Arquivos do Drive ficam guardados no navegador por id + data de modificação: só o que mudou é baixado de novo.
  let ativos = 0; const fila = [];
  async function comLimite(fn) {
    if (ativos >= 6) await new Promise(ok => fila.push(ok)); else ativos++;
    try { return await fn(); } finally { const prox = fila.shift(); if (prox) prox(); else ativos--; }
  }
  async function baixarDrive(arq) {
    if (C.drive.leitor) {
      const { base64 } = await doLeitor(`?id=${encodeURIComponent(arq.id)}`);
      return new Response(Uint8Array.from(atob(base64), c => c.charCodeAt(0)));
    }
    if (!C.drive.apiKey) {
      const daCopia = async () => {
        const r = await fetch(arq.copia);
        if (!r.ok) throw new Error(`${arq.nome}: a cópia do robô respondeu ${r.status}`);
        return r;
      };
      // sem chave, o Google só entrega planilhas a páginas de outros sites; GeoJSON vem da cópia do robô
      if (!/\.xlsx$/i.test(arq.nome) && arq.mime !== 'application/vnd.google-apps.spreadsheet') {
        if (!arq.copia) throw new Error(`${arq.nome}: sem leitura direta do Drive`);
        return daCopia();
      }
      try {
        const r = await fetch(`https://docs.google.com/spreadsheets/d/${arq.id}/export?format=xlsx`, { cache: 'no-store', credentials: 'omit' });
        // com limite de acessos ou arquivo fechado, o Google responde uma página HTML no lugar do arquivo
        if (!r.ok || /text\/html/.test(r.headers.get('Content-Type') || '')) throw new Error(`${arq.nome}: o Drive não entregou o arquivo (${r.status})`);
        return r;
      } catch (e) {
        if (!arq.copia) throw e;
        return daCopia();
      }
    }
    const r = await fetch(arq.mime === 'application/vnd.google-apps.spreadsheet'
      ? `${API}/${arq.id}/export?mimeType=${encodeURIComponent(XLSX_MIME)}&key=${C.drive.apiKey}`
      : `${API}/${arq.id}?alt=media&supportsAllDrives=true&key=${C.drive.apiKey}`, { cache: 'no-store' });
    if (!r.ok) throw new Error(`${arq.nome}: ${r.status}`);
    return r;
  }
  async function baixar(arq) {
    if (arq.origem !== 'drive') {
      const r = await fetch(arq.url, { cache: 'no-cache' });
      if (!r.ok) throw new Error(`${arq.nome}: ${r.status}`);
      return r;
    }
    const pegar = () => comLimite(() => baixarDrive(arq).catch(() => baixarDrive(arq)));  // uma nova tentativa
    if (arq.guardar === false) return pegar();
    let cofre = null;
    const base = new URL(`__ous_drive/${arq.id}`, location.href).href, chave = `${base}?v=${encodeURIComponent(arq.modificado)}`;
    try { cofre = await caches.open('ous-drive'); const r = await cofre.match(chave); if (r) return r; } catch (e) { /* sem Cache API */ }
    const r = await pegar();
    if (cofre) {
      try { await cofre.delete(base, { ignoreSearch: true }); await cofre.put(chave, new Response(await r.clone().blob())); } catch (e) { /* sem espaço */ }
    }
    return r;
  }
  // Se o Drive negar um arquivo, usa a cópia de mesmo nome que vai junto com o site e informa isso na linha da fonte.
  const reserva = new Set();
  async function obter(arq) {
    try { const r = await baixar(arq); reserva.delete(arq.nome); return r; }
    catch (e) {
      const copia = arq.origem === 'drive' && Object.values(await doLocal().catch(() => ({}))).flat().find(a => a && a.nome === arq.nome);
      if (!copia) throw e;
      console.warn('Usando a cópia do site:', e);
      const r = await baixar(copia); reserva.add(arq.nome); return r;
    }
  }
  const fonteAtual = () => !reserva.size ? fonte : { ...fonte, texto: `${fonte.texto} · ${reserva.size} arquivo(s) lido(s) da cópia do site` };
  const json = async arq => (await obter(arq)).json();
  async function planilha(arq) {
    if (typeof XLSX === 'undefined') throw new Error('Biblioteca de planilhas (SheetJS) não carregada');
    return XLSX.read(await (await obter(arq)).arrayBuffer(), { type: 'array', cellDates: true });
  }
  function linhas(wb, aba) {
    const ws = wb.Sheets[aba];
    return ws ? XLSX.utils.sheet_to_json(ws, { defval: null }) : [];
  }
  const mesDe = nome => { const m = /(\d{4})-(\d{2})/.exec(nome || ''); return m ? `${m[1]}-${m[2]}` : null; };
  const rotuloMes = m => { const [a, mm] = m.split('-'); return `${MESES[+mm - 1]}/${a}`; };
  // arquivos mensais de uma subpasta, em ordem cronológica; com dois arquivos do mesmo mês, vale o modificado por último
  async function mensais(chave) {
    const cat = await catalogo(), porMes = {};
    for (const a of cat[chave] || []) {
      const mes = mesDe(a.nome);
      if (!mes || !(/\.xlsx$/i.test(a.nome) || a.mime === 'application/vnd.google-apps.spreadsheet')) continue;
      if (!porMes[mes] || String(a.modificado) > String(porMes[mes].modificado)) porMes[mes] = { ...a, mes };
    }
    return Object.values(porMes).sort((a, b) => a.mes.localeCompare(b.mes));
  }
  // Lê as planilhas mensais. Uma planilha ilegível não derruba o painel: sai da lista e volta em falhas.
  async function carregarMeses(chave, ler, obrigatoria) {
    const arqs = await mensais(chave);
    const res = await Promise.allSettled(arqs.map(async a => {
      const wb = await planilha(a);
      if (!linhas(wb, obrigatoria).length) throw new Error(`aba ${obrigatoria} ausente ou vazia`);
      return ler(wb);
    }));
    const out = { arqs: [], dados: {}, falhas: [] };
    res.forEach((r, i) => {
      if (r.status === 'fulfilled') { out.arqs.push(arqs[i]); out.dados[arqs[i].mes] = r.value; }
      else { console.warn(arqs[i].nome, r.reason); out.falhas.push(arqs[i].nome); }
    });
    return out;
  }

  window.OUSDados = { catalogo, json, planilha, linhas, mesDe, rotuloMes, mensais, carregarMeses, aoMudar, fonte: fonteAtual };
})();
