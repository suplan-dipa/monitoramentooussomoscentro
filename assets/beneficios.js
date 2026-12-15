// Aba Benefícios: lê as planilhas mensais BENEFICIOS_AAAA-MM.xlsx (subpasta Benefícios) via OUSDados.
const D = window.OUSDados;
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const nf = (v, d = 0) => v == null || v === '' || isNaN(+v) ? '—' : (+v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const rs = v => v == null || isNaN(+v) ? '—' : (+v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const rsCompacto = v => {
  if (v == null || isNaN(+v)) return '—';
  const a = Math.abs(v);
  return a >= 1e6 ? `R$ ${nf(v / 1e6, 2)} mi` : a >= 1e3 ? `R$ ${nf(v / 1e3, 1)} mil` : rs(v);
};
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const linkProc = p => p && p !== '—' ? `<a href="mapa.html#${encodeURIComponent(p)}" title="Ver no Mapa 3D">${esc(p)}</a>` : esc(p);

const st = { arquivos: [], dados: {}, falhas: [], i: 0, modo: 'acc', charts: {} };

function fmtCelula(h, v) {
  if (v == null || v === '') return '—';
  if (v instanceof Date) return v.toLocaleDateString('pt-BR');
  if (typeof v !== 'number') return esc(v);
  if (/R\$/.test(h)) return rs(v);
  if (/^%|Superação|Limite/.test(h)) return nf(v * 100, 1) + '%';
  if (/m²|UR |^UR|AGT|AER|Saldo/.test(h)) return nf(v, 2);
  if (/ITBI/.test(h)) return rs(v);
  if (/FR|CAmax/.test(h)) return nf(v, 2);
  return nf(v, Number.isInteger(v) ? 0 : 2);
}
function tabela(id, linhas, colunas, total) {
  const el = document.getElementById(id);
  if (!linhas.length) { el.innerHTML = '<tbody><tr><td style="text-align:left;color:var(--text-muted)">Nenhum registro até o mês selecionado.</td></tr></tbody>'; return; }
  const cols = colunas || Object.keys(linhas[0]);
  const td = (h, v) => `<td${typeof v === 'number' ? '' : ' class="txt"'}>${/^Processo/.test(h) ? linkProc(v) : fmtCelula(h, v)}</td>`;
  let html = `<thead><tr>${cols.map(h => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>` +
    linhas.map(r => `<tr>${cols.map(h => td(h, r[h])).join('')}</tr>`).join('') + '</tbody>';
  if (total) {
    html += `<tfoot><tr>${cols.map((h, j) => j === 0 ? '<td class="txt"><b>Total</b></td>' :
      total.includes(h) ? `<td><b>${fmtCelula(h, linhas.reduce((s, r) => s + (+r[h] || 0), 0))}</b></td>` : '<td></td>').join('')}</tr></tfoot>`;
  }
  el.innerHTML = html;
}

function resumoDe(i) {
  const o = {};
  for (const r of st.dados[st.arquivos[i].mes]?.Resumo || []) o[r.Chave] = r;
  return o;
}
function valor(r, modo) { return r ? (modo === 'mes' ? r['No mês'] : r['Acumulado']) : null; }

function kpis(id, itens) {
  const R = resumoDe(st.i), RA = st.i ? resumoDe(st.i - 1) : {};
  document.getElementById(id).innerHTML = itens.map(([chave, rot, fmt, nota]) => {
    const r = R[chave];
    const soAcum = r && r['No mês'] == null;
    const v = valor(r, soAcum ? 'acc' : st.modo);
    const ant = RA[chave] ? RA[chave]['Acumulado'] : null;
    const delta = st.modo === 'acc' && ant != null && r && r['Acumulado'] != null ? r['Acumulado'] - ant : null;
    return `<div class="kpi big"><div class="lbl">${rot}</div><div class="val">${fmt(v)}</div>
      <div class="sub">${soAcum ? 'posição no fim do mês' : st.modo === 'mes' ? 'no mês' : delta ? `${delta > 0 ? '+' : ''}${fmt(delta)} no mês` : 'acumulado'}${nota ? ' · ' + nota : ''}</div></div>`;
  }).join('');
}
const m2 = v => v == null ? '—' : `${nf(v, 0)} <small>m²</small>`;
const ur = v => v == null ? '—' : `${nf(v, 0)} <small>UR</small>`;
const pct = v => v == null ? '—' : `${nf(v * 100, 1)}<small>%</small>`;
const uh = v => v == null ? '—' : `${nf(v, 0)} <small>UH</small>`;
const num = v => v == null ? '—' : nf(v, 0);

function grafico(id, cfg) {
  if (st.charts[id]) st.charts[id].destroy();
  const muted = css('--text-muted');
  cfg.options = Object.assign({
    responsive: true, maintainAspectRatio: false, animation: false, interaction: { mode: 'index', intersect: false },
    plugins: { legend: { position: 'top', align: 'end', labels: { boxWidth: 12, boxHeight: 8, font: { size: 11 }, color: muted } } },
  }, cfg.options || {});
  st.charts[id] = new Chart(document.getElementById(id), cfg);
}
function serie(chave, campo = 'Acumulado') {
  return st.arquivos.map((a, i) => (resumoDe(i)[chave] || {})[campo] ?? null);
}

function render() {
  const a = st.arquivos[st.i], dd = st.dados[a.mes];
  document.getElementById('arquivo').textContent = a.nome;
  if (a.origem === 'drive') document.getElementById('arquivo').href = `https://drive.google.com/file/d/${a.id}/view`;
  else document.getElementById('arquivo').href = a.url;

  kpis('kpi-ur', [
    ['agt_total', 'Área gerada transferível total (AGT)', m2],
    ['agt_disponibilizada', 'AGT disponibilizada', m2],
    ['agt_transferida', 'Área gerada transferida', m2],
    ['aer_recebida', 'Área equivalente recebida (AER)', m2],
    ['ur_geradas', 'UR geradas', ur],
    ['ur_transferidas', 'UR transferidas e vinculadas', ur],
    ['ur_saldo', 'Saldo de UR disponível', ur],
    ['pct_vinculado', 'Estoque liberado vinculado a receptores', pct, 'gatilho de 80%'],
  ]);
  kpis('kpi-urb', [
    ['odc_isenta', 'ODC isenta (Anexo V)', rsCompacto],
    ['al_incentivos', 'Área líquida acrescida (AFP e fachada ativa)', m2],
    ['amis_valor', 'Amis', rsCompacto],
    ['amis_unidades', 'Amis em unidades residenciais', uh],
    ['n_tcu', 'Empreendimentos com TCU', num],
  ]);
  kpis('kpi-fis', [
    ['fiscal_concedido', 'Benefícios fiscais concedidos', rsCompacto],
    ['fiscal_suspenso', 'Créditos suspensos ou condicionados', rsCompacto, 'moratória e remissão'],
    ['recolhimento_fundo', 'Recolhimento ao Fundo na vinculação', rsCompacto],
  ]);

  const labels = st.arquivos.map(x => D.rotuloMes(x.mes));
  const corSel = (base, i) => i === st.i ? css('--series-1-strong') : base;
  grafico('ch-agt', { type: 'line', data: { labels, datasets: [
    { label: 'AGT total', data: serie('agt_total'), borderColor: '#104281', backgroundColor: '#104281', borderWidth: 2, pointRadius: 2 },
    { label: 'AGT disponibilizada', data: serie('agt_disponibilizada'), borderColor: '#2a78d6', backgroundColor: '#2a78d6', borderWidth: 2, pointRadius: 2 },
    { label: 'AGT transferida', data: serie('agt_transferida'), borderColor: '#d7191c', backgroundColor: '#d7191c', borderWidth: 2, pointRadius: 2 },
    { label: 'AER recebida', data: serie('aer_recebida'), borderColor: '#f28e2b', backgroundColor: '#f28e2b', borderWidth: 2, borderDash: [5, 3], pointRadius: 2 },
  ] }, options: { scales: { y: { beginAtZero: true, ticks: { callback: v => nf(v) } }, x: { grid: { display: false } } },
    plugins: { tooltip: { callbacks: { label: c => `${c.dataset.label}: ${nf(c.parsed.y, 0)} m²` } } } } });
  grafico('ch-fis', { type: 'bar', data: { labels, datasets: [
    { label: 'Concedidos no mês', data: serie('fiscal_concedido', 'No mês'), backgroundColor: labels.map((_, i) => corSel('#9ec5f4', i)), borderRadius: 4 },
  ] }, options: { plugins: { legend: { display: false }, tooltip: { callbacks: { label: c => rs(c.parsed.y) } } },
    scales: { y: { beginAtZero: true, ticks: { callback: v => rsCompacto(v) } }, x: { grid: { display: false } } } } });
  grafico('ch-fundo', { type: 'bar', data: { labels, datasets: [
    { label: 'Recolhimento 15% na vinculação de UR', data: serie('recolhimento_fundo'), backgroundColor: '#2a78d6', borderRadius: 3, stack: 'f' },
    { label: 'Amis (valor apurado)', data: serie('amis_valor'), backgroundColor: '#f28e2b', borderRadius: 3, stack: 'f' },
  ] }, options: { plugins: { tooltip: { callbacks: { label: c => `${c.dataset.label}: ${rs(c.parsed.y)}` } } },
    scales: { y: { stacked: true, beginAtZero: true, ticks: { callback: v => rsCompacto(v) } }, x: { stacked: true, grid: { display: false } } } } });

  // art. 4º
  const a4 = dd.UR_art4 || [];
  const pv = a4.find(r => /^%/.test(r['Descrição'] || ''));
  const barra = pv ? `<div class="meta-bar" title="Gatilho de 80% (art. 3º, § 2º, I)"><i style="width:${Math.min(100, pv.Valor * 100)}%"></i><b style="left:80%"></b></div>` : '';
  document.getElementById('art4').innerHTML = `<table class="kv">${a4.map(r => `<tr><td><span class="code">${esc(r.Item)}</span> ${esc(r['Descrição'])}
    ${r['Observação'] ? `<div class="obs">${esc(r['Observação'])}</div>` : ''}</td>
    <td>${typeof r.Valor === 'number' ? (/^%/.test(r['Descrição']) ? nf(r.Valor * 100, 1) + '%' : nf(r.Valor, 2)) : esc(r.Valor)}</td></tr>`).join('')}</table>${barra}`;

  tabela('tb-ger', dd.UR_Geradores || [], ['Processo', 'Empreendimento', 'Enquadramento', 'Subárea', 'Situação', 'Área total edificada ATE (m²)',
    'Área líquida AL (m²)', 'Área autoaplicada AAp (m²)', 'Fator de regeneração FR', 'AGT gerada (m²)', 'UR geradas', '% disponibilizado',
    'UR disponibilizadas', 'UR transferidas', 'AGT transferida (m²)', 'Saldo de UR disponível', 'AER nos receptores (m²)'],
    ['Área total edificada ATE (m²)', 'Área líquida AL (m²)', 'Área autoaplicada AAp (m²)', 'AGT gerada (m²)', 'UR geradas', 'UR disponibilizadas',
      'UR transferidas', 'AGT transferida (m²)', 'Saldo de UR disponível', 'AER nos receptores (m²)']);
  tabela('tb-tr', dd.Transferencias || [], ['Data da escritura', 'Data da vinculação', 'Processo gerador', 'Gerador', 'Processo receptor', 'Receptor',
    'UR transferidas', 'AGT equivalente no gerador (m²)', 'Área equivalente no receptor AER (m²)', 'Recolhimento ao Fundo (R$)'],
    ['UR transferidas', 'AGT equivalente no gerador (m²)', 'Área equivalente no receptor AER (m²)', 'Recolhimento ao Fundo (R$)']);
  tabela('tb-rec', dd.Receptores || [], ['Processo', 'Empreendimento', 'Localização', 'Zona', 'Situação', 'CAmax × AT (m²)', 'UR previstas no projeto',
    'AER prevista (m²)', 'UR vinculadas', 'Área equivalente recebida AER (m²)', 'Superação do CAmax', 'Limite de superação', 'Recolhimento ao Fundo (R$)'],
    ['UR previstas no projeto', 'AER prevista (m²)', 'UR vinculadas', 'Área equivalente recebida AER (m²)', 'Recolhimento ao Fundo (R$)']);
  const valCol = st.modo === 'mes' ? 'Valor no mês (R$)' : 'Valor acumulado (R$)';
  tabela('tb-urb', dd.Beneficios_Urbanisticos || [], ['Processo', 'Empreendimento', 'Subárea', 'Benefício', 'Fundamento', 'Condição / parâmetro',
    'Quantidade (m²)', valCol], [valCol]);
  tabela('tb-amis', dd.Amis || [], ['Processo', 'Empreendimento', 'Modalidade', 'ITBI do terreno (R$/m²)', 'Área do lote (m²)', 'Valor do Amis (R$)',
    'Unidades residenciais', 'Situação'], ['Valor do Amis (R$)', 'Unidades residenciais']);
  tabela('tb-fis', dd.Beneficios_Fiscais || [], ['Processo', 'Empreendimento', 'Benefício', 'Fundamento', 'Situação', valCol], [valCol]);
}

const ABAS = ['Resumo', 'UR_Geradores', 'Transferencias', 'Receptores', 'Amis', 'Beneficios_Urbanisticos', 'Beneficios_Fiscais', 'UR_art4'];
function mostrarFonte() {
  const f = D.fonte();
  document.getElementById('fonte').innerHTML = (f.link ? `<a href="${f.link}" target="_blank" rel="noopener">${esc(f.texto)}</a>` : esc(f.texto)) +
    (st.falhas.length ? ` · <span class="status warning">não lida: ${esc(st.falhas.join(', '))}</span>` : '');
}
async function carregar() {
  const r = await D.carregarMeses('beneficios', wb => Object.fromEntries(ABAS.map(n => [n, D.linhas(wb, n)])), 'Resumo');
  if (!r.arqs.length) throw new Error('nenhuma planilha BENEFICIOS_AAAA-MM legível na subpasta Benefícios');
  // quem estava no último mês passa para o novo último; quem escolheu outro mês continua nele
  const atual = st.arquivos.length && st.i < st.arquivos.length - 1 ? r.arqs.findIndex(a => a.mes === st.arquivos[st.i].mes) : -1;
  st.arquivos = r.arqs; st.dados = r.dados; st.falhas = r.falhas;
  st.i = atual >= 0 ? atual : st.arquivos.length - 1;
  const sel = document.getElementById('mes');
  sel.innerHTML = st.arquivos.map((a, i) => `<option value="${i}">${D.rotuloMes(a.mes)}</option>`).join('');
  sel.value = st.i;
  sel.onchange = () => { st.i = +sel.value; render(); };
  mostrarFonte(); render();
}
document.querySelectorAll('#modo button').forEach(b => b.onclick = () => {
  st.modo = b.dataset.m; document.querySelectorAll('#modo button').forEach(x => x.classList.toggle('on', x === b));
  if (st.arquivos.length) render();
});
carregar().catch(e => {
  console.error(e);
  document.getElementById('fonte').innerHTML = `<span class="status critical">Não foi possível carregar as planilhas: ${esc(e.message)}</span>`;
}).finally(() => D.aoMudar('beneficios', carregar, () => { if (st.arquivos.length) mostrarFonte(); }));
