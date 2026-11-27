# Roteiro de narração — Testes E2E do ORBIS com IA + Playwright

Duração-alvo: **~5 min 30 s** (folga até 6 min). Cerca de 780 palavras, lidas em ritmo calmo (~140 palavras/min).
Os trechos entre colchetes **[TELA: …]** indicam o que mostrar na edição; não leia em voz alta.

> A gravação bruta (`evidencias/2026-11-13 19-35-20.mp4`) tem cerca de 2 a 2,5 min. As outras cenas
> ficam com os arquivos do projeto, os screenshots ou a gravação desacelerada.

---

## 1. Abertura e projeto (0:00 – 1:00)

[TELA: tela de login do ORBIS ou t1-dashboard.png]

Olá! Neste vídeo eu vou mostrar como fiz testes end-to-end do ORBIS usando uma inteligência artificial
para controlar o navegador.

O ORBIS é uma aplicação web de astrologia. O usuário cria uma conta, informa a data, o horário e a cidade
de nascimento, e o sistema calcula o mapa natal: posições dos planetas, casas, aspectos e retrógrados.
A aplicação também tem ferramentas extras, como o arcano pessoal do tarô e a matriz do destino.

[TELA: t2-mapa.png → t3-posicoes.png → t3-matriz.png]

Sobre as tecnologias: o backend é feito em Python com Flask, usando SQLAlchemy e SQLite para guardar os dados,
e a biblioteca Swiss Ephemeris, o pysweph, para os cálculos astronômicos. O frontend é React, com Vite e
Tailwind CSS. Os testes unitários usam Pytest no backend e Vitest no frontend, e o projeto tem integração
contínua no GitHub Actions.

## 2. Ferramentas de IA usadas nos testes (1:00 – 2:15)

[TELA: arquivo `.mcp.json` aberto no editor]

Para os testes end-to-end, a ideia foi não escrever um script de teste tradicional. Em vez disso,
uma IA executa os testes olhando para a tela, como um usuário faria.

A IA usada foi o **Claude Code**, com o modelo Claude Opus. Ele se conecta ao navegador pelo **Playwright MCP**.
O MCP, Model Context Protocol, é um padrão que permite dar ferramentas novas a uma IA. Nesse caso, as ferramentas
são do Playwright: abrir páginas, clicar, digitar, ler a árvore de acessibilidade e tirar screenshots.

Neste arquivo `.mcp.json` está a configuração: o navegador é o Chromium, a janela tem 1280 por 720,
a opção `vision` está ativa, o que permite clicar por coordenada da tela, e os screenshots vão direto
para a pasta de evidências.

[TELA: Claude Code com o prompt colado / início da gravação]

Para gravar, usei o **OBS Studio**, controlado pela própria IA através do WebSocket do OBS. Assim, o Claude
iniciou e parou a gravação sozinho. Também desativei o popup de salvar senha do navegador, porque ele cobria a tela
numa das tentativas.
<!-- [CONFIRME] Se você usou algum plugin ou skill específica do Claude (por exemplo superpowers, ou uma skill
de gravação), cite aqui pelo nome. Os plugins instalados são: superpowers, frontend-design, code-simplifier,
mattpocock-skills, figma, aikido, stripe e 42crunch. -->

Todas essas ferramentas são gratuitas.

## 3. O plano de testes (2:15 – 3:30)

[TELA: `PLANO_TESTES_E2E.md`, rolando devagar]

Antes de rodar, escrevi o plano de testes, no arquivo `PLANO_TESTES_E2E.md`. Ele começa pelo ambiente:
as URLs do frontend e do backend, o navegador e a pasta de evidências. A tela de interpretações ficou
fora do escopo, porque depende de uma API paga.

Depois vêm os dados de teste, todos fictícios. O e-mail é gerado com a data e a hora, então cada execução
cria um usuário novo.

O plano tem três testes:

O **T1** valida a autenticação: criar conta, sair, tentar entrar com a senha errada, que precisa ser recusada,
e entrar com a senha certa.

O **T2** cria um mapa natal pelo assistente de três fases. Tem um caso negativo: digitar a cidade sem escolher
uma sugestão da lista, e o sistema não pode deixar avançar.

O **T3** navega pelas telas calculadas: posições, aspectos, casas, retrógrados, arcanos e matriz do destino.
Também troca o tema e acessa uma rota que não existe, para ver se aparece a página de erro.

Cada passo tem uma ação e um resultado esperado, além dos screenshots que precisam ser tirados.
No final do arquivo está o prompt que eu colei no Claude Code, pedindo para seguir o plano, narrar cada ação,
usar só a interface e gerar o relatório de resultados.

## 4. A execução (3:30 – 4:30)

[TELA: gravação .mp4, pode acelerar 1,5× nos trechos parados]

Aqui é a execução gravada. Dá para ver a IA preenchendo o cadastro, saindo e testando a senha errada…

[TELA: trecho do T2]

…criando o mapa e travando no passo da cidade sem seleção, como o plano pedia…

[TELA: trecho do T3, clique na grade de aspectos]

…e aqui, na grade de aspectos, ela clicou pela coordenada da tela, de forma visual, no aspecto entre o Sol e Urano.

## 5. O relatório de resultados (4:30 – 5:30)

[TELA: `RESULTADO_TESTES_E2E.md`, de preferência na pré-visualização do Markdown]

No final, a própria IA escreveu o `RESULTADO_TESTES_E2E.md`. Ele registra o ambiente, a data e o usuário de teste,
e traz um resumo: **três de três testes aprovados**.

Para cada teste, o relatório mostra os passos executados, uma tabela de resultado esperado contra o obtido,
os screenshots como evidência e as observações.

O mais interessante são as observações. A IA se adaptou quando a interface era diferente do plano: o botão
Sair estava dentro de um menu, e a tela de carregamento não apareceu. E ela encontrou problemas que eu não
tinha pedido para procurar: países duplicados na lista, a data no formato ano-mês-dia no resumo, a rolagem que não
volta para o topo e alguns textos em inglês. Nenhum desses problemas é grave, mas viraram melhorias para o projeto.

## 6. Encerramento (5:30 – 5:45)

[TELA: t3-404.png ou dashboard]

Então, com uma IA e o Playwright MCP, foi possível rodar testes end-to-end visuais a partir de um plano escrito
em linguagem natural, com evidências e relatório gerados automaticamente. Obrigada por assistir!
