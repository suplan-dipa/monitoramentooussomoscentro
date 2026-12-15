// Indicadores e metas do art. 3º da minuta do decreto — planilhas mensais INDICADORES_AAAA-MM.xlsx (subpasta INDICADORES).
(function () {
  const D = window.OUSDados;
  const el = document.getElementById('art3');
  if (!el || !D) return;
  const nf = (v, d = 0) => v == null || isNaN(+v) ? '—'
    : (Math.abs(+v) < 0.5 * 10 ** -d ? 0 : +v).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const dec = un => un === 'razão' ? 3 : un === 'km²' ? 3 : un === 'm²' ? 2 : 0;
  const fmtV = (v, un) => un && un.startsWith('%') ? nf(v * 100, 1) + '%' : nf(v, dec(un));
  const st = { arqs: [], linhas: {}, falhas: [], i: 0, charts: [] };

  function render() {
    const mes = st.arqs[st.i].mes, rows = st.linhas[mes] || [];
    el.querySelector('.art3-grid').innerHTML = rows.map((r, k) => {
      const un = r['Unidade'], v = r['Valor acumulado / posição'], mn = r['Meta mínima'], mx = r['Meta máxima'];
      const topo = mx || (un === 'razão' ? Math.max(mn * 1.25, v * 1.05) : mn);
      const p = x => Math.max(0, Math.min(100, x / topo * 100));
      const meta = mx ? `meta: ${fmtV(mn, un)} a ${fmtV(mx, un)}` : un === 'razão' ? `meta: superior a ${fmtV(mn, un)}` : `meta: ${fmtV(mn, un)} até 2046`;
      const ok = /atingida/i.test(r['Situação'] || '') && !/Abaixo/.test(r['Situação']);
      const var_ = r['Valor no mês'], base = r['Linha de base (dez/2026)'], dvb = r['Variação desde a linha de base'];
      const sinal = x => (x >= 0 ? '+' : '') + fmtV(x, un);
      return `<div class="card">
        <div class="card-head"><span class="code">${esc(r['Inciso'])}</span><h3>${esc(r['Indicador'])}</h3></div>
        <div><span class="val">${fmtV(v, un)}</span> <small>${esc(un.startsWith('%') ? 'da arrecadação' : un)}</small></div>
        <div class="metric">${var_ == null ? '' : `${sinal(var_)} no mês · `}${meta}</div>
        ${base == null ? '' : `<div class="metric">linha de base dez/2026: <b>${fmtV(base, un)}</b>${dvb == null ? '' : ` · ${sinal(dvb)} desde a linha de base`}</div>`}
        <div class="meta-bar"><i style="width:${p(v)}%"></i><b style="left:${p(mn)}%" title="meta mínima"></b>${mx ? `<b style="left:${p(mx)}%" title="meta máxima"></b>` : ''}
          <span style="left:${p(mn)}%">${mx ? 'mín.' : 'meta'}</span>${mx ? `<span style="left:${Math.min(96, p(mx))}%">máx.</span>` : ''}</div>
        <div class="spark"><canvas id="sp-${k}"></canvas></div>
        <div class="card-foot"><span class="status ${ok ? 'good' : /Abaixo/.test(r['Situação']) ? 'warning' : ''}">${esc(r['Situação'])}</span>
          <span title="${esc(r['Fonte'])}">${esc((r['Fonte'] || '').split(' – ')[0])}</span></div></div>`;
    }).join('');
    const tb = document.getElementById('tb-art3');
    if (tb) tb.innerHTML = `<thead><tr><th>Inciso</th><th>Indicador</th><th>Unidade</th><th>Linha de base (dez/2026)</th>
      <th>Posição em ${esc(D.rotuloMes(mes))}</th><th>No mês</th><th>Desde a linha de base</th><th>Meta mínima</th><th>Meta máxima</th><th>% da meta mín.</th><th>Situação</th></tr></thead><tbody>` +
      rows.map(r => { const un = r['Unidade'];
        return `<tr><td>${esc(r['Inciso'])}</td><td class="txt">${esc(r['Indicador'])}</td><td class="txt">${esc(un)}</td>
        <td>${fmtV(r['Linha de base (dez/2026)'], un)}</td><td><b>${fmtV(r['Valor acumulado / posição'], un)}</b></td><td>${fmtV(r['Valor no mês'], un)}</td>
        <td>${fmtV(r['Variação desde a linha de base'], un)}</td><td>${fmtV(r['Meta mínima'], un)}</td><td>${r['Meta máxima'] == null ? '—' : fmtV(r['Meta máxima'], un)}</td>
        <td>${r['% da meta mínima'] == null ? '—' : nf(r['% da meta mínima'] * 100, 1) + '%'}</td><td class="txt">${esc(r['Situação'])}</td></tr>`; }).join('') + '</tbody>';
    st.charts.forEach(c => c.destroy()); st.charts = [];
    rows.forEach((r, k) => {
      // série começa na linha de base (dez/2026)
      const serie = [r['Linha de base (dez/2026)'] ?? null, ...st.arqs.map(a => ((st.linhas[a.mes] || []).find(x => x['Inciso'] === r['Inciso']) || {})['Valor acumulado / posição'] ?? null)];
      const rot = ['dez/2026 (linha de base)', ...st.arqs.map(a => D.rotuloMes(a.mes))];
      st.charts.push(new Chart(document.getElementById('sp-' + k), {
        type: 'line', data: { labels: rot, datasets: [{ data: serie, borderColor: '#2a78d6', borderWidth: 1.5,
          pointRadius: serie.map((_, i) => i === st.i + 1 ? 3 : i === 0 ? 2 : 0), pointBackgroundColor: serie.map((_, i) => i === 0 ? '#9aa4b2' : '#104281'), tension: 0 }] },
        options: { responsive: true, maintainAspectRatio: false, animation: false, plugins: { legend: { display: false },
          tooltip: { callbacks: { label: c => fmtV(c.parsed.y, r['Unidade']) } } }, scales: { x: { display: false }, y: { display: false } } },
      }));
    });
  }

  function mostrarFonte() {
    const f = D.fonte();
    el.querySelector('.fonte').innerHTML = (f.link ? `<a href="${f.link}" target="_blank" rel="noopener">${esc(f.texto)}</a>` : esc(f.texto)) +
      ' · subpasta INDICADORES' + (st.falhas.length ? ` · <span class="status warning">não lida: ${esc(st.falhas.join(', '))}</span>` : '');
  }
  async function carregar() {
    const r = await D.carregarMeses('indicadores', wb => D.linhas(wb, 'Indicadores_art3'), 'Indicadores_art3');
    if (!r.arqs.length) throw new Error('nenhuma planilha INDICADORES_AAAA-MM legível na subpasta INDICADORES');
    // quem estava no último mês passa para o novo último; quem escolheu outro mês continua nele
    const atual = st.arqs.length && st.i < st.arqs.length - 1 ? r.arqs.findIndex(a => a.mes === st.arqs[st.i].mes) : -1;
    st.arqs = r.arqs; st.linhas = r.dados; st.falhas = r.falhas;
    st.i = atual >= 0 ? atual : st.arqs.length - 1;
    const sel = el.querySelector('#mes-art3');
    sel.innerHTML = st.arqs.map((a, i) => `<option value="${i}">${D.rotuloMes(a.mes)}</option>`).join('');
    sel.value = st.i; sel.onchange = () => { st.i = +sel.value; render(); };
    mostrarFonte(); render();
  }
  carregar().catch(e => {
    console.error(e);
    el.querySelector('.art3-grid').innerHTML = `<div class="status critical">Não foi possível carregar as planilhas de indicadores: ${esc(e.message)}</div>`;
  }).finally(() => D.aoMudar('indicadores', carregar, () => { if (st.arqs.length) mostrarFonte(); }));
})();
