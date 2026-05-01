const URL_PROJETO = 'https://khbitorzivszqlszizoa.supabase.co'; 
const ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtoYml0b3J6aXZzenFsc3ppem9hIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzc0MjM0NTIsImV4cCI6MjA5Mjk5OTQ1Mn0.RCQ-7x42rmrBL5CMp6Z_1G2PqqsGbIRLbfpUJCbaSlY';
const supabaseClient = supabase.createClient(URL_PROJETO, ANON_KEY);

let editandoPecaId = null;
let editandoServicoId = null;

// --- NAVEGAÇÃO ---
function trocarTela(tela) {
  document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
  document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));

  const configs = {
    'painel': { view: 'view-painel', btn: 'btn-painel', init: carregarAgendamentos },
    'estoque': { view: 'view-estoque', btn: 'btn-estoque', init: carregarEstoqueCompleto },
    'servicos': { view: 'view-servicos', btn: 'btn-servicos', init: carregarServicos }
  };

  const current = configs[tela];
  document.getElementById(current.view).classList.remove('hidden');
  document.getElementById(current.btn).classList.add('active');
  current.init();
}

// --- UTILITÁRIOS DE DATA ---
function criarDataLocal(dataISO) {
  const [ano, mes, dia] = dataISO.split('T')[0].split('-').map(Number);
  return new Date(ano, mes - 1, dia);
}

function formatarTituloData(dataISO) {
  const hoje = new Date(); hoje.setHours(0,0,0,0);
  const dataAg = criarDataLocal(dataISO);
  if (dataAg.getTime() === hoje.getTime()) return "Hoje";
  const amanha = new Date(hoje); amanha.setDate(hoje.getDate() + 1);
  if (dataAg.getTime() === amanha.getTime()) return "Amanhã";
  return dataAg.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long' });
}

// --- PAINEL (READ) ---
async function carregarAgendamentos() {
  const hojeIso = new Date().toISOString().split('T')[0];
  const { data, error } = await supabaseClient
    .from('agendamentos')
    .select('*')
    .gte('data', hojeIso)
    .order('data', { ascending: true });

  if (error) return;
  
  const grupos = data.reduce((acc, ag) => {
    const dia = ag.data.split('T')[0];
    if (!acc[dia]) acc[dia] = [];
    acc[dia].push(ag);
    return acc;
  }, {});

  document.getElementById('lista-agendamentos').innerHTML = Object.keys(grupos).map(dia => `
    <section class="date-group">
      <div class="date-header"><h2>${formatarTituloData(dia)}</h2></div>
      <div class="grid-cards">
        ${grupos[dia].map(ag => `
          <div class="card">
            <div class="card-header">
              <span class="vehicle-name">${ag.veiculo}</span>
              <span class="time-badge">${new Date(ag.data).toLocaleTimeString('pt-BR', {hour:'2-digit', minute:'2-digit'})}</span>
            </div>
            <p style="color:var(--text-muted); font-size:0.9rem;">${ag.nome}</p>
            <div class="symptom-box"><strong>Sintomas:</strong> ${ag.sintomas}</div>
          </div>
        `).join('')}
      </div>
    </section>
  `).join('');
  lucide.createIcons();
}

// --- ESTOQUE (CRUD) ---
async function carregarEstoqueCompleto() {
  const { data, error } = await supabaseClient.from('pecas').select('*').order('nome_peca');
  if (error) return;

  document.getElementById('tabela-estoque-completa').innerHTML = data.map(p => `
    <tr>
      <td><strong>${p.nome_peca}</strong></td>
      <td>${p.marca} ${p.modelo}</td>
      <td>R$ ${p.preco.toFixed(2)}</td>
      <td class="${p.quantidade_estoque <= 2 ? 'qty-red' : ''}">${p.quantidade_estoque} un</td>
      <td>
        <button onclick="prepararEdicaoPeca('${p.id}', '${p.nome_peca}', '${p.marca}', '${p.modelo}', ${p.preco}, ${p.quantidade_estoque})" class="btn-edit"><i data-lucide="pencil"></i></button>
        <button onclick="deletarPeca('${p.id}')" class="btn-delete"><i data-lucide="trash-2"></i></button>
      </td>
    </tr>
  `).join('');
  lucide.createIcons();
}

