// ====== CONFIG ======
// "cortavel: true" = categoria onde o app sugere economizar
const CATEGORIAS = [
  { nome: 'Fixos', cortavel: false },
  { nome: 'Alimentação', cortavel: false },
  { nome: 'Carro', cortavel: false },
  { nome: 'Saúde', cortavel: false },
  { nome: 'Investimentos', cortavel: false },
  { nome: 'Lazer', cortavel: true },
  { nome: 'Streaming', cortavel: true },
  { nome: 'Shop', cortavel: true },
  { nome: 'Delivery', cortavel: true },
  { nome: 'Outros', cortavel: true },
];
const CHAVE = 'financas-dados';

// ====== ESTADO ======
let dados = JSON.parse(localStorage.getItem(CHAVE) || '{"entradas":[],"despesas":[]}');
const $ = id => document.getElementById(id);
const brl = v => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const salvar = () => localStorage.setItem(CHAVE, JSON.stringify(dados));
const hoje = new Date();
$('mes').value = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, '0')}`;
$('cat').innerHTML = CATEGORIAS.map(c => `<option>${c.nome}</option>`).join('');

const esc = s => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const doMes = lista => lista.filter(i => i.mes === $('mes').value);

// ====== AÇÕES ======
function adicionar(tipo, form, extra = {}) {
  const f = new FormData(form);
  dados[tipo].push({ id: Date.now(), mes: $('mes').value, desc: f.get('desc').trim(), valor: parseFloat(f.get('valor')), ...extra(f) });
  salvar(); form.reset(); render();
}
$('fEntrada').onsubmit = e => { e.preventDefault(); adicionar('entradas', e.target, () => ({})); };
$('fDespesa').onsubmit = e => { e.preventDefault(); adicionar('despesas', e.target, f => ({ cat: f.get('cat') })); };

function remover(tipo, id) {
  dados[tipo] = dados[tipo].filter(i => i.id !== id);
  salvar(); render();
}

function mudarMes(delta) {
  const [a, m] = $('mes').value.split('-').map(Number);
  const d = new Date(a, m - 1 + delta, 1);
  $('mes').value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  render();
}
$('prev').onclick = () => mudarMes(-1);
$('next').onclick = () => mudarMes(1);
$('mes').onchange = render;

// ====== RENDER ======
function lista(el, itens, tipo) {
  el.innerHTML = itens.length ? itens.map(i => `
    <li><div>${esc(i.desc)}${i.cat ? `<small>${esc(i.cat)}</small>` : ''}</div>
    <div><strong>${brl(i.valor)}</strong>
    <button onclick="remover('${tipo}',${i.id})" aria-label="Remover">✕</button></div></li>`).join('')
    : '<p class="vazio">Nada por aqui ainda.</p>';
}

function render() {
  const ent = doMes(dados.entradas), des = doMes(dados.despesas);
  const tE = ent.reduce((s, i) => s + i.valor, 0);
  const tD = des.reduce((s, i) => s + i.valor, 0);
  const saldo = tE - tD;

  $('tEntradas').textContent = brl(tE);
  $('tDespesas').textContent = brl(tD);
  $('saldo').textContent = brl(saldo);
  $('saldo').className = saldo >= 0 ? 'verde' : 'vermelho';
  $('pct').textContent = tE ? `${((saldo / tE) * 100).toFixed(0)}% da renda do mês` : 'Adicione uma entrada para começar';

  lista($('lEntradas'), ent, 'entradas');
  lista($('lDespesas'), des, 'despesas');

  // por categoria
  const porCat = CATEGORIAS.map(c => ({ ...c, total: des.filter(d => d.cat === c.nome).reduce((s, d) => s + d.valor, 0) }))
    .filter(c => c.total > 0).sort((a, b) => b.total - a.total);
  $('categorias').innerHTML = porCat.length ? porCat.map(c => {
    const p = tD ? (c.total / tD) * 100 : 0;
    return `<div class="cat ${c.cortavel ? 'cortavel' : ''}">
      <div class="linha"><span>${c.nome}</span><span>${brl(c.total)} · ${p.toFixed(0)}%</span></div>
      <div class="barra"><i style="width:${p}%"></i></div></div>`;
  }).join('') : '<p class="vazio">Sem despesas neste mês.</p>';

  // dicas de economia
  const dicas = [];
  if (tE && saldo < 0) dicas.push(['alerta', `Você gastou ${brl(-saldo)} a mais do que ganhou neste mês.`]);
  const cortaveis = porCat.filter(c => c.cortavel);
  if (cortaveis.length) {
    const top = cortaveis[0];
    dicas.push(['', `Maior gasto flexível: <strong>${top.nome}</strong> (${brl(top.total)}). Reduzir 20% economiza ${brl(top.total * 0.2)}.`]);
    const totalCort = cortaveis.reduce((s, c) => s + c.total, 0);
    if (tD) dicas.push(['', `Gastos flexíveis somam ${brl(totalCort)} (${((totalCort / tD) * 100).toFixed(0)}% das despesas).`]);
  }
  if (tE) {
    const inv = porCat.find(c => c.nome === 'Investimentos');
    if (!inv || inv.total / tE < 0.1) dicas.push(['', 'Você investiu menos de 10% da renda neste mês.']);
  }
  $('dicas').innerHTML = dicas.map(([c, t]) => `<div class="dica ${c}">${t}</div>`).join('');
}

// ====== BACKUP ======
$('exportar').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json' }));
  a.download = `financas-backup-${$('mes').value}.json`;
  a.click();
};
$('importar').onchange = async e => {
  try {
    const j = JSON.parse(await e.target.files[0].text());
    if (!Array.isArray(j.entradas) || !Array.isArray(j.despesas)) throw 0;
    dados = j; salvar(); render();
  } catch { alert('Arquivo de backup inválido.'); }
};

render();