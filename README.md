# 💰 Bot Financeiro WhatsApp

Chatbot de WhatsApp que registra entradas e saídas direto numa planilha do Google Sheets. Você manda uma mensagem, ele anota.

Feito com **Google Apps Script** + **Google Sheets** + **WhatsApp Cloud API**. Sem servidor, sem mensalidade.

---

## ✨ Funcionalidades

- Registro de **entradas** (receitas) por dia.
- Registro de **saídas** em **Dinheiro** ou **Crédito**.
- **Parcelamento** no crédito: divide o valor nos meses seguintes.
- Pergunta em qual **fatura** entra (mês atual ou próximo).
- Valida o **local**: aceita só os que já existem na planilha.
- **Soma** automática quando já há valor no mesmo dia/mês.
- Menu com **botões** (e fallback por texto).
- Comando para **encerrar** a conversa.

---

## 🧩 Como funciona

```
WhatsApp  →  Webhook (Apps Script)  →  grava na planilha  →  responde
```

A Meta envia cada mensagem para o webhook (Web App do Apps Script). O script lê o texto, grava na célula certa e responde pelo WhatsApp.

---

## 📐 Estrutura da planilha

Três abas no mesmo arquivo:

| Aba | Coluna A | Colunas seguintes |
|-----|----------|-------------------|
| **Entradas** | Dias (1–31) | B–M = meses (jan–dez) |
| **Cartão de Crédito** | Local | B = categoria, C–N = meses |
| **Dinheiro** | Local | B = categoria, C–N = meses |

Nas abas de saída, os locais já devem existir na coluna A. O bot não cria locais novos.

---

## 🚀 Instalação

### 1. Planilha + Apps Script

1. Abra sua planilha no Google Sheets.
2. **Extensões → Apps Script**.
3. Cole o código do projeto.
4. Preencha o bloco de configuração (veja abaixo).
5. **Implantar → Nova implantação → App da Web**.
6. Acesso: **Qualquer pessoa**.
7. Autorize e copie a **URL** (termina em `/exec`).

### 2. Meta (WhatsApp Cloud API)

1. Acesse [developers.facebook.com](https://developers.facebook.com).
2. Crie um app do tipo **WhatsApp**.
3. Em **WhatsApp → Configuração da API**, pegue:
   - **Identificação do número de telefone** (Phone Number ID).
   - **Token de acesso**.
4. Adicione e **verifique** seu número no campo "Para".

### 3. Webhook

1. Em **WhatsApp → Configuração → Webhook → Editar**.
2. **URL de retorno** = a URL do Apps Script.
3. **Token de verificação** = o mesmo do código.
4. **Verificar e salvar**.
5. Assine o campo **messages**.

---

## ⚙️ Configuração

Edite o topo do arquivo:

```js
const TOKEN        = 'SEU_TOKEN';        // token do Meta
const PHONE_ID     = 'SEU_PHONE_ID';     // Identificação do número
const VERIFY_TOKEN = 'meusegredo123';    // senha que você inventa
const TZ           = 'America/Sao_Paulo';

const ABA_ENTRADA  = 'Entradas';
const ABA_CREDITO  = 'Cartão de Crédito';
const ABA_DINHEIRO = 'Dinheiro';
```

> Sempre que alterar o código: **Implantar → Gerenciar implantações → Editar → Nova versão**. A URL não muda.

---

## 💬 Uso

Mande `oi` para abrir o menu.

| Você envia | O bot faz |
|------------|-----------|
| `oi` | abre o menu |
| `220` | entrada no dia de hoje |
| `23/06 220` | entrada no dia 23/06 |
| `shopee 99,16` | gasto à vista (Dinheiro/Crédito) |
| `shopee 258,90 5x` | gasto parcelado em 5x |
| `0` | encerra a conversa |

**Fluxo de saída no crédito:** escolhe local + valor → pergunta a fatura (esta ou próxima) → divide o valor nas parcelas.

Aceita centavos com vírgula (`220,50`) e ignora acento no local (`assai` acha "Assaí").

---

## ⚠️ Observações

- **Número de teste:** envia só para ~5 números cadastrados, e o token expira a cada 24h.
- **Produção:** use um **chip separado**. O número do Cloud API não funciona no WhatsApp normal ao mesmo tempo.
- **Custo:** uso pessoal cabe na cota grátis (conversas de serviço, até 1.000/mês). A Meta exige um cartão cadastrado, mas não cobra dentro da cota.

---

## 🗺️ Próximos passos

- [ ] Criar local novo automaticamente.
- [ ] Mostrar total do mês ao registrar.
- [ ] Lista suspensa de locais por categoria.

---

## 📄 Licença

MIT — use e modifique à vontade.