async function salvarPeca(e) {
  e.preventDefault();
  const peca = {
    nome_peca: document.getElementById('inp-nome').value,
    marca: document.getElementById('inp-marca').value,
    modelo: document.getElementById('inp-modelo').value,
    preco: parseFloat(document.getElementById('inp-preco').value),
    quantidade_estoque: parseInt(document.getElementById('inp-qtd').value)
  };

  const res = editandoPecaId ? 
    await supabaseClient.from('pecas').update(peca).eq('id', editandoPecaId) :
    await supabaseClient.from('pecas').insert([peca]);

  if (!res.error) { limparFormPeca(); carregarEstoqueCompleto(); }
}

async function deletarPeca(id) {
  if (confirm("Excluir peça?")) {
    await supabaseClient.from('pecas').delete().eq('id', id);
    carregarEstoqueCompleto();
  }
}

function prepararEdicaoPeca(id, n, ma, mo, p, q) {
  editandoPecaId = id;
  document.getElementById('inp-nome').value = n;
  document.getElementById('inp-marca').value = ma;
  document.getElementById('inp-modelo').value = mo;
  document.getElementById('inp-preco').value = p;
  document.getElementById('inp-qtd').value = q;
  document.getElementById('view-estoque').scrollTo({ top: 0, behavior: 'smooth' });
}

function limparFormPeca() { editandoPecaId = null; document.getElementById('form-peca').reset(); }

// --- SERVIÇOS (CRUD) ---
async function carregarServicos() {
  const { data, error } = await supabaseClient.from('servicos').select('*').order('categoria');
  if (error) return;

  const tbody = document.getElementById('tabela-servicos-completa');
  tbody.innerHTML = data.map(s => {
    // Sanitização simples para evitar erro no onclick do botão se a descrição tiver aspas
    const descSanitizada = (s.descricao || "").replace(/'/g, "\\'");
    
    return `
    <tr>
      <td><span style="font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase;">${s.categoria}</span></td>
      <td>
        <strong>${s.nome_servico}</strong>
        <br><small style="color: var(--text-muted)">${s.descricao || 'Sem descrição'}</small>
      </td>
      <td>${s.tempo_estimado || '-'}</td>
      <td>R$ ${parseFloat(s.mao_de_obra).toFixed(2)}</td>
      <td>
        <button onclick="prepararEdicaoServico('${s.id}', '${s.categoria}', '${s.nome_servico}', '${descSanitizada}', '${s.tempo_estimado}', ${s.mao_de_obra})" class="btn-edit">
          <i data-lucide="pencil"></i>
        </button>
        <button onclick="deletarServico('${s.id}')" class="btn-delete">
          <i data-lucide="trash-2"></i>
        </button>
      </td>
    </tr>
  `}).join('');
  lucide.createIcons();
}

async function salvarServico(e) {
  e.preventDefault();
  const servico = {
    categoria: document.getElementById('serv-cat').value,
    nome_servico: document.getElementById('serv-nome').value,
    mao_de_obra: parseFloat(document.getElementById('serv-mao-obra').value),
    tempo_estimado: document.getElementById('serv-tempo').value,
    descricao: document.getElementById('serv-desc').value
  };

  const res = editandoServicoId ?
    await supabaseClient.from('servicos').update(servico).eq('id', editandoServicoId) :
    await supabaseClient.from('servicos').insert([servico]);

  if (!res.error) { 
    limparFormServico(); 
    carregarServicos(); 
  } else { 
    alert("Erro ao salvar: " + res.error.message); 
  }
}

async function deletarServico(id) {
  if (confirm("Excluir este serviço?")) {
    await supabaseClient.from('servicos').delete().eq('id', id);
    carregarServicos();
  }
}

function prepararEdicaoServico(id, cat, nome, desc, tempo, mao) {
  editandoServicoId = id;
  document.getElementById('serv-cat').value = cat;
  document.getElementById('serv-nome').value = nome;
  document.getElementById('serv-desc').value = (desc === 'null' || desc === 'undefined') ? '' : desc;
  document.getElementById('serv-tempo').value = tempo === 'null' ? '' : tempo;
  document.getElementById('serv-mao-obra').value = mao;
  
  // Rola para o topo para facilitar a edição
  document.getElementById('view-servicos').scrollTo({ top: 0, behavior: 'smooth' });
}

function limparFormServico() { 
  editandoServicoId = null; 
  document.getElementById('form-servico').reset(); 
}

// --- INIT ---
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('current-date').innerText = new Date().toLocaleDateString('pt-BR', { day:'2-digit', month:'long', year:'numeric'});
  carregarAgendamentos();
  document.getElementById('form-peca').addEventListener('submit', salvarPeca);
  document.getElementById('form-servico').addEventListener('submit', salvarServico);
});