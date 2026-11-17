# Resultado dos Testes E2E — ORBIS

Trabalho B2 — Testes End-to-End com IA e Playwright Visual.

| Item | Valor |
|---|---|
| Data | 13/11/2026 |
| IA | Claude Code (Claude Opus 5.5) |
| Ponte IA ↔ navegador | Playwright MCP (`@playwright/mcp`, capacidade `vision` ativa) |
| Navegador | Chromium (Playwright), modo visível, viewport 1280x720 |
| Sistema testado | Frontend `http://localhost:5173` (Vite) + Backend `http://127.0.0.1:5000` (Flask) |
| Gravação | OBS Studio (tela inteira, controlado via WebSocket); salvamento de senha do navegador de testes desativado para não cobrir a tela |
| Plano seguido | [`PLANO_TESTES_E2E.md`](PLANO_TESTES_E2E.md) |
| Usuário de teste | `teste.e2e.202611131935@orbis.test` (fictício) |

## Resumo

| Teste | Status | Duração aprox. |
|---|---|---|
| T1 — Cadastro, logout e login | ✅ Passou | ~25 s |
| T2 — Criar mapa natal pelo assistente | ✅ Passou | ~20 s |
| T3 — Explorar o mapa e as ferramentas | ✅ Passou | ~35 s |

**Resultado geral: 3 de 3 testes aprovados.** Os testes foram executados três vezes (um ensaio, uma gravação descartada por causa do popup "Salvar senha?" do navegador e a gravação final), sempre com o mesmo resultado. Os dados e as evidências abaixo são da execução gravada. Nenhum erro de console além do 401 esperado no caso de senha incorreta.

---

## T1 — Cadastro, logout e login

**Objetivo:** validar o fluxo completo de autenticação, incluindo a rejeição de senha incorreta.

**Passos executados**
1. Abriu `http://localhost:5173` → redirecionou para `/login`.
2. Clicou em **Criar conta**, preencheu nome `Teste E2E`, e-mail, senha e confirmação, e enviou.
3. Abriu o menu do usuário (ícone de pessoa) e clicou em **Sair**.
4. Tentou entrar com a senha `SenhaErrada123`.
5. Entrou com a senha correta `Orbis@2026`.

| Passo | Esperado | Obtido |
|---|---|---|
| 1 | Redirecionar para `/login` | `/login` ✅ |
| 2 | Ir para `/dashboard` | `/dashboard` com "Seu céu espera para ser traçado" ✅ |
| 3 | Voltar para `/login` | `/login` ✅ |
| 4 | Mensagem de erro e permanecer em `/login` | "E-mail ou senha inválidos." exibida; backend respondeu 401 ✅ |
| 5 | Ir para `/dashboard` | `/dashboard` ✅ |

**Evidências**

![Cadastro preenchido](evidencias/t1-cadastro.png)
![Senha errada recusada](evidencias/t1-senha-errada.png)
![Dashboard após login](evidencias/t1-dashboard.png)

**Observações:** o botão **Sair** fica dentro do menu do usuário, como item de menu (`menuitem`), e não diretamente na barra superior. A IA o localizou pela árvore de acessibilidade.
Em uma das execuções anteriores, ao abrir o ORBIS o app foi direto para o dashboard: a sessão anterior continuava ativa, porque "Manter-me conectado" vem marcado por padrão. A IA reconheceu a situação, fez logout e seguiu o roteiro. Isso confirma que a sessão persistente funciona.

**Status: ✅ Passou**

---

## T2 — Criar mapa natal pelo assistente

**Objetivo:** validar o assistente de 3 fases (`/criar-mapa`) até a exibição do mapa calculado.

**Passos executados**
1. No dashboard, clicou em **Criar primeiro mapa**.
2. Fase 01: nome `Mapa Teste E2E`, data `15/03/1995`, horário `14:30` → **Continuar**.
3. Fase 02: país Brasil (já selecionado); digitou `São Paulo` sem escolher sugestão.
4. Clicou na sugestão **São Paulo, SP** → **Revisar Dados**.
5. Finalização: conferiu o resumo → **Calcular Meu Mapa**.
6. Abriu **Mapa Natal → Meus mapas**.

| Passo | Esperado | Obtido |
|---|---|---|
| 2 | Avançar para "Fase 02" | "Fase 02 — Ponto de Observação" ✅ |
| 3 | Não permitir avançar sem cidade selecionada | Sugestões exibidas; botão **Revisar Dados** desabilitado (`disabled = true`) ✅ |
| 4 | Mostrar "Finalização" | "Sincronizar Astros" com o resumo ✅ |
| 5 | Mapa calculado exibido | `/mapa/36`: Sol em Peixes 24°39', Lua em Virgem, Ascendente em Câncer, roda e aspectos ✅ |
| 6 | Mapa listado | "Mapa Teste E2E — São Paulo, SP — 15/03/1995" ✅ |

**Evidências**

