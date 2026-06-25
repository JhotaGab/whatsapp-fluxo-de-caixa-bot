const TOKEN        = ''
const PHONE_ID     = '';
const VERIFY_TOKEN = '';
const TZ           = 'America/Sao_Paulo';

const ABA_ENTRADA  = 'Entradas';
const ABA_CREDITO  = 'Cartão de Crédito';
const ABA_DINHEIRO = 'Dinheiro';


const NOMES = ['','jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];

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

function enviar(para, texto){
  UrlFetchApp.fetch(`https://graph.facebook.com/v22.0/${PHONE_ID}/messages`, {
    method:'post', contentType:'application/json',
    headers:{ Authorization:'Bearer '+TOKEN },
    payload: JSON.stringify({ messaging_product:'whatsapp', to:para, text:{ body:texto } }),
    muteHttpExceptions:true
  });
}
