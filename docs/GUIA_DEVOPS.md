# Guia DevOps do ORBIS: Docker, Kubernetes, Prometheus e Grafana no GitHub Codespaces

Este guia mostra, passo a passo, como executar toda a infraestrutura do ORBIS no
**GitHub Codespaces** e quais prints tirar para o relatório da disciplina
Ferramentas Ágeis II (aulas 07 a 10).

> Os blocos de código são comandos para colar no **terminal do Codespace**.
> 📸 indica um print para o relatório.

---

## Visão geral

```
                      ┌──────────── namespace: orbis ────────────┐
 navegador ──8080──▶  │  Service orbis (NodePort 30080)          │
 (port-forward)       │     └─▶ Deployment orbis (2 réplicas)    │──▶ Service postgres ──▶ Deployment postgres
                      │          Flask + React, /metrics, /health│                          + sidecar postgres-exporter
                      └──────────────────────────────────────────┘
                      ┌────────── namespace: monitoring ─────────┐
 navegador ──9090──▶  │  Prometheus ── coleta ─▶ pods anotados, cAdvisor (kubelet), kube-state-metrics
 navegador ──3000──▶  │  Grafana ── consulta ─▶ Prometheus ── alerta ─▶ Slack
                      └──────────────────────────────────────────┘
```

| Arquivo | Para que serve |
|---|---|
| `Dockerfile` | Imagem do ORBIS em 3 estágios (build do React → dependências Python → runtime com gunicorn) |
| `docker-compose.yml` | App + PostgreSQL + postgres-exporter + cAdvisor + Prometheus + Grafana |
| `infra/kustomization.yaml` | Aplica todo o Kubernetes com `kubectl apply -k infra/` |
| `infra/k8s/` | Namespaces, Deployments, Services, ConfigMaps, Secrets, PVC e RBAC |
| `infra/monitoring/prometheus/` | `prometheus.yml` do Compose (alvos fixos) e do K8s (descoberta automática) |
| `infra/monitoring/grafana/` | Data source, dashboards (JSON) e alertas provisionados como código |
| `backend/app/metrics.py` | Instrumentação: `/metrics`, `/health` e métricas de negócio |
| `scripts/` | `k8s-up.sh`, `port-forward.sh`, `gerar-trafego.sh`, `k8s-down.sh` |
| `.devcontainer/devcontainer.json` | Codespace com 4 cores, Docker, kubectl e minikube já instalados |
| `.github/workflows/ci.yml` | CI: testes + teste de integração com Docker Compose |

### Métricas expostas pelo ORBIS (`/metrics`)

| Métrica | Tipo | O que mede |
|---|---|---|
| `http_requests_total{method,endpoint,status}` | Counter | Requisições HTTP (o `endpoint` é a rota normalizada, ex.: `/mapas/<int:mapa_id>`, para evitar explosão de cardinalidade) |
| `http_request_duration_seconds{method,endpoint}` | Histogram | Latência das requisições (p50/p95/p99 com `histogram_quantile`) |
| `orbis_usuarios_cadastrados_total` | Counter | Cadastros concluídos |
| `orbis_logins_total{resultado}` | Counter | Logins com `sucesso` / `falha` |
| `orbis_mapas_criados_total` | Counter | Mapas natais calculados |
| `orbis_calculo_mapa_seconds` | Histogram | Tempo de cálculo do mapa (Swiss Ephemeris) |

---

## Passo 0: Preparar o Slack (para os alertas)

Não é preciso programar nada, basta um app com **Incoming Webhook**:

1. Acesse <https://api.slack.com/apps> e clique em **Create New App → From scratch**.
2. Dê um nome (ex.: `Grafana ORBIS`), escolha seu workspace e clique em **Create App**.
3. No menu lateral, abra **Incoming Webhooks** e ative **Activate Incoming Webhooks**.
4. Clique em **Add New Webhook to Workspace**, escolha o canal (ex.: `#alertas-orbis`) e clique em **Allow**.
5. Copie a **Webhook URL** (`https://hooks.slack.com/services/T.../B.../...`).

> ⚠️ Essa URL é um segredo. **Não** coloque no código nem no Git.

Salve a URL como *secret* do Codespaces, para ela aparecer sozinha como variável de ambiente:

- No GitHub: **Settings (do seu perfil) → Codespaces → Secrets → New secret**
  - Name: `SLACK_WEBHOOK_URL`
  - Value: a URL copiada
  - Repository access: selecione o repositório `orbis`

---

## Passo 1: Criar o Codespace

1. Faça commit e push de todos os arquivos deste guia para o GitHub.
2. No repositório, clique em **Code → Codespaces → ⋯ → New with options**.
3. Em **Machine type**, escolha **4-core** (o minikube com Prometheus e Grafana precisa de memória).
4. Clique em **Create codespace** e aguarde. O `.devcontainer` instala Docker, kubectl, minikube, Python e Node.

Confira as ferramentas:

```bash
docker --version
docker compose version
kubectl version --client
minikube version
echo "Slack configurado: ${SLACK_WEBHOOK_URL:+sim}"
```

