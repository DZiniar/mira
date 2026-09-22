# Mira infrastructure

Рабочий локальный стек (Traefik, Redis, OpenBao, Prometheus, Grafana, Loki,
Tempo, Alertmanager, exporters), плюс проверенные конфиги для одиночного k3s,
Ansible, ArgoCD и приложения в Kubernetes.

Локальный compose запускается и проверен. Кластерных конфигов нет на VPS: там
по-прежнему работает Docker Compose из корня репозитория
(`docs/deployment.md`). Перенос в k8s описан в [`k8s/README.md`](k8s/README.md)
и не применён.

```
infra/
  docker-compose.yml        локальный стек: Traefik, Redis, OpenBao, мониторинг
  .env.example              переменные для локального стека
  traefik/                  статический конфиг, роутеры и middlewares
  redis/                    redis.conf
  openbao/                  single-node OpenBao, file storage (compose)
  monitoring/
    prometheus/             scrape-конфиг, retention, алерты
    alertmanager/           маршруты, inhibit-правила
    loki/                   single-binary, retention 168h
    tempo/                  OTLP, local storage, span metrics
    alloy/                  сбор логов Docker в Loki
    grafana/provisioning/   datasources + dashboards provider
    grafana/dashboards/     Host overview, Containers, Redis, Container logs
  terraform/                Cloudflare DNS для текущего VPS
  ansible/                  base + k3s (single node), kubeconfig на контроллер
  k3s/                      пример config.yaml для сервера
  platform/                 values Helm-чартов ingress-nginx, cert-manager, ESO
  argocd/                   project, platform-project, app-of-apps, apps/
  k8s/                      приложение Mira: Deployments, Ingress, PVC, secrets
```

## Локальный стек

```bash
cd infra
cp .env.example .env      # пароли и retention
docker compose up -d
```

- Traefik: `:80` редиректит на `:443`; дашборд и API — роутер
  `traefik.example.com` за basic auth, отдельного порта `:8080` нет; метрики на
  `127.0.0.1:8081`, healthcheck `:8082/ping` внутри контейнера.
- Grafana: <http://localhost:3000>, Prometheus: `:9090`, Alertmanager: `:9093`,
  Loki: `:3100`, Tempo: `:3200`, OTLP `:4317`/`:4318`. Всё привязано к
  `127.0.0.1`, наружу торчат только 80/443.
- Redis: `redis:6379` внутри сети, пароль только из `REDIS_PASSWORD`; AOF + RDB,
  `maxmemory 256mb`, `allkeys-lru`, `KEYS`/`FLUSHALL` отключены.
- OpenBao: `127.0.0.1:8200`, UI и API; данные в томе `openbao-data`.

Prometheus скрейпит Traefik, Alertmanager, Grafana, Loki, Tempo, node-exporter,
cAdvisor и redis-exporter; retention из `PROMETHEUS_RETENTION`. Алерты:
доступность, CPU/память/диск, рестарты контейнеров, Redis, срок сертификата.
Alertmanager отправляет critical в webhook-заглушку, warning остаётся в
`default`, critical подавляет warning. Логи контейнеров собирает Grafana Alloy
через Docker API (хост использует драйвер `journald`).

Демо-пароль basic auth (`admin` / `MiraDemo2026!`) закоммичен в
`traefik/dynamic.yml` только для локального запуска. До любого внешнего доступа
заменить на `usersFile` из env. TLS — самоподписанный; ACME-резолвер объявлен,
но роутеры его не используют.

OpenBao — форк Vault под MPL-2.0, без лицензии Vault (BUSL). Первый запуск:
контейнер поднимается sealed, его нужно инициализировать и распечатать
(unseal) ключом. В production-деплое приложения это делает
`scripts/deploy.sh`; здесь это ручной шаг.

## k3s и Ansible

```bash
cd ansible
cp inventory.example.ini inventory.ini   # адрес сервера
ansible-playbook playbook.yml --check --diff
ansible-playbook playbook.yml --tags k3s -e @vault.yml
```

Роли `base` и `k3s` ставят пакеты, sysctl, swap off, ufw и single-node k3s.
Версия зафиксирована в `roles/k3s/defaults/main.yml`, токен приходит из
ansible-vault или `--extra-vars` (дефолта нет). Встроенный Traefik и `servicelb`
выключены: ingress публикуется через NodePort. `secrets-encryption: true`
шифрует Secret'ы в SQLite-datastore; бэкап `state.db` без
`/var/lib/rancher/k3s/server/cred` бесполезен. Полная инструкция:
[`ansible/README.md`](ansible/README.md).

## Terraform

```bash
cd terraform
cp terraform.tfvars.example terraform.tfvars
export CLOUDFLARE_API_TOKEN=...
terraform init
terraform plan
```

Terraform объявляет только Cloudflare `A`-запись текущего VPS. Состояние между
раннерами не сохраняется, поэтому Deploy импортирует существующую запись.

## ArgoCD

Bootstrap один раз после установки ArgoCD (Helm values и порядок — в
[`argocd/install.md`](argocd/install.md)):

```bash
kubectl apply -f argocd/platform-project.yaml
kubectl apply -f argocd/project.yaml
kubectl apply -f argocd/app-of-apps.yaml
```

Дальше ArgoCD ставит cert-manager, ingress-nginx, external-secrets и приложение
из `k8s/`. `argocd/application.yaml` — одиночный вариант без app-of-apps; при
использовании `app-of-apps.yaml` он не нужен. Приложение описано в
[`k8s/README.md`](k8s/README.md): образы собирает `.github/workflows/images.yml`
в `ghcr.io/dziniar/mira-{web,api,agent}`, тег — в
`k8s/components/tag/kustomization.yaml`; секреты идут OpenBao → External
Secrets Operator → Secret `mira-env`.

## Что намеренно не сделано

- Compose остаётся основным путём деплоя; cutover на k8s — ручной шаг.
- Нет HA: SQLite, RWO-том на `local-path`, одна реплика API; при деплое простой.
- Нет бэкапов томов (`mira-data`, `openbao-data`, `prometheus-data`, `grafana-data`,
  `loki-data`, `tempo-data`), Grafana/Loki/Tempo работают без object storage.
- Мониторинга внутри кластера нет: метрики k8s-подов не собираются.
- Нет auth/TLS на UI Prometheus, Alertmanager, Loki, Tempo; доступ только с
  loopback.
- Alertmanager-получатель — заглушка; Grafana alerting без правил.
- Домены, DNS и TLS SAN для k3s — значения-заглушки, решает владелец.
