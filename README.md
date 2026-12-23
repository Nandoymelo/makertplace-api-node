# Marketplace MS

Conjunto de microsserviços da plataforma Marketplace, desenvolvido com NestJS e TypeScript.

## Serviços

| Serviço | Responsabilidade | Porta local |
| --- | --- | ---: |
| [API Gateway](./api-gateway) | Ponto de entrada das requisições da plataforma | 3000 |
| [Checkout Service](./checkout-service) | Fluxo de checkout e criação de pedidos | 3003 |
| [Payments Service](./payments-service) | Processamento de pagamentos e integração com o gateway | 3004 |
| [Messaging Service](./messaging-service) | Mensageria entre os serviços | — |

> As portas são as configurações locais observadas nos serviços e podem ser alteradas por variáveis de ambiente.

## Requisitos

- Node.js e npm
- Docker e Docker Compose para os serviços de infraestrutura
- PostgreSQL e RabbitMQ, localmente ou por Docker

## Configuração

Cada serviço possui seu próprio arquivo de ambiente. Entre na pasta do serviço, copie `.env.example` para `.env` quando disponível e ajuste as configurações para seu ambiente. Não compartilhe arquivos `.env` nem credenciais reais.

## Executar um serviço

Instale as dependências e inicie cada aplicação em seu próprio terminal:

```bash
cd api-gateway
npm install
npm run start:dev
```

Repita o processo em `checkout-service` e `payments-service`. Consulte os arquivos `docker-compose.yml` ou `docker-compose.yaml` de cada serviço para iniciar suas dependências.

## Testes

Os serviços NestJS incluem scripts npm para testes. Execute-os dentro da pasta do serviço:

```bash
npm test
npm run test:e2e
```

## Integrações

Os serviços usam HTTP para comunicação síncrona e RabbitMQ para mensageria. Configure URLs, credenciais e nomes de filas/exchanges nos arquivos de ambiente de cada serviço.
