# Mira в Kubernetes (k3s)

Манифесты приложения Mira для существующего k3s-скелета. Здесь нет секретов и
нет ничего, что уже было применено к серверу: путь целиком проверяется офлайн
(`kubectl kustomize`, kubeconform, `helm template`).

## Состав

```
infra/k8s/                     всё, чем управляет ArgoCD Application `mira`
  kustomization.yaml           точка входа: kubectl kustomize infra/k8s
  namespace / quota / limitrange / networkpolicy-*.yaml
  pvc.yaml                     mira-data, local-path, RWO, 10Gi
  configmap.yaml               несекретные env для api и agent
  web/                         Deployment + Service + ConfigMap с nginx.conf
  api/                         Deployment (Recreate) + Service
  agent/                       Deployment + Service
  ingress.yaml                 mira.dziniar.dev -> web:80, TLS через cert-manager
  clusterissuer.yaml           letsencrypt-prod и letsencrypt-staging (HTTP-01)
  secrets/                     ClusterSecretStore + ExternalSecret (OpenBao)
  openbao/                     StatefulSet + Service + ConfigMap (Raft, 1Gi)
  components/tag/              единственное место с тегом образов

infra/platform/                values для Helm-чартов (ставит ArgoCD)
  ingress-nginx/values.yaml    NodePort 30080/30443, class nginx
  cert-manager/values.yaml     CRDs включены
  external-secrets/values.yaml CRDs включены, API v1
  openbao/eso-policy.hcl       policy + AppRole для ESO

infra/argocd/
  project.yaml                 проект mira (+ ClusterIssuer/ClusterSecretStore)
  platform-project.yaml        проект platform (три Helm-чарта)
  app-of-apps.yaml             корневой Application, применяется вручную один раз
  apps/                        cert-manager (-20), ingress-nginx (-10),
                               external-secrets (-5), mira (0)
```

`kubectl kustomize infra/k8s` рендерит namespace, квоту, лимиты, политики,
PVC, три Deployment/Service, Ingress, OpenBao, ClusterIssuer, ExternalSecret и
ClusterSecretStore — 26 объектов, без кластера.

## Образы и теги

Образы собирает `.github/workflows/images.yml` (buildx → GHCR) на push в `main`
и на теги `v*`:

| Образ | Контекст | Dockerfile |
| --- | --- | --- |
| `ghcr.io/dziniar/mira-web` | `.` | `frontend/Dockerfile` |
| `ghcr.io/dziniar/mira-api` | `.` | `backend/Dockerfile` |
| `ghcr.io/dziniar/mira-agent` | `./agent-service` | `agent-service/Dockerfile` |

Теги: `sha-<short>`, `main`, `latest`, `1.2.3` для git-тегов. В манифестах тег
один — `infra/k8s/components/tag/kustomization.yaml` (`newTag: main`). Для
воспроизводимого деплоя поменяйте его на `sha-<short>`; ArgoCD подхватит все
три workload'а. `imagePullPolicy: IfNotPresent`; пакет в GHCR должен быть
публичным либо нужен imagePullSecret.

## Секреты

Источник истины — OpenBao, читает его External Secrets Operator (Vault
provider). Схема:

1. `ClusterSecretStore/openbao` → `http://openbao.mira.svc.cluster.local:8200`,
   KV v2, путь `secret`, авторизация AppRole `eso`.
2. `ExternalSecret/mira-env` забирает из `secret/data/mira` ключи
   `BETTER_AUTH_SECRET`, `AGENT_SERVICE_TOKEN`, `OPENCODE_API_KEY`,
   `OPENCODE_ORG_ID`, `DEMO_ACCESS`, `SEARXNG_AUTH`, `GOOGLE_*`, `GITHUB_*`
   и создаёт Secret `mira-env`. api и agent получают его через `envFrom`.
   Несекретные значения — ConfigMap `mira-config`.
3. ESO обновляет Secret раз в час; Deployment'ы не перезапускаются
   автоматически — после ротации секрета сделайте
   `kubectl -n mira rollout restart deploy/api deploy/agent`.

AppRole заводится один раз (policy — `infra/platform/openbao/eso-policy.hcl`):

```sh
kubectl -n mira exec -it openbao-0 -- env BAO_TOKEN="$ROOT_TOKEN" \
  bao policy write eso-read - < infra/platform/openbao/eso-policy.hcl
# auth enable approle, роль eso, role-id -> clustersecretstore.yaml
kubectl -n mira create secret generic openbao-approle \
  --from-literal=secret-id="$(cat .openbao/eso-secret-id)"
```

