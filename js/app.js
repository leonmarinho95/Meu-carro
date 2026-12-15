const $=s=>document.querySelector(s);

const RELES={esq:[["R1", "Relé de desligamento do sistema de ar condicionado"], ["R2", "Relé do dispositivo de partida a frio"], ["R3/R4", "Unidade de controle do espelho retrovisor dobrável"], ["R5", "Relé da luz de neblina"], ["R6", "Relé de controle do desembaçador do vidro traseiro"], ["R7", "Relé de lavagem e limpeza intermitente automática"], ["R8", "Relé de alívio de contato X"], ["R9", "Relé do ventilador de ar fresco e do radiador"], ["R10", "Relé do ventilador do radiador de 2ª velocidade"], ["R11", "Relé da bomba de combustível"], ["R12", "Relé da buzina de tom duplo"], ["R13", "Relé de alívio de contato X 2"], ["R14", "Unidade de controle de lavagem e limpeza intermitente automática"], ["R15", "Unidade de controle de lavagem e limpeza intermitente automática"], ["A", "Relé da luz de advertência de perigo"]],dir:[["R16", "Relé do motor de arranque"], ["R17", "Relé do motor de arranque 2"], ["R18", "Relé da bomba hidráulica da caixa de câmbio"]]};
const CHECK={lub:[{"h": "Dobradiças das portas"}, {"k": "lub_1_1", "n": "Esquerdo dianteiro"}, {"k": "lub_1_2", "n": "Direito dianteiro"}, {"k": "lub_1_3", "n": "Esquerdo traseiro"}, {"k": "lub_1_4", "n": "Direito traseiro"}, {"k": "lub_1_5", "n": "Dobradiças do capô"}, {"h": "Canaleta dos vidros"}, {"k": "lub_2_1", "n": "Esquerdo dianteiro"}, {"k": "lub_2_2", "n": "Direito dianteiro"}, {"k": "lub_2_3", "n": "Esquerdo traseiro"}, {"k": "lub_2_4", "n": "Direito traseiro"}, {"h": "Trilhos dos bancos"}, {"k": "lub_3_1", "n": "Motorista"}, {"k": "lub_3_2", "n": "Passageiro"}, {"k": "lub_3_3", "n": "Engrenagens do Limpador de para-brisa"}, {"k": "lub_3_4", "n": "Borracha das portas"}, {"k": "lub_3_5", "n": "Borracha do porta-malas"}, {"h": "Fechaduras das portas"}, {"k": "lub_4_1", "n": "Esquerdo dianteiro"}, {"k": "lub_4_2", "n": "Direito dianteiro"}, {"k": "lub_4_3", "n": "Esquerdo traseiro"}, {"k": "lub_4_4", "n": "Direito traseiro"}, {"k": "lub_4_5", "n": "Câmbio"}, {"h": "Maçaneta interna das portas"}, {"k": "lub_5_1", "n": "Esquerdo dianteiro"}, {"k": "lub_5_2", "n": "Direito dianteiro"}, {"k": "lub_5_3", "n": "Esquerdo traseiro"}, {"k": "lub_5_4", "n": "Direito traseiro"}, {"h": "Maçaneta externa das portas"}, {"k": "lub_6_1", "n": "Esquerdo dianteiro"}, {"k": "lub_6_2", "n": "Direito dianteiro"}, {"k": "lub_6_3", "n": "Esquerdo traseiro"}, {"k": "lub_6_4", "n": "Direito traseiro"}],lim:[{"k": "lim_0_1", "n": "Terminais da bateria"}, {"k": "lim_0_2", "n": "Parafusos e porcas enferrujados"}, {"k": "lim_0_3", "n": "Botões e comandos elétricos"}, {"k": "lim_0_4", "n": "Contato da chave"}]};
let KM=0, compAtivo='Todos', DADOS=null;
// Categorias sugeridas no formulário de tarefa (além das que já existem nos dados).
const CATEGORIAS=['Arrefecimento','Bateria','Combustível','Direção','Elétrica','Exterior','Freios','Interior','Motor','Outros','Pneu','Suspensão','Transmissão'];
let CFG={url:localStorage.getItem('gs_url')||'', senha:localStorage.getItem('gs_senha')||''};

function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');setTimeout(()=>e.classList.remove('on'),1800)}
function fmt(n){return n==null||n===''?'—':Number(n).toLocaleString('pt-BR')}
function fmtData(d){if(!d)return'—';d=String(d);const m=d.match(/(\d{4})-(\d{2})-(\d{2})/);return m?`${m[3]}/${m[2]}/${m[1]}`:d}
// Converte para número tratando vazio/nulo como null e aceitando vírgula decimal.
function num(v){if(v===''||v===null||v===undefined)return null;const n=Number(String(v).replace(',','.'));return isNaN(n)?null:n;}

// ---------- escrita (agora no Firestore) ----------
// Mantém a assinatura call(acao, extra) para todas as chamadas existentes.
async function call(acao,extra){
  const op=escreverFirestore(acao,extra||{});
  op.catch(e=>console.warn('escrita sincronizará depois:',acao,e&&e.code));
  if(navigator.onLine){
    // Online: espera a escrita confirmar de verdade, para o recarregar seguinte
    // já ler o estado novo. (Com rede, isso é rápido.)
    try{ await op; }catch(e){ /* deixa o onSave tratar erro se quiser */ }
  }else{
    // Offline: a escrita foi aplicada ao cache local; não esperamos o servidor
    // (a Promise só resolveria quando a rede voltar). Damos um tick para o
    // cache assentar antes do recarregar.
    await new Promise(res=>setTimeout(res,150));
  }
  return {ok:true};
}
// Recarrega todos os dados do Firestore e atualiza a tela atual.
async function recarregar(){
  DADOS=await carregarTudoFirestore();
  KM=DADOS.km_atual;
  $('#kmVal').textContent=fmt(KM);
  $('#veic').textContent=DADOS.veiculo||'';
  const cur=document.querySelector('nav.tabs button.on').dataset.v;
  ({dash:loadDash,todas:loadTodas,pend:loadPend,hist:loadHist,compras:loadCompras,ref:loadRef,corpo:loadCorpo})[cur]();
  atualizarSino();
}

// ---------- ALERTAS (sino) ----------
// Dispensas ficam no navegador: { "<id>": "<faixa>" } — a faixa em que foi dispensada.
function _getDispensas(){try{return JSON.parse(localStorage.getItem('alertasDispensados')||'{}');}catch(e){return {};}}
function _setDispensas(d){localStorage.setItem('alertasDispensados',JSON.stringify(d));}
function _faixaDe(rd){return rd<0?'venc':(rd<=15?'d15':(rd<=30?'d30':null));}

// Classifica tarefas por urgência de tempo. Só entram tarefas com
// periodicidade (freq_dias) maior que 30 dias. Dispensadas na MESMA faixa saem.
function calcularAlertas(){
  const disp=_getDispensas();
  const venc=[],d15=[],d30=[];
  (DADOS.tarefas||[]).forEach(t=>{
    const rd=t.rest_dias;
    if(rd==null)return;                       // sem prazo por dias
    if(!(num(t.freq_dias)>30))return;          // só periodicidade > 30 dias
    const faixa=_faixaDe(rd);
    if(!faixa)return;                          // mais de 30 dias no futuro
    if(disp[String(t.id)]===faixa)return;      // dispensada nesta faixa
    if(faixa==='venc')venc.push(t);
    else if(faixa==='d15')d15.push(t);
    else d30.push(t);
  });
  const ord=(a,b)=>(a.rest_dias)-(b.rest_dias);
  return {venc:venc.sort(ord),d15:d15.sort(ord),d30:d30.sort(ord)};
}
// Dispensa um alerta na faixa atual; volta se a tarefa piorar de faixa.
function dispensarAlerta(id){
  const t=(DADOS.tarefas||[]).find(x=>String(x.id)===String(id));
  if(!t)return;
  const faixa=_faixaDe(t.rest_dias);
  if(!faixa)return;
  const d=_getDispensas();d[String(id)]=faixa;_setDispensas(d);
  atualizarSino();abrirAlertas();             // re-renderiza a lista sem o item
}
function atualizarSino(){
  const a=calcularAlertas();
  const n=a.venc.length+a.d15.length+a.d30.length;
  const badge=$('#sinoBadge');
  if(!badge)return;
  if(n>0){badge.style.display='flex';badge.textContent=n;
    // vermelho se há vencidas, âmbar se só futuras
    badge.style.background=a.venc.length?'var(--red)':'var(--amber)';
  }else{badge.style.display='none';}
}
function abrirAlertas(){
  const a=calcularAlertas();
  const total=a.venc.length+a.d15.length+a.d30.length;
  if(total===0){
    modalForm('Alertas de manutenção',`<div class="empty" style="padding:20px 0">Nada chegando. Tudo em dia. 👌</div>`,null);
    $('#mSave').style.display='none';
    return;
  }
  const item=t=>{
    const rd=t.rest_dias;
    const txt=rd<0?`vencida há ${Math.abs(rd)} dias`:`em ${rd} dias`;
    const km=t.prox_km!=null?` · ${fmt(t.prox_km)} km`:'';
    return `<div class="alerta-item">
      <div class="alerta-body">
        <div class="alerta-t">${t.componente?t.componente+' — ':''}${t.tarefa||''}</div>
        <div class="alerta-m">${t.prox_data?fmtData(t.prox_data):''}${km} · <b>${txt}</b></div>
      </div>
      <button class="alerta-x" onclick="dispensarAlerta(${t.id})" title="Dispensar até mudar">✕</button>
    </div>`;
  };
  const bloco=(titulo,cor,arr)=>arr.length?`<div class="alerta-grupo">
    <div class="alerta-cab" style="color:${cor}">${titulo} (${arr.length})</div>
    ${arr.map(item).join('')}</div>`:'';
  const html=`<div class="alerta-nota">O sino avisa só de tarefas com periodicidade acima de 30 dias. As rotineiras aparecem apenas no Painel.</div>
  <div class="alerta-lista">
    ${bloco('Vencidas','var(--red)',a.venc)}
    ${bloco('Vencem em até 15 dias','var(--amber)',a.d15)}
    ${bloco('Vencem em até 30 dias','var(--blue)',a.d30)}
  </div>`;
  modalForm('Alertas de manutenção',html,null);
  // o modal é só leitura: esconde o botão Salvar
  const sv=$('#mSave');if(sv)sv.style.display='none';
}