![Fase 01](evidencias/t2-fase1.png)
![Cidade sem seleção](evidencias/t2-cidade-sem-selecao.png)
![Resumo](evidencias/t2-resumo.png)
![Mapa calculado](evidencias/t2-mapa.png)
![Meus mapas](evidencias/t2-meus-mapas.png)

**Observações / possíveis melhorias**
- O app foi direto para `/mapa/<id>`, sem passar pela tela `/carregando` prevista no plano. O comportamento é aceitável, mas diverge do plano original.
- No resumo da Finalização, a data aparece como `1995-03-15` (formato ISO). Para o usuário brasileiro, o esperado seria `15/03/1995`, formato que já é usado em "Meus mapas".
- A lista de países contém itens duplicados: **"Curaçao"** e **"Sérvia"** aparecem duas vezes.
- Coerência dos dados: o Sol em ~24° de Peixes é consistente com a data de 15/03/1995.

**Status: ✅ Passou**

---

## T3 — Explorar o mapa e as ferramentas

**Objetivo:** validar a navegação pelas telas que usam os dados do mapa, a troca de tema e o tratamento de rota inválida.

**Passos executados:** navegação apenas pela interface (menu lateral "Detalhes celestes" e menu "Tarot"). Na grade de aspectos, a IA clicou **por coordenada de tela** (x=799, y=306), ou seja, de forma visual, no símbolo do sextil Sol–Urano.

| Tela | Esperado | Obtido |
|---|---|---|
| Dados planetários (`/mapa/posicoes`) | Tabela com planetas, signos e graus | Sol, Lua, Mercúrio, Vênus, Marte (retrógrado), Júpiter, Saturno… ✅ |
| Grade de aspectos (`/mapa/aspectos`) | Grade de aspectos | Grade renderizada; o clique mostrou "Sextil — Sol e Urano — orbe 4.77°" ✅ |
| Casas (`/mapa/casas`) | 12 casas com signos | 12 casas com cúspide, posição e planetas ✅ |
| Retrógrados (`/mapa/retrogrados`) | Conteúdo carregado | Marte em Leão e Plutão, coerentes com a tabela de posições ✅ |
| Arcanos (`/arcanos`) | Conteúdo calculado | Arcano pessoal "6 · Os Enamorados" (1+5+0+3+1+9+9+5 = 33 → 6) ✅ |
| Matriz do destino (`/matriz-do-destino`) | Conteúdo calculado | Octagrama e linha do tempo de 0 a 80 anos ✅ |
| Botão de tema | Alternar tema e manter legibilidade | Alternou de "Nascer do sol" (claro) para "Céu noturno" (escuro), legível; a preferência ficou salva entre as execuções ✅ |
| `/rota-inexistente` | Página de erro | "ERRO 404 · Interferência Cósmica" ✅ |

**Evidências**

![Dados planetários](evidencias/t3-posicoes.png)
![Grade de aspectos](evidencias/t3-aspectos.png)
![Detalhe do aspecto (clique visual)](evidencias/t3-aspecto-detalhe.png)
![Casas](evidencias/t3-casas.png)
![Retrógrados](evidencias/t3-retrogrados.png)
![Arcanos](evidencias/t3-arcanos.png)
![Matriz do destino](evidencias/t3-matriz.png)
![Tema escuro](evidencias/t3-tema.png)
![Página 404](evidencias/t3-404.png)

**Observações / possíveis melhorias**
- Ao navegar entre as telas do mapa, a posição de rolagem anterior é mantida, e a nova página abre com o título parcialmente cortado. Sugestão: rolar para o topo a cada mudança de rota.
- Há rótulos em inglês na interface em português: "HOUSES · …" (Casas) e "RETROGRADES · …" (Retrógrados).
- A página 404 usa um menu diferente do resto do app ("Ephemeris", "Natal", em inglês).

**Status: ✅ Passou**

---

## Síntese geral

- **3/3 testes aprovados.** Os fluxos principais (autenticação, criação de mapa natal e exploração das telas calculadas) funcionaram de ponta a ponta, guiados por uma IA que usou só a interface: cliques, digitação, leitura da árvore de acessibilidade, screenshots e um clique por coordenada.
- **Validações negativas** funcionaram: senha incorreta recusada, cidade não selecionada bloqueada e rota inexistente tratada.
- **Problemas encontrados**, nenhum bloqueante (cosméticos ou de usabilidade):
  1. Países duplicados na lista ("Curaçao", "Sérvia").
  2. Data em formato ISO no resumo da criação do mapa.
  3. Rolagem não reiniciada ao trocar de tela.
  4. Rótulos em inglês ("HOUSES", "RETROGRADES") e menu diferente na página 404.
- **Fora do escopo:** a tela de Interpretações, que depende de uma API paga (OpenRouter).
- **Aprendizado sobre IA + Playwright:** a IA se adaptou a diferenças entre o plano e a interface real. Por exemplo, "Sair" era um item de menu e não um botão, e não havia a tela `/carregando`. Essas diferenças foram registradas como observações, sem quebrar a execução.