📸 **Print 1**: versões das ferramentas no terminal do Codespace.

> Se o Codespace já existia antes do `.devcontainer`, use
> `Ctrl+Shift+P → Codespaces: Rebuild Container`.

---

## Passo 2: Docker (imagem do projeto)

```bash
cat Dockerfile
docker build -t orbis:1.0 .
docker images | grep orbis
```

📸 **Print 2**: `cat Dockerfile`.
📸 **Print 3**: final do `docker build` e a imagem listada em `docker images`.

---

## Passo 3: Docker Compose (app + banco + monitoramento)

```bash
docker compose up -d --build
docker compose ps
```

📸 **Print 4**: `docker compose ps` com todos os serviços `running`/`healthy`
(app, db, postgres-exporter, cadvisor, prometheus, grafana).

Teste o app e as métricas:

```bash
curl -s localhost:5000/health
curl -s localhost:5000/metrics | grep -E "^(http_requests_total|orbis_)" | head -20
docker compose logs --tail=20 app
```

📸 **Print 5**: resposta do `/health` e trecho do `/metrics`.

Gere um pouco de tráfego e abra as interfaces pela aba **PORTS** do VS Code:

```bash
URL=http://localhost:5000 DURACAO=60 ./scripts/gerar-trafego.sh
```

- Porta **5000**: ORBIS
- Porta **9090**: Prometheus → **Status → Targets** (orbis, postgres, cadvisor, prometheus devem estar `UP`)
- Porta **3000**: Grafana (admin / admin) → **Dashboards → ORBIS → ORBIS – Aplicação**

📸 **Print 6** (opcional): Prometheus Targets no Compose.

Desligue o Compose antes de ir para o Kubernetes (libera memória):

```bash
docker compose down
```

---

## Passo 4: Kubernetes (minikube)

Um único script provisiona tudo: inicia o cluster, constrói a imagem dentro do
minikube, cria o Secret do Slack e aplica todos os manifests.

```bash
./scripts/k8s-up.sh
```

Depois, rode cada comando abaixo separadamente para tirar os prints:

```bash
kubectl get nodes -o wide
kubectl cluster-info
```
📸 **Print 7**: nó do cluster e `cluster-info`.

```bash
kubectl get all -n orbis
kubectl get all -n monitoring
```
📸 **Print 8**: pods, services, deployments e replicasets do ORBIS.
📸 **Print 9**: o mesmo para o namespace `monitoring`.

```bash
kubectl describe deployment orbis -n orbis
kubectl get configmap,secret,pvc -n orbis
kubectl logs -n orbis deployment/orbis --tail=20
```
📸 **Print 10**: `describe deployment` (réplicas, estratégia RollingUpdate, probes, recursos).

### Escalonamento

```bash
kubectl scale deployment orbis -n orbis --replicas=4
kubectl get pods -n orbis -o wide
```
📸 **Print 11**: 4 pods do ORBIS rodando.

```bash
kubectl scale deployment orbis -n orbis --replicas=2
```

### Rolling update e rollback

```bash
minikube image build -t orbis:1.1 .
kubectl set image deployment/orbis orbis=orbis:1.1 -n orbis
kubectl rollout status deployment/orbis -n orbis
kubectl rollout history deployment/orbis -n orbis
```
📸 **Print 12**: rollout concluído e histórico de revisões.

```bash
kubectl rollout undo deployment/orbis -n orbis
kubectl rollout status deployment/orbis -n orbis
```
📸 **Print 13**: rollback.

### Self-healing (auto-recuperação)

```bash
kubectl delete pod -n orbis -l app=orbis --wait=false
kubectl get pods -n orbis -w        # Ctrl+C para sair
```
📸 **Print 14**: pods sendo recriados automaticamente.

### Visualização gráfica do cluster (opcional)

```bash
minikube dashboard --url
```
Abra a URL pela aba PORTS. 📸 **Print 15**: Workloads do namespace `orbis`.

---

## Passo 5: Prometheus e Grafana no Kubernetes

Em um terminal, abra os túneis (deixe rodando):

```bash
./scripts/port-forward.sh
```

Em **outro** terminal (botão `+` do terminal), gere tráfego:

```bash
./scripts/gerar-trafego.sh
```

Pela aba **PORTS**:

**Prometheus (porta 9090)**
- **Status → Targets**: `kubernetes-pods` (2 pods orbis + postgres), `kubernetes-cadvisor`, `kube-state-metrics` e `prometheus`, todos `UP`.
  📸 **Print 16**
- **Graph**: execute `sum by (pod) (rate(http_requests_total{job="orbis"}[1m]))` e, depois,
  `sum by (pod) (container_memory_working_set_bytes{namespace="orbis",container!=""})`.
  📸 **Print 17**: métricas da aplicação e dos containers.

**Grafana (porta 3000, login admin / admin)**
- **Dashboards → ORBIS → ORBIS – Aplicação**: golden signals (req/s, erros 5xx, latência p95, instâncias UP), detalhamento por endpoint e status, métricas de negócio e PostgreSQL.
  📸 **Print 18**