// ---------- navegação ----------
document.querySelectorAll('nav.tabs button').forEach(b=>b.onclick=()=>{
  document.querySelectorAll('nav.tabs button').forEach(x=>x.classList.remove('on'));
  b.classList.add('on');
  document.querySelectorAll('.view').forEach(v=>v.classList.remove('on'));
  $('#v-'+b.dataset.v).classList.add('on');
  window.scrollTo(0,0);
  ({dash:loadDash,todas:loadTodas,pend:loadPend,hist:loadHist,compras:loadCompras,ref:loadRef,corpo:loadCorpo})[b.dataset.v]();
});

// ---------- criticidade ----------
// Cada tarefa tem um nível: segurança > mecânica > estética.
// Se a tarefa não tiver o campo 'criticidade' salvo, o app sugere um pelo nome.
const CRIT={
  seg:{lbl:'Segurança',ord:0},
  mec:{lbl:'Mecânica',ord:1},
  est:{lbl:'Estética',ord:2}
};
function _semAcento(s){return String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();}
function critSugerida(t){
  const s=_semAcento((t.componente||'')+' '+(t.tarefa||''));
  if(/palheta|limpador|parabrisa|para-brisa/.test(s))return 'seg';          // visibilidade
  if(/limpeza|limpar|cera|pretinho|revitaliz|aspira|polim|lavag|higieniz|cheiro|perfum/.test(s))return 'est';
  if(/freio|pastilha|disco|direc|amortec|suspens|pneu|calibr|eixo|farol|lampada|luz|cinto|retrovisor|estepe/.test(s))return 'seg';
  return 'mec';
}
function critDe(t){return CRIT[t.criticidade]?t.criticidade:critSugerida(t);}
function critTag(t){const c=critDe(t);return `<span class="crit crit-${c}">${CRIT[c].lbl}</span>`;}
// Ordena: criticidade primeiro, depois urgência (campo 'ordem' do cálculo).
function ordCrit(a,b){return (CRIT[critDe(a)].ord-CRIT[critDe(b)].ord)||((a.ordem??9e9)-(b.ordem??9e9));}

// ---------- texto de prazo ----------
// Qual critério (km ou dias) disparou o status atual.
function gatilhos(t){
  const g={km:false,dias:false};
  if(t.status==='Vencido'){
    g.km=t.rest_km!=null&&t.rest_km<=0;
    g.dias=t.rest_dias!=null&&t.rest_dias<=0;
  }else if(t.status==='Próximo'){
    g.km=t.rest_km!=null&&t.rest_km<=Math.max((num(t.freq_km)||0)*0.1,200);
    g.dias=t.rest_dias!=null&&t.rest_dias<=15;
  }
  return g;
}
function prazoHtml(t){
  const g=gatilhos(t);
  let km='',dia='';
  if(t.rest_km!=null){
    const r=t.rest_km;
    const txt=r<0?`passou <b>${fmt(-r)}</b> km`:(r===0?`vence <b>agora</b> (km)`:`faltam <b>${fmt(r)}</b> km`);
    km=`<span class="${r<=0?'neg':''}${g.km?' gat':''}" ${g.km?'title="Este é o critério que disparou o alerta"':''}>${txt}</span>`;
  }
  if(t.rest_dias!=null){
    const r=t.rest_dias;
    const txt=r<0?`atrasada há <b>${fmt(-r)}</b> ${-r===1?'dia':'dias'}`:(r===0?`vence <b>hoje</b>`:`faltam <b>${fmt(r)}</b> ${r===1?'dia':'dias'}`);
    dia=`<span class="${r<=0?'neg':''}${g.dias?' gat':''}" ${g.dias?'title="Este é o critério que disparou o alerta"':''}>${txt}</span>`;
  }
  return km+dia
    +(t.prox_km!=null?`<span>próxima: <b>${fmt(t.prox_km)}</b> km</span>`:'')
    +(t.prox_data?`<span>até <b>${fmtData(t.prox_data)}</b></span>`:'');
}

// ---------- card de tarefa ----------
function _stClass(t){return t.status.toLowerCase().replace('ó','o');}
function extraHtml(t){
  return `${t.obs?`<div>📋 ${t.obs}</div>`:''}
      ${t.materiais?`<div class="mat">🔧 ${t.materiais}</div>`:''}
      <div style="color:var(--faint);margin-top:5px">Frequência: ${t.freq_km?fmt(t.freq_km)+' km':''} ${t.freq_dias?'/ '+fmt(t.freq_dias)+' dias':''} · Última: ${fmt(t.ult_km)} km em ${fmtData(t.ult_data)}</div>`;
}
function taskCard(t,full){
  const st=_stClass(t);
  return `<div class="card ${st}" data-id="${t.id}">
    <div class="top">
      <div><div class="comp">${t.componente||''} ${critTag(t)}</div><div class="tk">${t.tarefa||''}</div></div>
      <span class="badge ${st}">${t.status}</span>
    </div>
    <div class="meta">${prazoHtml(t)}</div>
    <div class="extra">${extraHtml(t)}</div>
    <div class="acts">
      <button class="done" onclick="marcarFeita(${t.id})">✓ Fiz agora</button>
      ${full?`<button onclick="abrirTarefa(${t.id})">Editar</button>`:''}
      <button class="more" onclick="toggleExtra(this)">detalhes ▾</button>
    </div>
  </div>`;
}

// ---------- agrupamento ----------
// Tarefas que vencem no mesmo km (ou, sem km, na mesma data) viram um card só.
function agrupar(lista){
  const mapa=new Map();
  lista.forEach(t=>{
    const k=t.prox_km!=null?'k'+t.prox_km:(t.prox_data?'d'+t.prox_data:'i'+t.id);
    if(!mapa.has(k))mapa.set(k,[]);
    mapa.get(k).push(t);
  });
  const blocos=[...mapa.values()].map(ts=>{ts.sort(ordCrit);return ts;});
  blocos.sort((a,b)=>ordCrit(a[0],b[0]));
  return blocos;
}
window._grupos={};
function grupoCard(ts){
  const ref=ts.slice().sort((a,b)=>(a.ordem??9e9)-(b.ordem??9e9))[0];   // o mais urgente dá o prazo
  const st=_stClass(ref);
  const gid='g'+ts.map(t=>t.id).join('_');
  window._grupos[gid]=ts.map(t=>t.id);
  const todasInsp=ts.every(t=>/^inspe/i.test(_semAcento(t.tarefa)));
  const titulo=todasInsp?`Inspeções`:`Tarefas no mesmo prazo`;
  const itens=ts.map(t=>`<div class="sub ${_stClass(t)}">
      <div class="sub-body">
        <div class="sub-t">${t.tarefa||''}</div>
        <div class="sub-c">${t.componente||''} ${critTag(t)}${t.status!==ref.status?` · <span class="badge ${_stClass(t)}">${t.status}</span>`:''}</div>
        <div class="extra">${extraHtml(t)}</div>
      </div>
      <button class="sub-more" onclick="toggleExtra(this)" title="Detalhes">▾</button>
      <button class="sub-done" onclick="marcarFeita(${t.id})" title="Fiz esta">✓</button>
    </div>`).join('');
  return `<div class="card grupo ${st}">
    <div class="top">
      <div><div class="comp">${ts.length} tarefas · ${critTag(ts[0])}</div><div class="tk">${titulo}</div></div>
      <span class="badge ${st}">${ref.status}</span>
    </div>
    <div class="meta">${prazoHtml(ref)}</div>
    <div class="subs">${itens}</div>
    <div class="acts">
      <button class="done" onclick="marcarGrupo('${gid}')">✓ Fiz todas (${ts.length})</button>
    </div>
  </div>`;
}
function renderBlocos(lista){
  return agrupar(lista).map(b=>b.length>1?grupoCard(b):taskCard(b[0])).join('');
}
// Alterna o .extra do card a que o botão pertence (sem depender de id único).
function toggleExtra(btn){
  const card=btn.closest('.sub, .card');
  if(!card)return;
  const ex=card.querySelector('.sub-body > .extra')||card.querySelector(':scope > .extra');
  if(ex){
    const on=ex.classList.toggle('show');
    if(btn.classList.contains('more'))btn.textContent=on?'detalhes ▴':'detalhes ▾';
    else btn.textContent=on?'▴':'▾';
  }
}

