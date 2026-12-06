# Mira infrastructure (skeleton)

Базовые инициализации под стек: Redis, Traefik, Docker, k3s, Terraform, Ansible,
ArgoCD, Prometheus, Grafana, Loki, Tempo, Alertmanager.

Это заготовка: конфиги валидны и запускаются, но приложение Mira здесь ещё не
развёрнуто, секретов нет, TLS-домены и бэкапы не настроены.

Приложение на VPS разворачивается отдельно из корневого `docker-compose.yml`
через `docs/deployment.md`; этот каталог — будущая инфраструктура (Redis,
мониторинг, k3s, ArgoCD).

```
infra/
  docker-compose.yml        локальный стек: Traefik + Redis + OpenBao + мониторинг
  .env.example              переменные для локального стека
  traefik/                  статический конфиг и file-provider
  redis/                    redis.conf
  openbao/                  single-node OpenBao, Raft storage
  monitoring/
    prometheus/             scrape-конфиг и базовые алерты
    alertmanager/           маршрут получателей (пустой)
    loki/                   single-binary конфиг, filesystem
    tempo/                  OTLP-приём, local storage
    grafana/provisioning/   datasources + dashboards provider
  terraform/                Cloudflare DNS для текущего VPS
  ansible/                  playbook: base + k3s
  k3s/                      пример config.yaml для сервера
  argocd/                   AppProject и Application
  k8s/                      точка входа для ArgoCD (namespace)
```

## Локальный стек

```bash
cd infra
cp .env.example .env
docker compose up -d
```

- Traefik: `:80`, `:443`, dashboard `:8080`, metrics `:8081`
- Grafana: <http://localhost:3000>
- Prometheus: <http://localhost:9090>
- Alertmanager: <http://localhost:9093>
- Loki: <http://localhost:3100>
- Tempo: <http://localhost:3200>, OTLP на `:4317`/`:4318` внутри сети
- Redis: `redis:6379` внутри сети, пароль из `REDIS_PASSWORD`
- OpenBao: `127.0.0.1:8200`, UI и API; данные в томе `openbao-data`

OpenBao — форк Vault под MPL-2.0, поэтому не требует лицензии Vault (BUSL).
Первый запуск: контейнер поднимается sealed, его нужно инициализировать и
распечатать (unseal) ключом. В production-деплое приложения это делает
`scripts/deploy.sh`; здесь это ручной шаг.

Grafana сама подключает Prometheus, Loki и Tempo из provisioning. Дашбордов пока
нет — каталог `monitoring/grafana/dashboards/` пуст.

## k3s и Ansible

```bash
cd ansible
cp inventory.example.ini inventory.ini   # адрес сервера
ansible-playbook playbook.yml
```

Playbook ставит базовые пакеты и k3s, кладёт `/etc/rancher/k3s/config.yaml`.
Встроенный Traefik отключён: предполагается отдельный Traefik.

## Terraform

```bash
cd terraform
cp terraform.tfvars.example terraform.tfvars
export CLOUDFLARE_API_TOKEN=...
terraform init
terraform plan
```

Terraform объявляет только Cloudflare `A`-запись текущего VPS. Ресурсы k3s
добавятся вместе с кластером.

## ArgoCD

`argocd/project.yaml` и `argocd/application.yaml` указывают на `infra/k8s` в
репозитории `DZiniar/mira`. Применять после установки ArgoCD в кластере:

```bash
kubectl apply -f argocd/project.yaml
kubectl apply -f argocd/application.yaml
```

## Что намеренно не сделано

- Dockerfile и деплой приложения (frontend, API, agent-service)
- Kubernetes-манифесты приложения, ingress, cert-manager
- Хранение секретов приложения в OpenBao (сделано только в корневом деплое)
- Redis exporter, node-exporter, kube-state-metrics, сбор логов приложений
- Дашборды Grafana, конкретные маршруты Alertmanager
- Домены, DNS, TLS SAN, бэкапы и retention-политики
