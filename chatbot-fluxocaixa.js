const TOKEN        = '';
const PHONE_ID     = '';
const VERIFY_TOKEN = '';
const TZ           = 'America/Sao_Paulo';

const ABA_ENTRADA  = 'Entradas';
const ABA_CREDITO  = 'Cartão de Crédito';
const ABA_DINHEIRO = 'Dinheiro';


const NOMES = ['','jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];

// ============ Webhook ============
function doGet(e){
  const p = e.parameter;
  if (p['hub.verify_token'] === VERIFY_TOKEN)
    return ContentService.createTextOutput(p['hub.challenge']);
  return ContentService.createTextOutput('erro');
}
 
function doPost(e){
  try{
    const value = JSON.parse(e.postData.contents).entry[0].changes[0].value;
    if (!value.messages) return ok();
    const m = value.messages[0];
    let txt = '';
    if (m.type === 'text') txt = m.text.body;
    else if (m.type === 'interactive'){
      const it = m.interactive;
      txt = (it.button_reply && it.button_reply.id) || (it.list_reply && it.list_reply.id) || '';
    }
    processar(m.from, txt);
  }catch(err){}
  return ok();
}
 
function ok(){ return ContentService.createTextOutput('ok'); }
 
// ============ Conversa ============
function processar(de, input){
  const txt = (input || '').trim();
 
  // encerrar (de qualquer lugar)
  if (/^(0|sair|encerrar|fim|tchau|finalizar)$/i.test(txt)) return encerrar(de);
 
  const estado = getEstado(de);
  if (!estado || /^(oi|olá|ola|menu|inicio|início|começar|comecar|cancelar)$/i.test(txt))
    return menuInicial(de);
 
  switch (estado.step){
    case 'MENU':          return escolherTipo(de, txt);
    case 'ENTRADA_INPUT': return lancarEntrada(de, txt);
    case 'SAIDA_METODO':  return escolherMetodo(de, txt);
    case 'SAIDA_LOCAL':   return escolherLocal(de, txt, estado.data);
    case 'SAIDA_VALOR':   return lancarValor(de, txt, estado.data);
    case 'SAIDA_FATURA':  return definirFatura(de, txt, estado.data);
    default:              return menuInicial(de);
  }
}
 
function menuInicial(de){
  setEstado(de, { step:'MENU' });
  enviar(de, 'O que deseja lançar?\n\n1 - Entrada 💰\n2 - Saída 🛒\n0 - Encerrar ❌\n\nDigite o número');
}
 
function encerrar(de){
  PropertiesService.getScriptProperties().deleteProperty('estado_'+de);
  enviar(de, '👋 Chat encerrado.\nMande "oi" quando quiser lançar de novo.');
}
 
function escolherTipo(de, txt){
  const t = txt.toLowerCase();
  if (t==='1' || t==='entrada'){
    setEstado(de, { step:'ENTRADA_INPUT' });
    return enviar(de, 'ENTRADA 💰\n\nEnvie: 220 (hoje)\nou: 23/06 220 (dia específico)\n\n0 - Encerrar');
  }
  if (t==='2' || t==='saida' || t==='saída'){
    setEstado(de, { step:'SAIDA_METODO' });
    return enviar(de, 'SAÍDA 🛒\n\nPagou como?\n1 - Dinheiro\n2 - Crédito\n0 - Encerrar');
  }
  return enviar(de, 'Digite 1 (Entrada), 2 (Saída) ou 0 (Encerrar).');
}
 
// ============ ENTRADA (aba Entradas, jan=B) ============
function lancarEntrada(de, txt){
  const r = parseEntrada(txt);
  if (r.erro) return enviar(de, r.erro);
 
  const col = r.mes + 1;   // jan=B(2) ... dez=M(13)
  const aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ABA_ENTRADA);
  if (!aba) return enviar(de, `Não achei a aba "${ABA_ENTRADA}".`);
 
  const dias = aba.getRange(1, 1, aba.getLastRow()).getValues();
  for (let i=0;i<dias.length;i++){
    if (mesmoDia(dias[i][0], r.dia)){
      const cel = aba.getRange(i+1, col);
      const novo = (parseFloat(cel.getValue())||0) + r.valor;
      cel.setValue(novo);
      enviar(de, `✅ Entrada dia ${r.dia} (${NOMES[r.mes]}): +${fmt(r.valor)} = ${fmt(novo)}`);
      return menuInicial(de);
    }
  }
  enviar(de, `Dia ${r.dia} não encontrei na coluna A.`);
  return menuInicial(de);
}
 