// ---------- DASHBOARD ----------
function loadDash(){
  const d=DADOS; if(!d)return;
  window._grupos={};
  const ehEst=t=>critDe(t)==='est';
  const vCrit=d.vencidos.filter(t=>!ehEst(t)), vEst=d.vencidos.filter(ehEst);
  $('#sVenc').textContent=d.n_vencidos; $('#sProx').textContent=d.n_proximos;
  $('#sTot').textContent=d.total-d.n_vencidos-d.n_proximos;
  const nSeg=d.vencidos.filter(t=>critDe(t)==='seg').length;
  $('#sVencSub').textContent=nSeg?`${nSeg} de segurança`:'';
  $('#pVenc').textContent=d.n_vencidos; $('#pProx').textContent=d.n_proximos;

  let html=vCrit.length?renderBlocos(vCrit):'<div class="empty">Nada de segurança ou mecânica vencido. 👌</div>';
  if(vEst.length){
    const aberto=localStorage.getItem('estAberto')==='1';
    html+=`<details class="dobra" ${aberto?'open':''} ontoggle="localStorage.setItem('estAberto',this.open?'1':'0')">
      <summary><span>Estética e conveniência</span><span class="pill">${vEst.length}</span><span class="dobra-dica">vencidas, mas sem risco</span></summary>
      ${renderBlocos(vEst)}
    </details>`;
  }
  $('#listVenc').innerHTML=html;
  $('#listProx').innerHTML=d.proximos.length?renderBlocos(d.proximos):'<div class="empty">Nada chegando nos próximos dias.</div>';
}

