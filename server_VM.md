# Análise de Viabilidade Técnica: Servidores Virtuais (BH)

Este documento apresenta uma análise comparativa de quatro configurações de máquinas virtuais (VMs) disponíveis para a implantação do **Gestor de Contratos Montreal**, considerando que o servidor deverá hospedar simultaneamente o **Serviço Web (API Node.js + Frontend)** e o **SGBD PostgreSQL**.

---

## 1. Comparativo de Hardware (Configurações Extraídas)

| Atributo | PAARBORLNX | **PAGITFSCM** | PANEXUSLNX | PASONARQLNX |
| :--- | :---: | :---: | :---: | :---: |
| **vCPUs** | 1 | **3** | 1 | 1 |
| **Memória RAM Total** | 7,3 GiB | 8,0 GiB | 7,3 GiB | 8,3 GiB |
| **RAM Disponível** | 6,6 GiB | 3,2 GiB | 7,0 GiB | 6,3 GiB |
| **Armazenamento (/)** | 126 GiB | 49 GiB | 126 GiB | 126 GiB |

---

## 2. Análise Crítica dos Requisitos vs. Disponibilidade

De acordo com o documento de especificações técnicas (`server_specs.md`), o sistema requer no mínimo **2 vCPUs** e **4 GB de RAM** para uma operação estável em produção, sendo recomendados **4 vCPUs** e **8 GB de RAM**.

### 2.1. O Fator CPU (Gargalo de Processamento)
As máquinas `PAARBORLNX`, `PANEXUSLNX` e `PASONARQLNX` possuem apenas **1 vCPU**. Em um cenário onde o banco de dados PostgreSQL e a API Node.js dividem o mesmo núcleo, haverá alta latência em operações de escrita e busca complexa, tornando o uso do sistema lento em momentos de concorrência.

### 2.2. O Fator Memória (Caching do DB)
O PostgreSQL utiliza a RAM intensivamente para `shared_buffers`. Todas as máquinas possuem cerca de 8GB, o que é excelente. No entanto, a máquina **PAGITFSCM** já apresenta **4,7 GiB em uso**, restando pouco espaço para o crescimento dos processos do sistema caso os serviços atuais não sejam desativados.

### 2.3. O Fator Armazenamento (Persistent Storage)
O armazenamento de 126 GiB nas outras máquinas é superior, mas o **PAGITFSCM** com 49 GiB atende ao requisito recomendado no manual técnico (50 GiB).

---

## 3. Conclusão e Recomendação

Após análise detalhada, a melhor opção para a implantação é a máquina:

### 🏆 **PAGITFSCM**

**Justificativa:**
1.  **Processamento Multi-núcleo:** É a única máquina com **3 vCPUs**, o que permite ao sistema operacional atribuir núcleos distintos para o PostgreSQL e para o Nginx/Node.js, evitando que uma consulta pesada no banco trave a interface web.
2.  **Equilíbrio de Recursos:** Possui 8 GB de RAM física, o que permite uma configuração otimizada de memória para o banco de dados.
3.  **Conformidade Técnica:** É a configuração que mais se aproxima dos requisitos recomendados para produção.

**Observação Obligatória:**
Caso o uso atual de 4,7 GiB de RAM seja de processos que não podem ser encerrados, recomenda-se a máquina **PASONARQLNX**, sabendo que o desempenho será limitado pelo processamento em um único núcleo (single-thread bottleneck).
