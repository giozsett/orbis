#!/usr/bin/env bash
# Abre túneis para os Services do cluster (solução recomendada para o Codespaces,
# já que o IP interno do minikube não é acessível de fora - aula 08).
#   ORBIS      -> http://localhost:8080
#   Prometheus -> http://localhost:9090
#   Grafana    -> http://localhost:3000
# No Codespaces, abra pela aba "Ports" (PORTAS). Ctrl+C encerra os túneis.
set -euo pipefail

pkill -f "kubectl port-forward" 2>/dev/null || true

kubectl port-forward -n orbis service/orbis 8080:80 --address 0.0.0.0 >/tmp/pf-orbis.log 2>&1 &
kubectl port-forward -n monitoring service/prometheus 9090:9090 --address 0.0.0.0 >/tmp/pf-prometheus.log 2>&1 &
kubectl port-forward -n monitoring service/grafana 3000:3000 --address 0.0.0.0 >/tmp/pf-grafana.log 2>&1 &

sleep 3
echo "Túneis abertos:"
echo "  ORBIS      http://localhost:8080"
echo "  Prometheus http://localhost:9090"
echo "  Grafana    http://localhost:3000   (admin / admin)"
echo
echo "Se um pod for recriado (scale, rollout), rode este script de novo."
echo "Ctrl+C para encerrar."
trap 'pkill -f "kubectl port-forward"; exit 0' INT TERM
wait
