#!/usr/bin/env bash
# Remove o ambiente do ORBIS do cluster e para o minikube.
# Uso:  ./scripts/k8s-down.sh           (remove recursos e para o minikube)
#       ./scripts/k8s-down.sh --apagar  (também apaga o cluster minikube)
set -euo pipefail
cd "$(dirname "$0")/.."

pkill -f "kubectl port-forward" 2>/dev/null || true
kubectl delete -k infra/ --ignore-not-found
kubectl delete secret grafana-slack -n monitoring --ignore-not-found 2>/dev/null || true

if [[ "${1:-}" == "--apagar" ]]; then
  minikube delete
else
  minikube stop
fi
echo "Ambiente removido. Lembre-se de PARAR o Codespace para não gastar suas horas."
