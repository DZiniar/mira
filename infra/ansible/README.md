# Ansible: base + k3s

Ставит базовый слой Debian/Ubuntu и single-node k3s. Приложение не трогает:
дальше ArgoCD и `infra/k8s`.

```bash
cd infra/ansible
cp inventory.example.ini inventory.ini   # адрес, пользователь, SSH-ключ
# несекретные значения ноды — group_vars/k3s.yml
ansible-playbook playbook.yml --check --diff
ansible-playbook playbook.yml -e k3s_token="$(openssl rand -hex 32)"
```

- Коллекции не нужны, только `ansible-core`; `requirements.yml` поэтому нет.
- Токен k3s нужен при первой установке. Хранить в ansible-vault или передавать
  через `-e`; в git его нет.
- Версия k3s зафиксирована в `roles/k3s/defaults/main.yml`
  (`v1.37.3+k3s1`). Проверить стабильный канал перед обновлением.
- `base` выключает swap, включает `br_netfilter`, `overlay`, `ip_forward`,
  ставит chrony и unattended-upgrades, настраивает ufw (22/80/443/6443,
  pod/service CIDR, VXLAN 8472/udp).
- `k3s` рендерит `/etc/rancher/k3s/config.yaml` только из непустых значений,
  отключает Traefik, ждёт `Ready` и копирует kubeconfig на контроллер в
  `~/.kube/<inventory_hostname>.yaml` (адрес сервера заменяется на
  `k3s_api_host`).
- kubeconfig содержит admin-токен: файл в `~/.kube`, режим `0600`, не в git.

Проверка без сервера:

```bash
ansible-playbook -i inventory.example.ini playbook.yml --syntax-check
ansible-lint playbook.yml
```