function parseEntrada(texto){
  const t = texto.trim().split(/\s+/).filter(Boolean);
  let dia, mes, valorTok;
  if (t.length === 1){
    if (t[0].indexOf('/') >= 0) return { erro:'Faltou o valor. Ex: 23/06 220' };
    dia = parseInt(Utilities.formatDate(new Date(), TZ, 'd'));
    mes = mesAtual();
    valorTok = t[0];
  } else {
    const md = t[0].match(/^(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?$/);
    const dn = t[0].match(/^(\d{1,2})$/);
    if (md){ dia=parseInt(md[1]); mes=parseInt(md[2]); valorTok=t[1]; }
    else if (dn){ dia=parseInt(dn[1]); mes=mesAtual(); valorTok=t[1]; }
    else return { erro:'Formato: 220   ou   23/06 220' };
  }
  const valor = paraNumero(valorTok);
  if (isNaN(valor)) return { erro:'Valor inválido. Ex: 220 ou 23/06 220' };
  if (mes < 1 || mes > 12) return { erro:'Mês inválido' };
  return { dia, mes, valor };
}
 
// ============ SAÍDA ============
function escolherMetodo(de, txt){
  const t = txt.toLowerCase();
  let metodo, aba;
  if (t==='1' || t.indexOf('dinheiro')>=0){ metodo='Dinheiro'; aba=ABA_DINHEIRO; }
  else if (t==='2' || t.indexOf('cred')>=0 || t.indexOf('créd')>=0){ metodo='Crédito'; aba=ABA_CREDITO; }
  else return enviar(de, 'Digite 1 (Dinheiro), 2 (Crédito) ou 0 (Encerrar).');
 
  setEstado(de, { step:'SAIDA_LOCAL', data:{ metodo, aba } });
  const lista = listaLocais(aba).map(l=>l.nome).join(', ') || '(nenhum)';
  const extra = metodo==='Crédito' ? '\nParcelado: shopee 258,90 5x' : '';
  enviar(de, `SAÍDA - ${metodo} 🛒\n\nLocais disponíveis (só estes):\n${lista}\n\nEnvie: local valor${extra}\nEx: shopee 99,16`);
}
 
function escolherLocal(de, txt, data){
  const p = separarLocalValorParcelas(txt);
  if (!p.local) return enviar(de, 'Não entendi o local. Ex: shopee 99,16');
 
  const achado = acharLocal(data.aba, p.local);
  if (!achado){
    const lista = listaLocais(data.aba).map(l=>l.nome).join(', ');
    return enviar(de, `❌ "${p.local}" não está na lista.\n\nUse um destes:\n${lista}`);
  }
  data.local = achado.nome;
  data.linha = achado.linha;
  data.parcelas = (data.metodo === 'Crédito') ? p.parcelas : 1; // parcelamento só no crédito
 
  if (p.valor === null || isNaN(p.valor)){
    setEstado(de, { step:'SAIDA_VALOR', data });
    const obs = data.parcelas > 1 ? ` (em ${data.parcelas}x)` : '';
    return enviar(de, `Local: ${achado.nome}.\nQual o valor?${obs} Ex: 99,16`);
  }
  data.valor = p.valor;
  return aposValor(de, data);
}
 
function lancarValor(de, txt, data){
  const valor = paraNumero(txt.trim().split(/\s+/)[0]);
  if (isNaN(valor)) return enviar(de, 'Valor inválido. Ex: 99,16');
  data.valor = valor;
  return aposValor(de, data);
}
 
// decide: crédito pergunta fatura; dinheiro grava no mês atual
function aposValor(de, data){
  if (data.metodo === 'Crédito'){
    setEstado(de, { step:'SAIDA_FATURA', data });
    const obs = data.parcelas > 1
      ? `\n(${data.parcelas}x de ${fmt(round2(data.valor/data.parcelas))}, a partir do mês escolhido)`
      : '';
    return enviar(de, `Entra em qual fatura?${obs}\n1 - Esta (mês atual)\n2 - Próxima\n0 - Encerrar`);
  }
  // Dinheiro
  enviar(de, gravarParcelado(data.aba, data.linha, data.local, 'Dinheiro', data.valor, 1, mesAtual()));
  return menuInicial(de);
}
 
function definirFatura(de, txt, data){
  const t = String(txt).toLowerCase();
  let inicio = mesAtual();
  if (t==='2' || t.indexOf('prox')>=0 || t.indexOf('próx')>=0) inicio = inicio + 1;
  if (inicio > 12) inicio = 12;
  enviar(de, gravarParcelado(data.aba, data.linha, data.local, 'Crédito', data.valor, data.parcelas, inicio));
  return menuInicial(de);
}
 
// grava 1x ou Nx (divide o valor total nas parcelas), a partir de mesInicial
function gravarParcelado(abaName, linha, local, metodo, total, parcelas, mesInicial){
  const aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(abaName);
  const parcela = round2(total / parcelas);
  const ultima  = round2(total - parcela * (parcelas - 1)); // ajuste de centavos
  let feitas = 0, ultimoMes = mesInicial;
 
  for (let i=0;i<parcelas;i++){
    const mes = mesInicial + i;
    if (mes > 12) break;                 // não passa de dezembro
    const col = mes + 2;                 // jan=C(3) ... dez=N(14)
    const cel = aba.getRange(linha, col);
    const v = (i === parcelas - 1) ? ultima : parcela;
    cel.setValue((parseFloat(cel.getValue())||0) + v);
    feitas++; ultimoMes = mes;
  }
 
  if (parcelas === 1)
    return `✅ ${local} (${metodo}) ${NOMES[mesInicial]}: +${fmt(total)}.`;
 
  let msg = `✅ ${local} (${metodo}): ${parcelas}x de ${fmt(parcela)} (total ${fmt(total)})\nFatura ${NOMES[mesInicial]} → ${NOMES[ultimoMes]}.`;
  if (feitas < parcelas) msg += `\n⚠️ ${parcelas-feitas} parcela(s) passam de dezembro e não couberam.`;
  return msg;
}
 
// ============ Locais ============
function listaLocais(abaName){
  const aba = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(abaName);
  if (!aba) return [];
  const vals = aba.getRange(1, 1, aba.getLastRow()).getValues();
  let limite = vals.length;
  for (let i=0;i<vals.length;i++){
    if (String(vals[i][0]).toLowerCase().indexOf('total de despesas') >= 0){ limite = i; break; }
  }
  const out = [];
  for (let i=2;i<limite;i++){           // a partir da linha 3
    const nome = String(vals[i][0]).trim();
    if (nome) out.push({ nome, linha:i+1 });
  }
  return out;
}
 
function acharLocal(abaName, local){
  const locais = listaLocais(abaName);
  const alvo = semAcento(local);
  for (const l of locais) if (semAcento(l.nome) === alvo) return l;
  for (const l of locais){ const n = semAcento(l.nome); if (n.indexOf(alvo)>=0 || alvo.indexOf(n)>=0) return l; }
  return null;
}
 
function separarLocalValorParcelas(txt){
  let t = txt.toLowerCase().split(/\s+/).filter(Boolean)
            .filter(w => !['compra','comprei','gasto','gastei','paguei'].includes(w));
  let parcelas = 1, ip = -1;
  for (let i=0;i<t.length;i++){
    const m = t[i].match(/^(\d+)x$/);
    if (m){ parcelas = parseInt(m[1]); ip = i; break; }
  }
  if (ip >= 0) t.splice(ip, 1);
 
  let valor = null, iv = -1;
  for (let i=t.length-1;i>=0;i--){
    if (/\d/.test(t[i])){ const n = paraNumero(t[i]); if (!isNaN(n)){ valor=n; iv=i; break; } }
  }
  if (iv >= 0) t.splice(iv, 1);
  return { local: t.join(' ').trim(), valor, parcelas };
}
 
// ============ Utilitários ============
function mesAtual(){ return parseInt(Utilities.formatDate(new Date(), TZ, 'M')); }
 
function mesmoDia(celula, dia){
  if (celula instanceof Date) return celula.getDate() === parseInt(dia);
  const a = parseInt(celula), b = parseInt(dia);
  if (!isNaN(a) && !isNaN(b)) return a === b;
  return String(celula).trim() === String(dia).trim();
}
 
function paraNumero(s){
  s = String(s).trim();
  if (s.indexOf(',') >= 0) return parseFloat(s.replace(/\./g,'').replace(',','.'));
  return parseFloat(s);
}
 
function semAcento(s){
  return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
}
 
function round2(n){ return Math.round(n*100)/100; }
 
function fmt(n){
  return Number(n).toLocaleString('pt-BR', { minimumFractionDigits:2, maximumFractionDigits:2 });
}
 
function getEstado(de){
  const raw = PropertiesService.getScriptProperties().getProperty('estado_'+de);
  return raw ? JSON.parse(raw) : null;
}
function setEstado(de, obj){
  PropertiesService.getScriptProperties().setProperty('estado_'+de, JSON.stringify(obj));
}
 
// ============ Envio WhatsApp ============
function enviar(para, texto){
  UrlFetchApp.fetch(`https://graph.facebook.com/v22.0/${PHONE_ID}/messages`, {
    method:'post', contentType:'application/json',
    headers:{ Authorization:'Bearer '+TOKEN },
    payload: JSON.stringify({ messaging_product:'whatsapp', to:para, text:{ body:texto } }),
    muteHttpExceptions:true
  });
}