В git попадает только role ID (идентификатор, не credential), secret ID — нет.
Если ключа `OPENCODE_ORG_ID` нет в OpenBao, ESO упадёт целиком: держите его
пустым, но существующим (шаблон `deploy/env.production.example` уже так делает).

## OpenBao: переезд с хоста в кластер

Сейчас OpenBao живёт в compose на хосте (`127.0.0.1:18200`). В кластере он
нужен ESO по стабильному адресу, поэтому манифесты описывают OpenBao 2.7.3
(StatefulSet, Raft, PVC 1Gi, ClusterIP, TLS выключен только внутри пода).

Порядок cutover:

1. `bao kv get -format=json secret/mira` на хосте → сохранить значения в
   менеджер паролей (не в git).
2. Дождаться, пока `openbao-0` в кластере запустится, затем
   `kubectl -n mira exec -it openbao-0 -- bao operator init -key-shares=1 -key-threshold=1`
   и `bao operator unseal` тем же ключом. Ключ и root token — только в
   менеджер паролей; в кластере и git их нет.
3. Записать те же ключи: `bao kv put secret/mira @mira.json` (или `bao kv patch`).
4. Включить AppRole и policy (выше), Secret `openbao-approle`.
5. Подставить role ID в `secrets/clustersecretstore.yaml`, синхронизировать
   ArgoCD, проверить `kubectl -n mira get externalsecret mira-env` = `SecretSynced`.
6. Только после этого выключить `openbao` в compose. Хост-инстанс оставить
   выключенным, но с volume и `.openbao/` — это откат.

Unseal после каждого рестарта пода — ручной (`kubectl exec ... bao operator
unseal`). Авто-unseal через KMS не настраивался.

## Платформа: ingress и TLS без Traefik

Traefik в k3s отключён, `servicelb` тоже (см. ниже). Порты 80/443 на хосте
принадлежат HAProxy/Caddy, поэтому ingress-nginx публикуется как NodePort
**30080/30443**. Ставится из ArgoCD (проект `platform`, Helm-чарты):

- cert-manager v1.21.3 (волна -20),
- ingress-nginx 4.15.1 (волна -10),
- external-secrets 2.15.0 (волна -5),
- Mira (волна 0).

Bootstrap (один раз, после установки ArgoCD):

```sh
kubectl apply -f infra/argocd/platform-project.yaml
kubectl apply -f infra/argocd/project.yaml
kubectl apply -f infra/argocd/app-of-apps.yaml   # дальше всё делает ArgoCD
```

`infra/argocd/application.yaml` — старый одиночный вариант Mira Application;
при использовании app-of-apps он не нужен.

TLS: выбран **HTTP-01** (ClusterIssuer `letsencrypt-prod`): для одного хоста
не нужен Cloudflare-токен в кластере. Требование — публичный `:80` должен
доходить до ingress-nginx (HAProxy → 30080). Если 80 закрыт, переходите на
DNS-01 с Cloudflare token в Secret — меняется только solver в ClusterIssuer.
Для первого прогона есть `letsencrypt-staging` (не тратит лимиты LE).

### Cutover с docker-compose

1. DNS: `mira.dziniar.dev` уже указывает на VPS (Terraform), менять не нужно.
2. Данные. PVC создаётся пустым, а compose-том `mira-data` содержит
   `auth.db`, загрузки и демо-базы. Остановите писателя и перенесите каталог:
   ```sh
   cd ~/mira && docker compose stop web api agent
   kubectl -n mira scale deploy/api --replicas=0   # PVC не должен быть занят
   src=/var/lib/docker/volumes/mira_mira-data/_data
   dst=$(kubectl -n mira get pvc mira-data -o jsonpath='{.spec.volumeName}')
   dst=/var/lib/rancher/k3s/storage/${dst}_mira_mira-data
   sudo rsync -a --chown=1000:1000 "$src"/ "$dst"/
   kubectl -n mira scale deploy/api --replicas=1   # seed пропустится: manifest.json уже есть
   ```
   Свежая база допустима только для демо: аккаунты и чаты будут потеряны.
