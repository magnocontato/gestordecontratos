# Análise de Viabilidade: Transformação para Modelo SaaS (Multi-empresa)

Este documento apresenta uma análise detalhada sobre a viabilidade, complexidade e o roteiro necessário para transformar o atual **Gestor de Contratos Montreal** em uma plataforma **SaaS (Software as a Service)** multi-empresa/filial.

---

## 1. Contexto Atual
O sistema hoje opera em um modelo de **Single-Tenant** (Instância Única), onde todos os dados pertencem a uma única entidade organizacional. Embora já possua um sistema de permissões (RBAC) robusto, não há separação lógica de dados entre diferentes empresas.

---

## 2. Análise de Viabilidade Técnica

A transformação para SaaS é **altamente viável**, aproveitando a infraestrutura do Supabase (PostgreSQL + RLS).

### 2.1. Camada de Dados (Database)
*   **Segmentação:** A estratégia mais eficiente para este projeto é o **Shared Database com Row-Level Security (RLS)**.
*   **Alteração Necessária:** Todas as tabelas (`clientes`, `contratos`, `bmm`, `nota_fiscal`, `projetos`, `profiles`, etc.) deverão receber uma nova coluna: `account_id` (UUID), referenciando uma nova tabela `accounts`.
*   **Segurança:** Implementação de políticas de RLS no PostgreSQL para garantir que uma consulta de uma empresa "A" nunca retorne dados da empresa "B", mesmo que o desenvolvedor esqueça de filtrar no código.

### 2.2. Gestão de Contas (Master Admin)
*   Deverá ser criado um ambiente de "Super-Admin" (exclusivo para o perfil `Sistema` em uma conta mestre).
*   **Funcionalidades:** Listagem de empresas clientes, ativação/desativação de licenças, limites de usuários e auditoria global.

### 2.3. Autenticação e Perfil
*   O objeto `Profile` passará a ter um vínculo obrigatório com `account_id`.
*   No momento do login, a aplicação identifica a qual "tenant" o usuário pertence e carrega as configurações específicas daquela empresa (Logo, nome da filial, etc).

---

## 3. Matriz de Complexidade

| Componente | Complexidade | Descrição |
| :--- | :--- | :--- |
| **Modelagem de Dados** | **Média** | Adição de `account_id` e atualização de índices. |
| **Segurança (RLS)** | **Alta** | Reconfiguração de todas as políticas de acesso do Supabase para filtrar por conta. |
| **Ambiente de Gestão Local** | **Média** | Criação de telas de CRUD para o Super-Admin gerenciar as contas. |
| **Relatórios Consolidados** | **Alta** | Criação de Views ou Funções que agreguem dados entre contas preservando a performance. |
| **Interoperabilidade** | **Baixa** | O Frontend React já é modular e facilita a adaptação de rotas dinâmicas. |

---

## 4. Roteiro de Implementação Sugerido

### Fase 1: Fundação SaaS
1.  Criar tabela `accounts` (ID, Nome, CNPJ, Status, Plano).
2.  Adicionar `account_id` em todas as tabelas existentes.
3.  Migrar dados atuais para uma "Conta Padrão (Mestre)".

### Fase 2: Blindagem e Isolamento
1.  Ativar e configurar RLS no PostgreSQL para todas as tabelas.
2.  Ajustar o `supabaseClient` ou os hooks de busca para incluir o `tenant_id` em todas as mutações (insert/update).

### Fase 3: Portal do Super-Admin
1.  Desenvolver o módulo de "Gestão de Clientes SaaS".
2.  Implementar lógica de bloqueio de acesso para empresas desativadas.

### Fase 4: Inteligência de Negócio (BI)
1.  Desenvolver o Dashboard consolidado para o Super-Admin.
2.  Implementar filtros por empresa/filial nos relatórios já existentes.

---

## 5. Conclusão e Recomendação

A transformação do projeto em SaaS é o caminho natural para escalabilidade. A arquitetura atual baseada em Supabase simplifica muito o isolamento de dados via RLS, o que reduz o risco de vazamento de informações entre empresas.

**Recomendação:** Iniciar pela **Fase 1** (Alteração de Schema) o quanto antes, pois quanto maior o volume de dados atual, mais complexa se torna a migração retroativa. O projeto está 80% preparado em termos de interface, necessitando apenas da "inteligência de segmentação" no back-end.

---
*Documento gerado para análise de Gerência e Configuração.*