// ---------- TODAS ----------
let critAtivo='todas';
function loadTodas(){
  const _todas=DADOS.tarefas;
  const comps=['Todos',...[...new Set(_todas.map(t=>t.componente).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'))];
  const crits=[['todas','Todas'],...Object.entries(CRIT).map(([k,v])=>[k,v.lbl])];
  $('#compFilter').innerHTML=
    `<div class="filter">${crits.map(([k,l])=>`<button class="${k===critAtivo?'on':''}" onclick="setCrit('${k}')">${l}</button>`).join('')}</div>
     <div class="filter">${comps.map(c=>`<button class="${c===compAtivo?'on':''}" onclick="setComp('${c.replace(/'/g,"\\'")}')">${c}</button>`).join('')}</div>`;
  let list=compAtivo==='Todos'?_todas:_todas.filter(t=>t.componente===compAtivo);
  if(critAtivo!=='todas')list=list.filter(t=>critDe(t)===critAtivo);
  $('#listTodas').innerHTML=list.map(t=>taskCard(t,true)).join('')||'<div class="empty">Nenhuma tarefa.</div>';
}
function setComp(c){compAtivo=c;loadTodas()}
function setCrit(c){critAtivo=c;loadTodas()}

// ---------- marcar um grupo inteiro ----------
function marcarGrupo(gid){
  const ids=(window._grupos||{})[gid]||[];
  const ts=ids.map(id=>DADOS.tarefas.find(x=>String(x.id)===String(id))).filter(Boolean);
  if(!ts.length)return;
  modalForm(`Registrar ${ts.length} manutenções`,`
    <div class="fg"><label>Tarefas incluídas</label>
      ${ts.map(t=>`<label class="mchk"><input type="checkbox" class="g_sel" value="${t.id}" checked> ${t.tarefa}</label>`).join('')}
    </div>
    <div class="frow">
      <div class="fg"><label>KM na realização</label><input id="f_km" type="number" value="${Math.round(KM)}"></div>
      <div class="fg"><label>Data</label><input id="f_data" type="date" value="${hoje()}"></div>
    </div>`,
    async()=>{
      const sel=[...document.querySelectorAll('.g_sel:checked')].map(i=>i.value);
      if(!sel.length){toast('Nenhuma tarefa marcada');const b=$('#mSave');b.disabled=false;b.textContent='Salvar';return;}
      const km=$('#f_km').value,data=$('#f_data').value;
      for(const id of sel){await call('marcar_feita',{id,km,data});}   // em sequência: ids do histórico não colidem
      fecharModal();toast(`${sel.length} manutenções registradas ✓`);await recarregar();
    });
}

// ---------- marcar feita ----------
function marcarFeita(id){
  const t=DADOS.tarefas.find(x=>String(x.id)===String(id))||{};
  modalForm('Registrar manutenção',`
    <p style="color:var(--muted);font-size:14px;margin-bottom:14px">${t.tarefa||''}</p>
    <div class="frow">
      <div class="fg"><label>KM na realização</label><input id="f_km" type="number" value="${Math.round(KM)}"></div>
      <div class="fg"><label>Data</label><input id="f_data" type="date" value="${hoje()}"></div>
    </div>`,
    async()=>{await call('marcar_feita',{id,km:$('#f_km').value,data:$('#f_data').value});
      fecharModal();toast('Manutenção registrada ✓');await recarregar();}
  );
}

// ---------- editar/criar tarefa ----------
function abrirTarefa(id){
  const t=id?DADOS.tarefas.find(x=>String(x.id)===String(id)):{};
  const cats=[...new Set([...CATEGORIAS,...DADOS.tarefas.map(x=>x.componente).filter(Boolean)])].sort((a,b)=>a.localeCompare(b,'pt-BR'));
  const sug=CRIT[critSugerida(t)].lbl;
  modalForm(id?'Editar tarefa':'Nova tarefa',`
    <div class="frow">
      <div class="fg"><label>Categoria</label><input id="f_comp" list="dlCats" value="${t.componente||''}">
        <datalist id="dlCats">${cats.map(c=>`<option value="${c}">`).join('')}</datalist></div>
      <div class="fg"><label>Tarefa</label><input id="f_tarefa" value="${(t.tarefa||'').replace(/"/g,'&quot;')}"></div>
    </div>
    <div class="fg"><label>Criticidade</label>
      <select id="f_crit">
        <option value="">Automática${id?` (sugerida: ${sug})`:''}</option>
        ${Object.entries(CRIT).map(([k,v])=>`<option value="${k}" ${t.criticidade===k?'selected':''}>${v.lbl}</option>`).join('')}
      </select></div>
    <div class="frow">
      <div class="fg"><label>Frequência (km)</label><input id="f_fkm" type="number" value="${t.freq_km||''}"></div>
      <div class="fg"><label>Frequência (dias)</label><input id="f_fdias" type="number" value="${t.freq_dias||''}"></div>
    </div>
    <div class="frow">
      <div class="fg"><label>Última feita (km)</label><input id="f_ukm" type="number" value="${t.ult_km||''}"></div>
      <div class="fg"><label>Última feita (data)</label><input id="f_udata" type="date" value="${(t.ult_data||'').slice(0,10)}"></div>
    </div>
    <div class="fg"><label>Observação</label><input id="f_obs" value="${(t.obs||'').replace(/"/g,'&quot;')}"></div>
    <div class="fg"><label>Materiais</label><input id="f_mat" value="${(t.materiais||'').replace(/"/g,'&quot;')}"></div>`,
    async()=>{
      const body={id,componente:$('#f_comp').value,tarefa:$('#f_tarefa').value,freq_km:$('#f_fkm').value,
        freq_dias:$('#f_fdias').value,ult_km:$('#f_ukm').value,ult_data:$('#f_udata').value,
        obs:$('#f_obs').value,materiais:$('#f_mat').value,criticidade:$('#f_crit').value};
      await call(id?'edit_tarefa':'add_tarefa',body);
      fecharModal();toast('Salvo ✓');await recarregar();
    }, id?async()=>{if(confirm('Excluir esta tarefa?')){await call('del_tarefa',{id});fecharModal();await recarregar();}}:null);
}

// ---------- PENDÊNCIAS ----------
function loadPend(){
  // Escala 1-5 em que 1 = mais rápido / mais urgente / mais prático.
  // Pontuação = velocidade × urgência × praticidade (1 a 125): MENOR = mais prioritário.
  const _p=n=>n.prioridade||999;
  const np=DADOS.nao_programadas.slice().sort((a,b)=>_p(a)-_p(b));
  const nivel=p=>p<=12?['Alta','var(--red)','rgba(229,72,77,.14)']:(p<=27?['Média','var(--amber)','rgba(242,165,22,.13)']:['Baixa','var(--muted)','var(--panel-2)']);
  $('#listNaoProg').innerHTML=(np.length?`<div class="prio-nota">Pontuação = velocidade × urgência × praticidade (1 = melhor). Quanto menor, mais prioritário.</div>`:'')+(np.map(n=>{
    const [lbl,cor,bg]=nivel(_p(n));
    const det=`vel. ${fmt(n.velocidade)} · urg. ${fmt(n.urgencia)} · prat. ${fmt(n.praticidade)}`;
    return `<div class="row">
    <div class="chk" onclick="resolverNP(${n.id})" title="Marcar como resolvido">✓</div>
    <div class="body"><div class="t">${n.tarefa}</div>${n.obs?`<div class="s">${n.obs}</div>`:''}<div class="meta">${det}</div></div>
    <span class="prio" style="background:${bg};color:${cor}" title="Prioridade ${lbl.toLowerCase()} (${det})">${lbl} · ${n.prioridade}</span>
    <button class="x" onclick="delNP(${n.id})">×</button></div>`;}).join('')||'<div class="empty">Nenhuma pendência.</div>');
  const ins=DADOS.inspecoes;
  $('#listInspec').innerHTML=ins.map(i=>`<div class="row">
    <div class="chk" onclick="resolverIns(${i.id})" title="Marcar como resolvido">✓</div>
    <div class="body"><div class="t">${i.problema}</div>${i.solucao?`<div class="s">→ ${i.solucao}</div>`:''}</div>
    <button class="x" onclick="delIns(${i.id})">×</button></div>`).join('')||'<div class="empty">Nenhum ponto registrado.</div>';
  loadChecklist();
}

// ---------- CHECKLIST (lubrificação / limpeza) ----------
function estadoCheck(){
  const m={};(DADOS.checklist||[]).forEach(c=>{m[c.chave]={feito:num(c.feito)?1:0,data:c.data};});
  return m;
}
function renderCheck(grupo,estado){
  return CHECK[grupo].map(x=>{
    if(x.h)return `<div class="chk-h">${x.h}</div>`;
    const st=estado[x.k]||{feito:0};
    return `<div class="chk-item ${st.feito?'done':''}" onclick="toggleCheck('${x.k}',${st.feito?0:1})">
      <div class="chk ${st.feito?'on':''}">✓</div>
      <div class="t">${x.n}</div>
      ${st.feito&&st.data?`<span class="when">${fmtData(st.data)}</span>`:''}
    </div>`;
  }).join('');
}
function contaCheck(grupo,estado){
  const itens=CHECK[grupo].filter(x=>x.k);
  const feitos=itens.filter(x=>(estado[x.k]||{}).feito).length;
  return feitos+'/'+itens.length;
}
function loadChecklist(){
  const e=estadoCheck();
  $('#listLub').innerHTML=renderCheck('lub',e);
  $('#listLim').innerHTML=renderCheck('lim',e);
  $('#pLub').textContent=contaCheck('lub',e);
  $('#pLim').textContent=contaCheck('lim',e);
}
// Atualiza o estado local (DADOS.checklist) sem recarregar tudo.
function setCheckLocal(chave,feito){
  if(!DADOS.checklist)DADOS.checklist=[];
  const data=feito?hoje():'';
  const linha=DADOS.checklist.find(c=>String(c.chave)===String(chave));
  if(linha){linha.feito=feito;linha.data=data;}
  else DADOS.checklist.push({chave,feito,data});
}
// Marca/desmarca na hora (otimista) e salva em segundo plano.
function toggleCheck(chave,feito){
  setCheckLocal(chave,feito);
  loadChecklist();                       // redesenha imediatamente
  call('toggle_check',{chave,feito,data:hoje()})
    .catch(()=>{                          // se falhar, reverte
      setCheckLocal(chave,feito?0:1);
      loadChecklist();
      toast('Falha ao salvar — tente de novo');
    });
}
function resetCheck(grupo){
  const e=estadoCheck();
  const marcados=CHECK[grupo].filter(x=>x.k&&(e[x.k]||{}).feito);
  if(!marcados.length){toast('Nada para limpar');return;}
  if(!confirm(`Desmarcar todos os ${marcados.length} itens de ${grupo==='lub'?'lubrificação':'limpeza'}?`))return;
  marcados.forEach(x=>setCheckLocal(x.k,0));
  loadChecklist();
  Promise.all(marcados.map(x=>call('toggle_check',{chave:x.k,feito:0})))
    .then(()=>toast('Lista limpa ✓'))
    .catch(()=>{recarregar();toast('Falha ao limpar — recarregando');});
}
// Marca/desmarca pendência na hora (otimista) e salva em segundo plano.
function toggleNP(id){
  const n=DADOS.nao_programadas.find(x=>String(x.id)===String(id));
  if(!n)return;
  n.feita=n.feita?0:1;                     // inverte o estado local
  loadPend();                              // redesenha imediatamente
  call('toggle_nao_prog',{id})
    .catch(()=>{                           // se falhar, reverte
      n.feita=n.feita?0:1;
      loadPend();
      toast('Falha ao salvar — tente de novo');
    });
}
const delNP=async id=>{if(confirm('Excluir?')){await call('del_nao_prog',{id});await recarregar()}};
// Marca/desmarca inspeção na hora (otimista) e salva em segundo plano.
function toggleIns(id){
  const i=DADOS.inspecoes.find(x=>String(x.id)===String(id));
  if(!i)return;
  i.resolvido=i.resolvido?0:1;             // inverte o estado local
  loadPend();                              // redesenha imediatamente
  call('toggle_inspecao',{id})
    .catch(()=>{                           // se falhar, reverte
      i.resolvido=i.resolvido?0:1;
      loadPend();
      toast('Falha ao salvar — tente de novo');
    });
}
const delIns=async id=>{if(confirm('Excluir?')){await call('del_inspecao',{id});await recarregar()}};

// Resolver uma melhoria/conserto: edita o texto, registra no histórico e remove da lista.
function resolverNP(id){
  const n=DADOS.nao_programadas.find(x=>String(x.id)===String(id));
  if(!n)return;
  const txtPad=n.tarefa||'';
  modalForm('Concluir e enviar ao histórico',`
    <div class="fg"><label>Descrição no histórico</label><textarea id="r_d" rows="2">${txtPad}</textarea></div>
    <div class="frow">
      <div class="fg"><label>Data</label><input id="r_dt" type="date" value="${hoje()}"></div>
      <div class="fg"><label>KM</label><input id="r_k" type="number" value="${Math.round(KM)}"></div>
    </div>`,
    async()=>{
      const desc=$('#r_d').value.trim()||txtPad;
      await call('add_historico',{descricao:desc,data:$('#r_dt').value,km:$('#r_k').value});
      await call('del_nao_prog',{id});
      fecharModal();await recarregar();
    });
}
// Resolver um ponto de inspeção: idem, usando problema (e solução, se houver).
function resolverIns(id){
  const i=DADOS.inspecoes.find(x=>String(x.id)===String(id));
  if(!i)return;
  let txtPad=i.problema||'';
  if(i.solucao)txtPad+=' — '+i.solucao;
  modalForm('Concluir e enviar ao histórico',`
    <div class="fg"><label>Descrição no histórico</label><textarea id="r_d" rows="2">${txtPad}</textarea></div>
    <div class="frow">
      <div class="fg"><label>Data</label><input id="r_dt" type="date" value="${hoje()}"></div>
      <div class="fg"><label>KM</label><input id="r_k" type="number" value="${Math.round(KM)}"></div>
    </div>`,
    async()=>{
      const desc=$('#r_d').value.trim()||txtPad;
      await call('add_historico',{descricao:desc,data:$('#r_dt').value,km:$('#r_k').value});
      await call('del_inspecao',{id});
      fecharModal();await recarregar();
    });
}
function abrirNaoProg(){
  modalForm('Nova melhoria/conserto',`
    <div class="fg"><label>Descrição</label><input id="f_t"></div>
    <div class="frow">
      <div class="fg"><label>Velocidade (1 = rápido, 5 = demorado)</label><input id="f_v" type="number" min="1" max="5" value="3"></div>
      <div class="fg"><label>Urgência (1 = urgente, 5 = pode esperar)</label><input id="f_u" type="number" min="1" max="5" value="3"></div>
    </div>
    <div class="fg"><label>Praticidade (1 = fácil, 5 = trabalhoso)</label><input id="f_p" type="number" min="1" max="5" value="3"></div>
    <div class="fg"><label>Observação</label><input id="f_o"></div>`,
    async()=>{await call('add_nao_prog',{tarefa:$('#f_t').value,velocidade:$('#f_v').value,
      urgencia:$('#f_u').value,praticidade:$('#f_p').value,obs:$('#f_o').value});fecharModal();await recarregar()});
}
function abrirInspecao(){
  modalForm('Novo ponto de inspeção',`
    <div class="fg"><label>Problema</label><input id="f_pr"></div>
    <div class="fg"><label>Solução</label><input id="f_so"></div>`,
    async()=>{await call('add_inspecao',{problema:$('#f_pr').value,solucao:$('#f_so').value});fecharModal();await recarregar()});
}

// ---------- HISTÓRICO + CONSUMO ----------
// Origem de um registro: usa o campo 'origem' ou, em registros antigos,
// deduz pelo prefixo "[Manutenção]" (gravado pelas tarefas programadas).
function origemHist(r){
  if(r.origem==='auto'||r.origem==='manual')return r.origem;
  return String(r.descricao||'').indexOf('[Manutenção]')===0?'auto':'manual';
}
let _filtroHist=localStorage.getItem('filtroHist')||'todos';
function setFiltroHist(f){_filtroHist=f;localStorage.setItem('filtroHist',f);loadHist();}

function loadHist(){
  let h=DADOS.historico.slice().reverse();
  if(_filtroHist==='manual')h=h.filter(r=>origemHist(r)==='manual');
  else if(_filtroHist==='auto')h=h.filter(r=>origemHist(r)==='auto');
  const fb=(v,txt)=>`<button class="filtro-btn${_filtroHist===v?' on':''}" onclick="setFiltroHist('${v}')">${txt}</button>`;
  const barra=`<div class="export-bar">
    <button class="export-btn" onclick="exportarPDF()">📄 PDF de histórico</button>
    <button class="export-btn" onclick="exportarBackup()">💾 Backup completo</button>
  </div>
  <div class="filtro-bar">${fb('todos','Todos')}${fb('manual','Manuais')}${fb('auto','Automáticos')}</div>`;
  $('#listHist').innerHTML=barra+(h.map(r=>`<div class="row">
    <div class="body"><div class="t">${r.descricao||''}</div>
    <div class="meta">${fmtData(r.data)} · ${r.km?fmt(r.km)+' km':'—'}${origemHist(r)==='auto'?' · <span style="color:var(--faint)">programada</span>':''}</div></div>
    <button class="x" onclick="editarHist(${r.id})" style="color:var(--muted);font-size:18px">✎</button>
    <button class="x" onclick="delHist(${r.id})">×</button></div>`).join('')||'<div class="empty">Nada neste filtro.</div>');
  const c=DADOS.consumo;
  const max=Math.max(...c.map(x=>+x.consumo_medio||0),1);
  $('#listConsumo').innerHTML=c.slice().reverse().map(x=>`<div class="row">
    <div class="body"><div class="t">${x.consumo_medio?(+x.consumo_medio).toFixed(2):'—'} km/L
      <span style="color:var(--faint);font-weight:400;font-size:13px">· ${fmtData(x.data)}</span></div>
    <div class="meta">${fmt(x.percorrido)} km · ${x.consumo?(+x.consumo).toFixed(1)+' L':''} ${x.obs?'· '+x.obs:''}</div>
    <div class="bar"><i style="width:${(+x.consumo_medio||0)/max*100}%"></i></div></div>
    <button class="x" onclick="editarConsumo(${x.id})" style="color:var(--muted);font-size:18px">✎</button>
    <button class="x" onclick="delConsumo(${x.id})">×</button></div>`).join('')||'<div class="empty">Sem registros de consumo.</div>';
}
// Editar um abastecimento existente.
function editarConsumo(id){
  const x=(DADOS.consumo||[]).find(r=>String(r.id)===String(id));
  if(!x)return;
  modalForm('Editar abastecimento',`
    <div class="frow">
      <div class="fg"><label>KM anterior</label><input id="f_ka" type="number" value="${x.km_ant||''}"></div>
      <div class="fg"><label>KM agora</label><input id="f_kn" type="number" value="${x.km||''}"></div>
    </div>
    <div class="frow">
      <div class="fg"><label>Litros abastecidos</label><input id="f_l" type="number" step="0.01" value="${x.consumo||''}"></div>
      <div class="fg"><label>Data</label><input id="f_dt" type="date" value="${(String(x.data).match(/\d{4}-\d{2}-\d{2}/)||[hoje()])[0]}"></div>
    </div>
    <div class="fg"><label>Observação</label><input id="f_o" value="${(x.obs||'').replace(/"/g,'&quot;')}"></div>`,
    async()=>{await call('edit_consumo',{id,km_ant:$('#f_ka').value,km:$('#f_kn').value,consumo:$('#f_l').value,
      data:$('#f_dt').value,obs:$('#f_o').value});fecharModal();await recarregar()});
}
const delConsumo=async id=>{if(confirm('Excluir abastecimento?')){await call('del_consumo',{id});await recarregar()}};
const delHist=async id=>{if(confirm('Excluir registro?')){await call('del_historico',{id});await recarregar()}};
// Editar um registro do histórico (descrição, data, km).
function editarHist(id){
  const r=DADOS.historico.find(x=>String(x.id)===String(id));
  if(!r)return;
  modalForm('Editar registro',`
    <div class="fg"><label>Descrição</label><textarea id="e_d" rows="2">${(r.descricao||'').replace(/"/g,'&quot;')}</textarea></div>
    <div class="frow">
      <div class="fg"><label>Data</label><input id="e_dt" type="date" value="${(String(r.data).match(/\d{4}-\d{2}-\d{2}/)||[hoje()])[0]}"></div>
      <div class="fg"><label>KM</label><input id="e_k" type="number" value="${r.km||''}"></div>
    </div>`,
    async()=>{
      await call('edit_historico',{id,descricao:$('#e_d').value,data:$('#e_dt').value,km:$('#e_k').value});
      fecharModal();await recarregar();
    });
}
function abrirHist(){
  modalForm('Novo registro no histórico',`
    <div class="fg"><label>Descrição</label><textarea id="f_d" rows="2"></textarea></div>
    <div class="frow">
      <div class="fg"><label>Data</label><input id="f_dt" type="date" value="${hoje()}"></div>
      <div class="fg"><label>KM</label><input id="f_k" type="number" value="${Math.round(KM)}"></div>
    </div>`,
    async()=>{await call('add_historico',{descricao:$('#f_d').value,data:$('#f_dt').value,km:$('#f_k').value});fecharModal();await recarregar()});
}
function abrirConsumo(){
  const c=DADOS.consumo||[];
  // KM anterior = maior km já registrado (robusto a ordem dos dados)
  const ultKm=c.length?Math.max(...c.map(x=>num(x.km)||0)):'';
  modalForm('Novo abastecimento',`
    <div class="frow">
      <div class="fg"><label>KM anterior</label><input id="f_ka" type="number" value="${ultKm}"></div>
      <div class="fg"><label>KM agora</label><input id="f_kn" type="number" value="${Math.round(KM)}"></div>
    </div>
    <div class="frow">
      <div class="fg"><label>Litros abastecidos</label><input id="f_l" type="number" step="0.01"></div>
      <div class="fg"><label>Data</label><input id="f_dt" type="date" value="${hoje()}"></div>
    </div>
    <div class="fg"><label>Observação</label><input id="f_o"></div>`,
    async()=>{await call('add_consumo',{km_ant:$('#f_ka').value,km:$('#f_kn').value,consumo:$('#f_l').value,
      data:$('#f_dt').value,obs:$('#f_o').value});fecharModal();await recarregar()});
}

// ---------- COMPRAS ----------
function loadCompras(){
  const itens=DADOS.compras||[];
  $('#listCompras').innerHTML=itens.length?itens.map(c=>`<div class="row">
    <div class="chk" onclick="comprarItem(${c.id})" title="Marcar como comprado">✓</div>
    <div class="body"><div class="t">${c.nome||''}${c.qtd?` <span style="color:var(--muted)">×${c.qtd}</span>`:''}</div>
    ${(c.modelo||c.obs)?`<div class="s">${c.modelo||''}${c.modelo&&c.obs?' · ':''}${c.obs||''}</div>`:''}</div>
    <button class="x" onclick="delCompra(${c.id})">×</button></div>`).join(''):'<div class="empty">Lista vazia. Adicione itens ou use as sugestões abaixo.</div>';

  // Sugestões: materiais das tarefas (texto livre), separados por vírgula,
  // que ainda não estão na lista de compras. Prioriza tarefas vencidas/próximas.
  // Aninhadas por tarefa: um bloco por tarefa, com os materiais dentro.
  // Quando uma tarefa lista vários códigos (ex.: filtros equivalentes), ficam juntos.
  const naLista=new Set(itens.map(c=>(c.nome||'').trim().toLowerCase()));
  const sug=[];const vistos=new Set();const blocos=[];
  (DADOS.tarefas||[]).slice().sort((a,b)=>(a.ordem??9e9)-(b.ordem??9e9)).forEach(t=>{
    if(!t.materiais)return;
    const mats=[];
    String(t.materiais).split(/[,;]/).map(s=>s.trim()).filter(Boolean).forEach(mat=>{
      const k=mat.toLowerCase();
      if(naLista.has(k)||vistos.has(k))return;
      vistos.add(k);
      sug.push({mat,tarefa:t.tarefa,status:t.status});
      mats.push({mat,idx:sug.length-1});
    });
    if(mats.length)blocos.push({t,mats});
  });
  const stTxt=s=>s==='Vencido'?'<span style="color:var(--red)">vencida</span>':s==='Próximo'?'<span style="color:var(--amber)">próxima</span>':'<span style="color:var(--faint)">em dia</span>';
  $('#listSugestoes').innerHTML=blocos.length?blocos.map(({t,mats})=>`<div class="sug-bloco">
    <div class="sug-cab"><div class="t">${t.tarefa}</div><div class="s">${t.componente||''} · ${stTxt(t.status)}${mats.length>1?` · ${mats.length} itens`:''}</div></div>
    ${mats.map(m=>`<div class="sug-item"><span class="mono-ish">${m.mat}</span>
      <button class="addbtn" style="padding:5px 10px;font-size:12.5px" onclick="addSugestao(${m.idx})">＋</button></div>`).join('')}
  </div>`).join(''):'<div class="empty">Nenhum material pendente nas tarefas.</div>';
  window._sugestoes=sug;   // guarda para addSugestao usar por índice
}
function abrirCompra(){
  modalForm('Novo item',`
    <div class="fg"><label>Nome</label><input id="c_n"></div>
    <div class="fg"><label>Modelo</label><input id="c_m"></div>
    <div class="frow">
      <div class="fg"><label>Quantidade</label><input id="c_q" type="number" min="1" value="1"></div>
    </div>
    <div class="fg"><label>Observação</label><input id="c_o"></div>`,
    async()=>{await call('add_compra',{nome:$('#c_n').value,modelo:$('#c_m').value,qtd:$('#c_q').value,obs:$('#c_o').value});
      fecharModal();await recarregar()});
}
// Adiciona uma sugestão (por índice) como item da lista, pré-preenchendo o nome.
function addSugestao(idx){
  const s=(window._sugestoes||[])[idx];
  const nome=s?s.mat:'';
  modalForm('Adicionar à lista',`
    <div class="fg"><label>Nome</label><input id="c_n" value="${nome.replace(/"/g,'&quot;')}"></div>
    <div class="fg"><label>Modelo</label><input id="c_m"></div>
    <div class="frow">
      <div class="fg"><label>Quantidade</label><input id="c_q" type="number" min="1" value="1"></div>
    </div>
    <div class="fg"><label>Observação</label><input id="c_o"></div>`,
    async()=>{await call('add_compra',{nome:$('#c_n').value,modelo:$('#c_m').value,qtd:$('#c_q').value,obs:$('#c_o').value});
      fecharModal();await recarregar()});
}
const comprarItem=async id=>{await call('del_compra',{id});await recarregar()};
const delCompra=async id=>{if(confirm('Remover item?')){await call('del_compra',{id});await recarregar()}};

// ---------- REFERÊNCIA (ELÉTRICA) ----------
function loadRef(){
  const r=DADOS.referencia||{};
  $('#imgFusPainel').src='img/fus_painel.jpg';
  $('#imgFusMotor').src='img/fus_motor.jpg';
  $('#imgReleEsq').src='img/rele_esq.jpg';
  $('#imgReleDir').src='img/rele_dir.jpg';
  renderRefFus();
  $('#tabReleEsq').innerHTML=releRows(RELES.esq);
  $('#tabReleDir').innerHTML=releRows(RELES.dir);
  setModoRef(_modoRef);
}
function releRows(rows){
  if(!rows||!rows.length)return'<tr><td>Sem dados.</td></tr>';
  return '<tr><th>#</th><th>Descrição</th></tr>'+
    rows.map(r=>`<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('');
}
function renderRefFus(){
  const L=_listaFusiveis(),E=_estadoFus();
  const rows=lista=>lista.length?lista.map(f=>{
    const aus=(E[f.chave]||{}).estado==='ausente';
    return `<tr class="${aus?'ref-ausente':''}"><td>${String((DADOS.referencia||{})[f.cx==='p'?'fusiveis_painel':'fusiveis_motor'].find(x=>String(x[1]).trim()===f.n&&_ampDe(x[0])===f.amp)?.[0]||'').replace(/\n/g,'<br>')}</td><td>${f.n}</td><td>${f.desc}${aus?' <span class="fus-tag t-ausente">não existe no carro</span>':''}</td></tr>`;
  }).join(''):'<tr><td>Sem dados.</td></tr>';
  $('#refPainel').innerHTML=rows(L.p);
  $('#refMotor').innerHTML=rows(L.m);
}
function refRows(rows){
  if(!rows||!rows.length)return'<tr><td>Sem dados.</td></tr>';
  return rows.map(r=>`<tr>${r.map(c=>`<td>${c||''}</td>`).join('')}</tr>`).join('');
}

// ---------- DIAGNÓSTICO DE FUGA DE CORRENTE ----------
// Etapa 1: carro desligado, multímetro em V DC (preta no terra), vermelha nos
//          pontos de teste do fusível -> 0 V (✓) ou 12 V (⚡ energizado).
// Etapa 2: amperímetro em série no negativo; retira um ⚡ por vez; se a fuga
//          cai, marca 🎯 (causa).
// Estado na coleção checklist, chaves "fus_p_<n>_<A>" / "fus_m_<n>_<A>".
// Posição de cada fusível nas fotos (% de x, y, largura, altura).
const FUS_POS={p:{"1":[7.33,34.32,3.17,21.36],"2":[10.83,34.32,3.17,21.36],"3":[14.33,34.32,3.17,21.36],"4":[17.83,34.32,3.17,21.36],"5":[21.33,34.32,3.17,21.36],"6":[24.92,34.32,3.17,21.36],"7":[28.42,34.32,3.17,21.36],"8":[32.0,34.32,3.17,21.36],"9":[35.5,34.32,3.17,21.36],"10":[39.08,34.32,3.17,21.36],"11":[42.58,34.32,3.17,21.36],"12":[46.08,34.32,3.17,21.36],"13":[7.33,57.5,3.17,21.36],"14":[10.83,57.5,3.17,21.36],"15":[14.33,57.5,3.17,21.36],"16":[17.83,57.5,3.17,21.36],"17":[21.33,57.5,3.17,21.36],"18":[24.92,57.5,3.17,21.36],"19":[28.42,57.5,3.17,21.36],"20":[32.0,57.5,3.17,21.36],"21":[35.5,57.5,3.17,21.36],"22":[39.08,57.5,3.17,21.36],"23":[42.58,57.5,3.17,21.36],"24":[46.08,57.5,3.17,21.36],"25":[55.58,34.32,3.17,21.36],"26":[59.08,34.32,3.17,21.36],"27":[62.58,34.32,3.17,21.36],"28":[66.08,34.32,3.17,21.36],"29":[69.58,34.32,3.17,21.36],"30":[73.08,34.32,3.17,21.36],"31":[76.58,34.32,3.17,21.36],"32":[80.08,34.32,3.17,21.36],"33":[83.58,34.32,3.17,21.36],"34":[87.08,34.32,3.17,21.36],"35":[90.58,34.32,3.17,21.36],"36":[94.08,34.32,3.17,21.36],"37":[55.58,57.5,3.17,21.36],"38":[59.08,57.5,3.17,21.36],"39":[62.58,57.5,3.17,21.36],"40":[66.08,57.5,3.17,21.36],"41":[69.58,57.5,3.17,21.36],"42":[73.08,57.5,3.17,21.36],"43":[76.58,57.5,3.17,21.36],"44":[80.08,57.5,3.17,21.36],"45":[83.58,57.5,3.17,21.36],"46":[87.08,57.5,3.17,21.36],"47":[90.58,57.5,3.17,21.36],"48":[94.08,57.5,3.17,21.36]},m:{"13":[6.18,29.58,8.91,4.82],"12":[6.18,40.68,8.91,4.82],"11":[6.18,53.22,8.91,4.82],"9":[6.18,76.05,8.91,4.82],"8":[6.18,86.98,8.91,4.82],"7":[27.18,17.68,5.64,30.55],"5":[49.27,17.68,5.64,30.55],"4":[59.73,17.68,5.64,30.55],"3":[71.27,17.68,5.64,30.55],"2":[81.73,17.68,5.64,30.55],"1":[91.73,17.68,5.64,30.55]}};
let _modoRef=localStorage.getItem('modoRef')||'ref';
let _filtroDiag=localStorage.getItem('filtroDiag')||'todos';
let _selFus=null;
const DICA_FUS={
  p:{
    2:['susp','Painel/conveniência/rádio: suspeito se houver acessório instalado'],
    5:['susp','Rádio: multimídia e câmeras costumam puxar daqui'],
    16:['susp','Central de conveniência (trava/alarme)'],
    22:['susp','Central de conveniência (trava/alarme)'],
    20:['susp','Tomada 12 V: veja se há algo plugado ou ligado nela'],
    48:['susp','Tomada 12 V: veja se há algo plugado ou ligado nela'],
    27:['susp','Luz interna traseira: interruptor de porta/porta-malas'],
    39:['susp','Luz interna/porta-malas/porta-luvas: clássico de fuga'],
    41:['susp','Buzina/relé'],
    8:['vago','Teto solar: provavelmente vago no Fox 1.0'],
    9:['vago','Câmbio automático: provavelmente vago'],
    13:['vago','Câmbio automático: provavelmente vago'],
    19:['vago','Câmbio automático: provavelmente vago'],
    21:['naomexer','Airbag: pode medir, mas não retire'],
    18:['chave'],26:['chave'],29:['chave'],30:['chave'],33:['chave'],34:['chave'],
    37:['chave'],38:['chave'],42:['chave'],44:['chave'],45:['chave']
  },
  m:{
    1:['vago','Vago'],4:['vago','Vago'],8:['vago','Câmbio automático: provavelmente vago'],9:['vago','Câmbio automático: provavelmente vago'],
    2:['susp','Ventoinha 2ª velocidade: relé colado drena muito'],
    5:['susp','Alimenta a caixa do painel: se a fuga cai aqui e em nenhum do painel, há ligação direta'],
    7:['susp','Alternador: diodo em curto drena pela saída B+']
  }
};
const DICA_LBL={susp:'suspeito',chave:'só c/ chave',vago:'vago?',naomexer:'não retirar'};
const EST_LBL={sem:'✓ 0 V',com:'⚡ 12 V',alvo:'🎯 causa',ausente:'⊘ não existe no carro'};
function _ampDe(tipo){const m=String(tipo||'').match(/(\d+(?:[.,]\d+)?)\s*A/);return m?Number(m[1].replace(',','.')):null;}
function _listaFusiveis(){
  const r=DADOS.referencia||{};
  const mk=(cx,rows)=>(rows||[]).map(x=>{
    const n=String(x[1]||'').trim(),amp=_ampDe(x[0]);
    const chave=`fus_${cx}_${n}_${amp??''}`.replace(/[^\w]/g,'');
    return {cx,n,amp,desc:x[2]||'',chave,dica:(DICA_FUS[cx]||{})[n]||null};
  });
  return {p:mk('p',r.fusiveis_painel),m:mk('m',r.fusiveis_motor)};
}
function _estadoFus(){
  const m={};(DADOS.checklist||[]).forEach(c=>{if(String(c.chave).startsWith('fus_'))m[c.chave]=c;});
  return m;
}
function setModoRef(m){
  _modoRef=m;localStorage.setItem('modoRef',m);
  document.querySelectorAll('.ref-modo button').forEach(b=>b.classList.toggle('on',b.dataset.m===m));
  $('#refConteudo').style.display=m==='ref'?'':'none';
  $('#diagFuga').style.display=m==='diag'?'':'none';
  if(m==='diag')renderDiag(); else renderRefFus();
}
function setFiltroDiag(f){_filtroDiag=f;localStorage.setItem('filtroDiag',f);renderDiag();}
function _botoesEstado(f,s){
  const ener=s==='com'||s==='alvo';
  return `<button class="fus-b ${s?'on-'+s:''}" onclick="ciclarFus('${f.chave}')" title="Toque para alternar: pendente → 0 V → 12 V → não existe">${s==='sem'?'✓':(ener?'⚡':(s==='ausente'?'⊘':'○'))}</button>
    ${ener?`<button class="fus-b alvo ${s==='alvo'?'on-alvo':''}" onclick="alvoFus('${f.chave}')" title="Retirei este fusível e a fuga caiu">🎯</button>`:''}`;
}
function renderDiag(){
  const L=_listaFusiveis(),E=_estadoFus();
  const todos=[...L.p,...L.m];
  const st=f=>(E[f.chave]||{}).estado||'';
  const nVer=todos.filter(st).length;
  const nCom=todos.filter(f=>st(f)==='com'||st(f)==='alvo').length;
  const nAlvo=todos.filter(f=>st(f)==='alvo').length;
  const nAus=todos.filter(f=>st(f)==='ausente').length;
  const passa=f=>_filtroDiag==='todos'||(_filtroDiag==='pend'&&!st(f))||(_filtroDiag==='com'&&(st(f)==='com'||st(f)==='alvo'))||(_filtroDiag==='susp'&&f.dica&&f.dica[0]==='susp');
  const tags=f=>{const d=f.dica;return `${d?`<span class="fus-tag t-${d[0]}">${DICA_LBL[d[0]]}</span>`:''}${d&&d[1]?`<span class="fus-dica">${d[1]}</span>`:''}`;};
  const linha=f=>{
    const e=E[f.chave]||{},s=e.estado||'';
    const d=f.dica;
    return `<div class="fus ${s?'fus-'+s:''} ${_selFus===f.chave?'fus-sel':''} ${d&&(d[0]==='chave'||d[0]==='vago')?'fus-apagado':''}" id="row_${f.chave}">
      <button class="fus-n" onclick="selFus('${f.chave}',true)" title="Mostrar na foto"><b>${f.n}</b><span>${f.amp!=null?f.amp+'A':''}</span><i>📍</i></button>
      <div class="fus-body" onclick="this.classList.toggle('aberto')">
        <div class="fus-desc">${f.desc}</div>
        <div class="fus-tags">${tags(f)}${e.data&&s?`<span class="fus-data">${fmtData(e.data)}</span>`:''}</div>
      </div>
      <div class="fus-acts">${_botoesEstado(f,s)}</div>
    </div>`;
  };
  const mapa=(img,lista,cx)=>{
    const pos=FUS_POS[cx]||{};
    const sel=lista.find(f=>f.chave===_selFus);
    return `<div class="fmapa-scroll"><div class="fmapa fmapa-${cx}">
      <img src="${img}" alt="" draggable="false">
      ${lista.filter(f=>pos[f.n]).map(f=>{const p=pos[f.n],s=st(f);
        return `<div class="slot ${s?'s-'+s:''} ${_selFus===f.chave?'s-sel':''}" style="left:${p[0]}%;top:${p[1]}%;width:${p[2]}%;height:${p[3]}%"
          onclick="selFus('${f.chave}',false)" title="${f.n} · ${f.amp}A"><span>${f.n}</span></div>`;}).join('')}
    </div></div>
    ${sel?`<div class="fus-card" id="card_${cx}">
      <div class="fus-card-top"><b>${sel.n}</b><span>${sel.amp!=null?sel.amp+'A':''}</span>
        <div class="fus-card-st">${st(sel)?EST_LBL[st(sel)]:'pendente'}</div>
        <button class="fus-card-x" onclick="selFus(null)">×</button></div>
      <div class="fus-card-desc">${sel.desc}</div>
      <div class="fus-tags">${tags(sel)}</div>
      <div class="fus-card-acts">
        <button class="fc-b ${st(sel)==='sem'?'on-sem':''}" onclick="setEstFus('${sel.chave}','sem')">✓ 0 V</button>
        <button class="fc-b ${st(sel)==='com'?'on-com':''}" onclick="setEstFus('${sel.chave}','com')">⚡ 12 V</button>
        <button class="fc-b ${st(sel)==='alvo'?'on-alvo':''}" onclick="setEstFus('${sel.chave}','alvo')" title="Retirei e a fuga caiu">🎯 Causa</button>
        <button class="fc-b ${st(sel)==='ausente'?'on-ausente':''}" onclick="setEstFus('${sel.chave}','ausente')" title="Este fusível aparece na foto mas não existe no meu carro">⊘ Não existe</button>
      </div>
    </div>`:`<div class="fmapa-dica">Toque num fusível da foto para ver o que ele faz e marcar.</div>`}`;
  };
  const caixa=(titulo,img,lista,cx)=>{
    const vis=lista.filter(passa);
    const nv=lista.filter(st).length,nc=lista.filter(f=>st(f)==='com'||st(f)==='alvo').length;
    const aberto=localStorage.getItem('diagCx_'+cx)!=='0';
    return `<details class="dobra diag-cx" ${aberto?'open':''} ontoggle="localStorage.setItem('diagCx_${cx}',this.open?'1':'0')">
      <summary><span>${titulo}</span><span class="pill">${nv}/${lista.length}</span>${nc?`<span class="pill pill-red">⚡ ${nc}</span>`:''}</summary>
      ${mapa(img,lista,cx)}
      <div class="fus-lista">${vis.length?vis.map(linha).join(''):'<div class="empty" style="padding:14px">Nada neste filtro.</div>'}</div>
    </details>`;
  };
  const fb=(v,t)=>`<button class="${_filtroDiag===v?'on':''}" onclick="setFiltroDiag('${v}')">${t}</button>`;
  $('#diagFuga').innerHTML=`
    <details class="diag-como">
      <summary>Como medir</summary>
      <ol>
        <li><b>Etapa 1 — quem tem tensão.</b> Carro desligado e trancado, chave fora. Multímetro em <b>V DC</b>, ponta preta no terra (negativo da bateria ou lata), vermelha nos dois pontinhos de teste no topo do fusível.</li>
        <li>0 V → <b>✓</b>. 12 V → <b>⚡</b> (circuito vivo com o carro desligado, candidato à fuga). Se der 12 V num pontinho e 0 V no outro, o fusível está queimado.</li>
        <li><b>Etapa 2 — quem consome.</b> Amperímetro em série no negativo da bateria e espere uns 30 min para os módulos dormirem. Retire um ⚡ por vez: se a corrente cair, marque <b>🎯</b>.</li>
      </ol>
      <p>No mapa: toque num fusível para ver o que ele faz. Na lista: toque no número 📍 para achá-lo na foto. Tags <i>só c/ chave</i> e <i>vago?</i> são palpites.</p>
    </details>
    <div class="diag-resumo">
      <div><b>${nVer}</b>/${todos.length}<span>verificados</span></div>
      <div class="${nCom?'r':''}"><b>${nCom}</b><span>com 12 V</span></div>
      ${nAlvo?`<div class="r"><b>${nAlvo}</b><span>🎯 causa</span></div>`:''}
      ${nAus?`<div><b>${nAus}</b><span>⊘ não existem</span></div>`:''}
      <button class="addbtn" onclick="novaRodadaDiag()">↺ Nova rodada</button>
    </div>
    <div class="filter">${fb('todos','Todos')}${fb('susp','Suspeitos')}${fb('pend','Pendentes')}${fb('com','Com 12 V ⚡')}</div>
    ${caixa('Caixa do painel','img/fus_painel.jpg',L.p,'p')}
    ${caixa('Caixa do motor (bateria)','img/fus_motor.jpg',L.m,'m')}`;
}
// Seleciona um fusível: destaca na foto e na lista.
// Vindo da lista (rolar=true) leva a tela até a foto; vindo da foto, mostra o cartão.
function selFus(chave,rolar){
  _selFus=(chave&&_selFus===chave&&!rolar)?null:chave;
  renderDiag();
  if(!_selFus)return;
  const cx=_selFus.split('_')[1];
  const det=document.querySelector(`.diag-cx:nth-of-type(${cx==='p'?1:2})`);
  const slot=document.querySelector('.slot.s-sel');
  if(slot){
    // centraliza o fusível na rolagem horizontal da foto (celular)
    const sc=slot.closest('.fmapa-scroll');
    if(sc)sc.scrollLeft=slot.offsetLeft+slot.offsetWidth/2-sc.clientWidth/2;
    if(rolar){
      const y=sc.getBoundingClientRect().top+window.scrollY-($('header').offsetHeight+10);
      window.scrollTo({top:y,behavior:'smooth'});
    }
  }
}
function _setFusLocal(chave,estado){
  if(!DADOS.checklist)DADOS.checklist=[];
  let c=DADOS.checklist.find(x=>x.chave===chave);
  if(!c){c={chave};DADOS.checklist.push(c);}
  c.estado=estado||null;c.mv=null;c.data=estado?hoje():null;
}
function setEstFus(chave,estado){
  const antes=(_estadoFus()[chave]||{}).estado||null;
  const novo=antes===estado?null:estado;                 // tocar de novo desmarca
  _setFusLocal(chave,novo);renderDiag();
  call('set_fusivel',{chave,estado:novo,mv:null,data:hoje()}).catch(()=>{
    _setFusLocal(chave,antes);renderDiag();toast('Falha ao salvar — tente de novo');
  });
}
// Botão único da lista: pendente → 0 V → 12 V → pendente.
function ciclarFus(chave){
  const s=(_estadoFus()[chave]||{}).estado||'';
  const prox={'':'sem',sem:'com',com:'ausente',ausente:'',alvo:''}[s];
  setEstFus(chave,prox||s);  // se prox vazio, setEstFus(s) desmarca
}
function alvoFus(chave){
  const s=(_estadoFus()[chave]||{}).estado||'';
  setEstFus(chave,s==='alvo'?'com':'alvo');
}
function novaRodadaDiag(){
  const E=_estadoFus();
  // "Não existe" é característica do carro: continua marcado entre rodadas.
  const marcados=Object.values(E).filter(c=>c.estado&&c.estado!=='ausente');
  if(!marcados.length){toast('Nada para limpar');return;}
  if(!confirm(`Limpar as ${marcados.length} medições para começar uma nova rodada? (Os marcados como "não existe" continuam.)`))return;
  marcados.forEach(c=>_setFusLocal(c.chave,null));
  _selFus=null;renderDiag();
  Promise.all(marcados.map(c=>call('set_fusivel',{chave:c.chave,estado:null,mv:null})))
    .then(()=>toast('Nova rodada ✓')).catch(()=>{recarregar();toast('Falha ao limpar — recarregando');});
}

// ---------- CARROCERIA (marcador de danos) ----------
const TIPO_COR={amassado:'var(--amber)',riscado:'var(--blue)',danificado:'var(--red)',outro:'var(--muted)'};
const TIPO_LBL={amassado:'A',riscado:'R',danificado:'D',outro:'O'};
function loadCorpo(){
  const danos=DADOS.danos||[];
  $('#nDanos').textContent=danos.length;
  document.querySelectorAll('.corpo-wrap').forEach(wrap=>{
    const vista=wrap.dataset.vista;
    wrap.querySelector('img').src = vista==='dir' ? 'img/carroceria_dir.png' : 'img/carroceria.jpg';
    const meus=danos.filter(d=>(d.vista||'esq')===vista);
    wrap.querySelector('.marcadores').innerHTML=meus.map(d=>
      `<div class="mark" style="left:${d.x}%;top:${d.y}%;background:${TIPO_COR[d.tipo]||'var(--muted)'}"
        onclick="verDano(${d.id})" title="${d.tipo}">${TIPO_LBL[d.tipo]||'?'}</div>`).join('');
  });
  $('#listaDanos').innerHTML=danos.length?danos.map(d=>
    `<div class="dano-row">
      <span class="tag" style="background:${TIPO_COR[d.tipo]||'var(--muted)'}"></span>
      <div class="body"><div class="t">${cap(d.tipo)}${d.obs?' — '+d.obs:''}</div>
      <div class="s">${d.vista==='dir'?'Lado direito':'Lado esquerdo'} · registrado em ${fmtData(d.data)}</div></div>
      <button class="x" onclick="delDano(${d.id})">×</button>
    </div>`).join(''):'<div class="empty">Nenhum dano registrado. Toque no carro para adicionar.</div>';
}
function cap(s){return s?s[0].toUpperCase()+s.slice(1):''}

// clique em qualquer das duas vistas -> registrar
document.querySelectorAll('.corpo-wrap').forEach(wrap=>{
  wrap.querySelector('img').addEventListener('click',function(ev){
    const r=wrap.getBoundingClientRect();
    const x=((ev.clientX-r.left)/r.width*100).toFixed(2);
    const y=((ev.clientY-r.top)/r.height*100).toFixed(2);
    novoDano(x,y,wrap.dataset.vista);
  });
});
function novoDano(x,y,vista){
  modalForm('Registrar dano',`
    <div class="fg"><label>Tipo</label>
      <select id="d_tipo">
        <option value="amassado">Amassado</option>
        <option value="riscado">Riscado</option>
        <option value="danificado">Danificado</option>
        <option value="outro">Outro</option>
      </select></div>
    <div class="fg"><label>Observação (opcional)</label><input id="d_obs" placeholder="ex.: porta dianteira direita"></div>`,
    async()=>{await call('add_dano',{vista,x,y,tipo:$('#d_tipo').value,obs:$('#d_obs').value,data:hoje()});
      fecharModal();toast('Dano registrado ✓');await recarregar();}
  );
}
function verDano(id){
  const d=(DADOS.danos||[]).find(x=>String(x.id)===String(id));if(!d)return;
  modalForm(cap(d.tipo),`
    <p style="color:var(--muted);font-size:14px;margin-bottom:6px">${d.obs||'Sem observação.'}</p>
    <p style="color:var(--faint);font-size:13px">Registrado em ${fmtData(d.data)}</p>`,
    async()=>{fecharModal();}, async()=>{await call('del_dano',{id});fecharModal();toast('Dano removido');await recarregar();});
}
const delDano=async id=>{if(confirm('Remover este dano?')){await call('del_dano',{id});await recarregar()}};


// ---------- KM editar ----------
$('#kmEdit').onclick=()=>{
  modalForm('Atualizar hodômetro',`<div class="fg"><label>KM atual</label>
    <input id="f_km" type="number" value="${Math.round(KM)}" style="font-family:'JetBrains Mono';font-size:20px;font-weight:700"></div>`,
    async()=>{await call('set_km',{km_atual:$('#f_km').value});fecharModal();toast('Hodômetro atualizado');await recarregar();});
};

// ---------- Sair / reconfigurar ----------
$('#btnSair').onclick=()=>{
  if(confirm('Sair da conta Google neste aparelho? Seus dados continuam salvos na nuvem.')){
    localStorage.removeItem('gs_url');localStorage.removeItem('gs_senha');   // restos da versão antiga
    fbLogout().then(()=>location.reload()).catch(()=>location.reload());
  }
};

// ---------- app abre sem internet (service worker) ----------
if('serviceWorker' in navigator){
  window.addEventListener('load',()=>{
    navigator.serviceWorker.register('sw.js').catch(e=>console.warn('SW não registrado:',e));
  });
}

// ---------- modal ----------
function modalForm(titulo,html,onSave,onDel){
  $('#modal').innerHTML=`<h3>${titulo}</h3>${html}<div class="mbtns">
    ${onDel?'<button class="cancel" id="mDel" style="color:var(--red)">Excluir</button>':''}
    <button class="cancel" id="mCancel">Cancelar</button>
    <button class="save" id="mSave">Salvar</button></div>`;
  $('#ov').classList.add('on');
  $('#mCancel').onclick=fecharModal;
  $('#mSave').onclick=async()=>{
    const b=$('#mSave');b.disabled=true;b.textContent='Salvando...';
    try{ await onSave(); }
    catch(e){ toast('Erro ao salvar'); b.disabled=false; b.textContent='Salvar'; console.error(e); }
  };
  if(onDel)$('#mDel').onclick=onDel;
}
function fecharModal(){$('#ov').classList.remove('on')}
$('#ov').onclick=e=>{if(e.target.id==='ov')fecharModal()};
function hoje(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}

// ---------- inicialização / login Firebase ----------
$('#cfgBtn').onclick=async()=>{
  const erro=$('#setupErro');erro.style.display='none';
  const btn=$('#cfgBtn');btn.disabled=true;btn.textContent='Abrindo o Google...';
  try{
    await fbLogin();   // popup do Google; a sessão fica salva; onAuth cuida do resto
  }catch(e){
    erro.style.display='block';
    erro.textContent=(e&&e.code==='auth/popup-closed-by-user')?'Login cancelado.':'Não consegui entrar com o Google. Tente de novo.';
    btn.disabled=false;btn.textContent='Entrar com Google';
  }
};

// Reage ao estado de login: entrou -> carrega e mostra; saiu -> mostra login.
fbOnAuth(async(user)=>{
  if(user){
    try{
      await recarregar();
      document.body.classList.add('pronto');
      loadDash();
    }catch(e){
      const erro=$('#setupErro');
      erro.style.display='block';
      erro.textContent='Conectei, mas falhei ao carregar os dados. Tente recarregar a página.';
    }
  }else{
    document.body.classList.remove('pronto');
    const btn=$('#cfgBtn');if(btn){btn.disabled=false;btn.textContent='Entrar com Google';}
  }
});