3. HAProxy: добавить бэкенд на NodePort ingress-nginx.
   `:443` — passthrough по SNI, `:80` — для ACME:
   ```
   backend mira_k8s
       server k3s 127.0.0.1:30443
   backend mira_acme
       server k3s 127.0.0.1:30080
   # SNI
   use_backend mira_k8s if { req.ssl_sni -i mira.dziniar.dev }
   # :80 backend (или ACL по Host/Path для /.well-known/acme-challenge)
   use_backend mira_acme if { hdr(host) -i mira.dziniar.dev }
   ```
   Пока cert-manager не выпустил сертификат, можно оставить текущую цепочку
   HAProxy SNI → Caddy (TLS) → `127.0.0.1:30080` и переключить SNI на 30443
   после `kubectl -n mira get certificate mira-tls` = `Ready`. Caddy из
   цепочки убирается на финальном шаге; его site-файл не удаляйте — это откат.
4. `kubectl -n mira get pods,svc,ingress,certificate` — web/api/agent Running,
   certificate Ready.
5. Проверки: `curl -fsS https://mira.dziniar.dev/healthz` (nginx),
   `/api/health` (Hono), вход и один стриминговый ответ в UI.
6. Остановить compose: `cd ~/mira && docker compose stop web api agent openbao`
   (не `down -v`, volume нужен для отката).

### Откат на compose

```sh
cd ~/mira && git reset --hard <compose-sha> && bash scripts/deploy.sh
# HAProxy: вернуть use_backend на Caddy (127.0.0.1:8443), reload
```
В кластере: `kubectl -n mira scale deploy/web deploy/api deploy/agent --replicas=0`
(или удалить Application `mira-root`), PVC `mira-data` не трогать: SQLite за
время работы в k8s разошёлся с compose-volume, данные обратно переносятся
вручную (`kubectl -n mira scale deploy/api --replicas=0`, затем скопировать
каталог PVC с хоста в `mira-data`).

## Бэкапы и хранилище

- Приложение: один PVC `mira-data` (`local-path`, RWO), api монтирует rw,
  agent — ro. Данные: `auth.db`, `uploads/`, `demo/*.db`.
- k3s по умолчанию использует SQLite (`/var/lib/rancher/k3s/server/db/state.db`),
  поэтому `k3s etcd-snapshot` **не применим**. Снимать так:
  ```sh
  sudo systemctl stop k3s
  sudo tar czf /var/backups/k3s-$(date +%F).tar.gz \
    /var/lib/rancher/k3s/server/db /etc/rancher/k3s
  sudo systemctl start k3s
  ```
  (остановка обязательна для согласованного `state.db`; kubeconfig и токен
  лежат в `/etc/rancher/k3s`).
- SQLite приложения: `kubectl -n mira scale deploy/api --replicas=0`, затем
  скопировать `/var/lib/rancher/k3s/storage/pvc-*_mira_mira-data/` с хоста;
  либо `sqlite3 auth.db ".backup ..."` внутри пода, если положить sqlite3 в
  образ. Для демо достаточно первого варианта.
- OpenBao: `kubectl -n mira exec openbao-0 -- bao operator raft snapshot save
  /openbao/file/bao.snap` + копия PVC; unseal key — отдельно, офлайн.

Не хранить: unseal key, root token, AppRole secret ID, `.openbao/`.

## k3s: что изменено и почему

- `disable: [traefik, servicelb]` (`infra/k3s/config.yaml`,
  `infra/ansible/roles/k3s/defaults/main.yml`). servicelb нужен только для
  `type: LoadBalancer`; квота namespace запрещает такие Service
  (`services.loadbalancers: "0"`), ingress идёт через NodePort. Компромисс:
  будущий LoadBalancer потребует другого контроллера.
- `secrets-encryption: true` — Secret'ы шифруются в SQLite k3s. Применяется
  после рестарта k3s; существующие Secret'ы перешифровываются при следующей
  записи. Бэкап `state.db` при этом остаётся расшифровываемым только вместе с
  ключом шифрования k3s — храните `/var/lib/rancher/k3s/server/cred` в том же
  офлайн-наборе.

## Что намеренно не мигрировано

- Redis: приложение его не использует (сессии/кэш в SQLite и памяти).
- Мониторинг (Prometheus/Grafana/Loki/Tempo/Alloy) остаётся в `infra/` на
  хосте; в k8s его нет, поэтому в values чартов `metrics/prometheus` выключены.
- OpenBao переезжает в кластер (см. выше), но с ручным unseal и одним узлом.
- Нет HPA, PodDisruptionBudget и второй реплики api: SQLite + RWO-том
  допускают только один писатель; web/agent тоже по одной реплике, HA нет.
