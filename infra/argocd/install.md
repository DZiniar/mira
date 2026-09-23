# ArgoCD на single-node k3s

Установка ArgoCD в существующий k3s-кластер. Приложение Mira в k8s пока не
переезжает: `infra/k8s` содержит только namespace, квоты и NetworkPolicy.

## Предварительно

- k3s установлен через `ansible/playbook.yml`, нода `Ready`.
- `kubectl` на рабочей машине смотрит на кластер:

  ```bash
  export KUBECONFIG=~/.kube/mira-k3s.yaml
  kubectl get nodes
  ```

- Встроенный Traefik отключён (`disable: [traefik]`), поэтому Ingress в
  кластере нет. UI открывается через `kubectl port-forward` или через внешний
  Caddy.

## Установка Helm-чартом

```bash
helm repo add argo https://argoproj.github.io/argo-helm
helm repo update
# Версию зафиксировать по `helm search repo argo/argo-cd`.
helm upgrade --install argocd argo/argo-cd \
  --namespace argocd --create-namespace \
  --version <chart-version> \
  -f values.yaml
kubectl -n argocd rollout status deploy/argocd-server
```

Без Helm можно применить upstream-манифесты:

```bash
kubectl create namespace argocd
kubectl apply -n argocd -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
```

`values.yaml` ставит `server.service.type=ClusterIP`, отключает Ingress и
включает `server.insecure=true` (TLS снаружи). Для single-node это дешевле и не
занимает 80/443, которые уже держат HAProxy и Caddy.

## Доступ к UI

Вариант по умолчанию — loopback, без публикации портов:

```bash
kubectl -n argocd port-forward svc/argocd-server 8080:80
# http://127.0.0.1:8080
```

Начальный пароль администратора:

```bash
kubectl -n argocd get secret argocd-initial-admin-secret \
  -o jsonpath='{.data.password}' | base64 -d; echo
```

Сразу после первого входа сменить пароль (`argocd account update-password` или
UI) и удалить secret `argocd-initial-admin-secret`.

Публичный доступ через текущий Caddy (по аналогии с `mira.dziniar.dev`): открыть
ArgoCD как `NodePort` только на loopback-интерфейсе не получится, NodePort
слушает все адреса. Безопаснее оставить `ClusterIP` + `port-forward` в
systemd-юните или поставить Caddy внутрь кластера. Если всё же нужен NodePort:

```bash
helm upgrade argocd argo/argo-cd -n argocd -f values.yaml \
  --set server.service.type=NodePort --set server.service.nodePortHttp=30080
```

и закрыть 30080 файрволом, оставив доступ только с адреса Caddy/HAProxy. Caddy
проксирует `argocd.example.com` на `127.0.0.1:30080` (HTTP, без TLS внутри).

## Репозиторий и приложение

Репозиторий `DZiniar/mira` публичный, поэтому креденшелы не нужны. Если доступ
закроют, добавить их отдельным Secret в namespace `argocd`, не в git:

```bash
argocd repo add https://github.com/DZiniar/mira.git \
  --username <user> --password <token>
```

Применить проект и приложение:

```bash
kubectl apply -f argocd/project.yaml
kubectl apply -f argocd/application.yaml
kubectl -n argocd get application mira
```

`Application` синхронизирует `infra/k8s` из ветки `main` с автосинком, prune и
selfHeal. Пока там только namespace `mira`, ResourceQuota, LimitRange и
NetworkPolicy — приложение не разворачивается.

## Замечания

- `resources-finalizer` удаляет ресурсы приложения вместе с `Application`.
  Вместе с namespace `mira` это удалит и будущие данные в нём. Убирать
  finalizer, если приложение когда-нибудь будет хранить состояние.
- ArgoCD-контроллер видит весь кластер; это ожидаемо для single-node. Позже
  ограничить RBAC и вынести ArgoCD на отдельную ноду.
- Секреты приложения (OpenBao, токены) сюда не входят; для k8s понадобится
  External Secrets/Sealed Secrets отдельным решением.