- **Dashboards → ORBIS → ORBIS – Kubernetes**: nós, pods, réplicas, restarts, CPU, memória e rede por pod (filtros Namespace e Pod no topo).
  📸 **Print 19**
- **Alerting → Alert rules**: regras `OrbisAppDown`, `OrbisAltaTaxaErros` e `OrbisLatenciaAlta`.
  📸 **Print 20**
- **Alerting → Contact points**: `slack-orbis`. Clique em **Test** para mandar uma mensagem de teste ao Slack.
  📸 **Print 21**: mensagem de teste no canal do Slack.

---

## Passo 6: Disparar os alertas (demonstração)

### Alerta 1: taxa de erros 5xx

```bash
./scripts/gerar-trafego.sh --erros
```
Em ~1–2 minutos o painel **Taxa de erros 5xx** fica vermelho e o alerta
`OrbisAltaTaxaErros` passa de *Pending* para *Firing*.
📸 **Print 22**: alerta *Firing* no Grafana. 📸 **Print 23**: notificação no Slack.

### Alerta 2: aplicação fora do ar

```bash
kubectl scale deployment orbis -n orbis --replicas=0
```
Em ~1–2 minutos o `OrbisAppDown` dispara e chega no Slack.
📸 **Print 24**: alerta *Firing* e mensagem no Slack.

Restaure a aplicação (o Slack recebe a mensagem **RESOLVIDO**):

```bash
kubectl scale deployment orbis -n orbis --replicas=2
kubectl rollout status deployment/orbis -n orbis
./scripts/port-forward.sh     # reabra o túnel, pois os pods mudaram
```

> Os alertas usam `for: 1m` para a demonstração ficar rápida. Em produção, o
> recomendado (aula 10) é `for: 5m`, para evitar *flapping*.

---

## Passo 7: CI no GitHub Actions

A cada push, `.github/workflows/ci.yml` roda os testes e um job
`docker-compose` que sobe a stack completa, confere `/health`, `/metrics`, os
alvos do Prometheus e o provisionamento do Grafana.

📸 **Print 25**: aba **Actions** do GitHub com o pipeline verde.

---

## Passo 8: Limpeza (não esqueça!)

```bash
./scripts/k8s-down.sh          # remove os recursos e para o minikube
docker compose down -v         # se o Compose ainda estiver ativo
```

Depois **pare o Codespace**: no GitHub, **Code → Codespaces → ⋯ → Stop codespace**.
Isso evita consumir suas horas mensais gratuitas.

---

## Solução de problemas

| Sintoma | Solução |
|---|---|
| `minikube start` falha por falta de recursos | Use a máquina 4-core ou rode `MINIKUBE_MEMORIA=6144 ./scripts/k8s-up.sh` |
| Pod em `CrashLoopBackOff` | `kubectl logs -n orbis <pod>` e `kubectl describe pod -n orbis <pod>` |
| Pod em `ErrImageNeverPull`/`ErrImagePull` | A imagem não foi construída no minikube: `minikube image build -t orbis:1.0 .` |
| Grafana em `CreateContainerConfigError` | Falta o Secret do Slack: rode `./scripts/k8s-up.sh` de novo |
| Página não abre pela aba PORTS | Rode `./scripts/port-forward.sh` de novo (túnel cai quando o pod é recriado) |
| Dashboard com "No data" | Gere tráfego (`./scripts/gerar-trafego.sh`) e aguarde ~30 s |
| Alertas não chegam no Slack | Confira `echo $SLACK_WEBHOOK_URL`, rode `k8s-up.sh` de novo e use **Test** no contact point |
| cAdvisor do Compose sem métricas de containers | É limitação do Docker-in-Docker; no Kubernetes as métricas vêm do kubelet e funcionam |

---

## Runbooks dos alertas

### Runbook: OrbisAppDown
1. `kubectl get pods -n orbis`: os pods estão `Running`?
2. `kubectl describe deployment orbis -n orbis`: réplicas desejadas × disponíveis.
3. `kubectl logs -n orbis deployment/orbis --tail=50`: erro de inicialização ou de banco?
4. Se as réplicas foram zeradas: `kubectl scale deployment orbis -n orbis --replicas=2`.

### Runbook: OrbisAltaTaxaErros
1. No dashboard **ORBIS – Aplicação**, veja o painel **Requisições/s por endpoint** para achar a rota com erro.
2. `kubectl logs -n orbis deployment/orbis --tail=100 | grep " 500 "`.
3. Verifique o banco: painel **PostgreSQL** e `kubectl get pods -n orbis -l app=postgres`.
4. Se for um deploy recente: `kubectl rollout undo deployment/orbis -n orbis`.

### Runbook: OrbisLatenciaAlta
1. Painel **Top 5 endpoints por latência p95**: qual rota está lenta?
2. Painel **CPU por pod** no dashboard Kubernetes: os pods estão no limite de CPU?
3. Se estiverem saturados, escale: `kubectl scale deployment orbis -n orbis --replicas=4`.
