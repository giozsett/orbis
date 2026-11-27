#!/usr/bin/env bash
# Sobe todo o ambiente do ORBIS no Kubernetes (minikube), do zero:
#   cluster -> imagem -> secrets -> manifests -> espera tudo ficar pronto.
#
# Uso:  ./scripts/k8s-up.sh
# Opcional: export SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...   (antes de rodar)
set -euo pipefail

cd "$(dirname "$0")/.."

IMAGEM="${IMAGEM:-orbis:1.0}"
MINIKUBE_CPUS="${MINIKUBE_CPUS:-4}"
MINIKUBE_MEMORIA="${MINIKUBE_MEMORIA:-8192}"

passo() { printf '\n\033[1;35m==> %s\033[0m\n' "$*"; }

passo "Verificando ferramentas"
for ferramenta in docker kubectl minikube; do
  if ! command -v "$ferramenta" >/dev/null 2>&1; then
    echo "ERRO: '$ferramenta' não encontrado. Reabra o Codespace (o devcontainer instala tudo)." >&2
    exit 1
  fi
done
docker --version
kubectl version --client
minikube version

passo "Iniciando o cluster minikube (driver docker, ${MINIKUBE_CPUS} CPUs, ${MINIKUBE_MEMORIA} MB)"
if minikube status >/dev/null 2>&1; then
  echo "minikube já está rodando."
else
  minikube start --driver=docker --cpus="${MINIKUBE_CPUS}" --memory="${MINIKUBE_MEMORIA}"
fi
kubectl get nodes -o wide
kubectl cluster-info

passo "Construindo a imagem ${IMAGEM} dentro do minikube"
minikube image build -t "${IMAGEM}" .
minikube image ls | grep -E "orbis" || true

passo "Aplicando namespaces"
kubectl apply -f infra/k8s/00-namespaces.yaml

passo "Criando o Secret do Slack (grafana-slack)"
if [[ -z "${SLACK_WEBHOOK_URL:-}" ]]; then
  echo "AVISO: SLACK_WEBHOOK_URL não definida. Os alertas vão funcionar no Grafana,"
  echo "       mas a notificação para o Slack vai falhar. Veja docs/GUIA_DEVOPS.md."
  SLACK_WEBHOOK_URL="https://hooks.slack.com/services/placeholder"
fi
kubectl create secret generic grafana-slack \
  --namespace monitoring \
  --from-literal=SLACK_WEBHOOK_URL="${SLACK_WEBHOOK_URL}" \
  --dry-run=client -o yaml | kubectl apply -f -

passo "Aplicando todos os manifests (kubectl apply -k infra/)"
kubectl apply -k infra/

passo "Aguardando os deployments ficarem prontos"
kubectl rollout status deployment/postgres -n orbis --timeout=300s
kubectl rollout status deployment/orbis -n orbis --timeout=300s
kubectl rollout status deployment/kube-state-metrics -n monitoring --timeout=300s
kubectl rollout status deployment/prometheus -n monitoring --timeout=300s
kubectl rollout status deployment/grafana -n monitoring --timeout=300s

passo "Recursos criados"
kubectl get all -n orbis
kubectl get all -n monitoring

cat <<'EOF'

Tudo pronto! Próximos passos:
  ./scripts/port-forward.sh     # abre ORBIS :8080, Prometheus :9090 e Grafana :3000
  ./scripts/gerar-trafego.sh    # gera requisições para popular os dashboards
Grafana: usuário admin / senha admin
EOF
