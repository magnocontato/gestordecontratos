# Especificação Técnica de Ambiente - Gestor de Contratos Montreal

Este documento detalha os requisitos técnicos e as especificações de infraestrutura necessários para a hospedagem do sistema em ambiente próprio (On-Premise ou Cloud Privada), utilizando o sistema operacional **Linux Debian 13 (Trixie)**.

---

## 1. Camada de Sistema Operacional (OS)
*   **Distribuição:** Linux Debian 13 (Trixie) - 64-bit.
*   **Kernel:** 6.1 ou superior recomendado.
*   **Gerenciador de Pacotes:** `apt`.

---

## 2. Camada de Aplicação (Runtime & Servidores Web)

A aplicação é composta por um Frontend React (SPA) e uma API Node.js.

### 2.1. Node.js & NPM
*   **Node.js:** Versão 20.x (LTS - Iron) ou 22.x.
*   **NPM:** Versão 10.x ou superior.
*   **Gerenciador de Processos:** [PM2](https://pm2.keymetrics.io/) (recomendado para manter o serviço da API ativo e monitorado).

### 2.2. Servidor Web / Proxy Reverso
*   **Nginx:** Versão 1.26 ou superior.
    *   **Função:** Servir os arquivos estáticos do Frontend (Vite build) e realizar o proxy reverso para as rotas de API (`/api/*`).

### 2.3. Build Tools
*   **TypeScript:** v5.7.3 (instalado via `npm`).
*   **Vite:** v6.1.0 (motor de build).

---

## 3. Camada de Dados (Database Layer)

O sistema utiliza o PostgreSQL como banco de dados relacional.

### 3.1. Banco de Dados Relacional
*   **PostgreSQL:** Versão 16.x ou superior.
*   **Extensões Necessárias:** `uuid-ossp`, `pgcrypto` (padrão no PostgreSQL para suporte a UUIDs e hashing).
*   **Codificação:** `UTF8`.

### 3.2. Persistência de Arquivos (Storage)
*   Como a aplicação utiliza Supabase Storage para anexos, o servidor deve ter conectividade externa (Porta 443) para o endpoint do Supabase, ou deve ser configurado um sistema de arquivos local/S3 compatível caso a migração seja total.

---

## 4. Infraestrutura e Requisitos de Hardware (Estimativa Manual)

Para um ambiente de produção estável (aprox. 50-100 usuários simultâneos):

| Componente | Especificação Mínima | Recomendado |
| :--- | :--- | :--- |
| **CPU** | 2 vCPUs | 4 vCPUs |
| **Memória RAM** | 4 GB | 8 GB |
| **Armazenamento** | 20 GB SSD (OS + App) | 50 GB+ SSD (Crescimento de DB/Logs) |
| **Rede** | Conectividade Internet (Portas 80, 443) | IP Fixo + DNS Configurado |

---

## 5. Dependências Complementares do Sistema

Os seguintes pacotes devem estar instalados no Debian via `apt`:

```bash
# Atualização de repositórios
sudo apt update

# Node.js (via nodesource ou repositório oficial)
sudo apt install nodejs npm

# Servidor Web e Banco de Dados
sudo apt install nginx-full postgresql-16 postgresql-client-16

# Utilitários de rede e segurança
sudo apt install curl git certbot python3-certbot-nginx
```

---

## 6. Configurações de Segurança Recomendadas

1.  **Firewall (UFW/NFTables):** Liberar apenas portas 22 (SSH), 80 (HTTP) e 443 (HTTPS).
2.  **Certificado SSL:** Utilização de TLS 1.3 via Let's Encrypt / Certbot.
3.  **Ambiente:** Variáveis de ambiente (`.env`) nunca devem ser expostas publicamente.
4.  **Backup:** Rotina de backup diário do banco de dados PostgreSQL (`pg_dump`).

---

## 7. Tarefas Agendadas (Cron Jobs)

O sistema prevê rotinas automáticas que devem ser configuradas no `crontab` do servidor Debian para garantir o funcionamento de alertas e notificações:

*   **Verificação de Notificações:**
    *   **Endpoint:** `/api/notifications/check-now`
    *   **Frequência:** A cada 3 dias (conforme `0 0 */3 * *`).
    *   **Implementação:** Pode ser feito via `curl` chamando a API local ou via script Node.js.

---

## 8. Variáveis de Ambiente Necessárias

O servidor deve possuir as seguintes variáveis configuradas no ambiente do processo:

*   `SUPABASE_URL`: Endpoint da API do Banco.
*   `SUPABASE_ANON_KEY`: Chave de acesso anônima.
*   `SUPABASE_SERVICE_ROLE_KEY`: Chave administrativa (para operações de API/Admin).
*   `NODE_ENV`: Definida como `production`.
*   (Opcional) `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` para o serviço de notificações por e-mail.
