# UDP Racer

Demonstracao de comunicacao UDP em Node.js com um jogo arcade de corrida e um painel em tempo real.

O projeto envia comandos de velocidade pelo protocolo UDP, recebe os datagramas em um servidor local e mostra a comunicacao em um painel web. O painel tambem permite simular perda de pacotes para observar o comportamento da comunicacao.

## Funcionalidades

- Jogo arcade de corrida em HTML5 Canvas.
- Envio de velocidade e comandos por datagramas UDP.
- Servidor HTTP para o painel em `http://127.0.0.1:3001`.
- Servidor UDP em `127.0.0.1:5006`.
- Atualizacoes em tempo real com Server-Sent Events.
- Historico dos ultimos 100 datagramas recebidos.
- Simulacao de perda configuravel entre 0% e 100%.
- Monitor com origem, porta, tamanho e conteudo dos pacotes.
- Cliente de demonstracao com sequencias de velocidade.

## Tecnologias

- Node.js
- Modulo `node:dgram` para UDP
- Modulo `node:http` para o painel web
- HTML, CSS e JavaScript no navegador
- Server-Sent Events para atualizacoes em tempo real

Nao ha dependencias externas nem etapa de instalacao de pacotes.

## Estrutura do projeto

```text
udp/
|-- client.js        Cliente UDP de demonstracao
|-- dashboard.html   Interface do jogo e monitor
|-- server.js        Servidores UDP e HTTP
|-- package.json     Scripts e metadados do projeto
`-- README.md        Documentacao
```

## Requisitos

- Node.js 18 ou superior
- Navegador moderno

Confira o Node.js instalado:

```powershell
node --version
```

## Como executar

Na pasta do projeto, inicie o servidor UDP e o painel HTTP:

```powershell
npm start
```

Abra o painel no navegador:

```text
http://127.0.0.1:3001
```

Use as setas ou as teclas `W`, `A`, `S` e `D` no jogo para alterar a velocidade e enviar comandos UDP.

## Cliente de demonstracao

Em outro terminal, execute o cliente automatizado:

```powershell
npm run client
```

O cliente envia cinco velocidades, uma por segundo:

```text
100, 105, 110, 115 e 120 km/h
```

## Scripts disponiveis

| Comando | Acao |
|---|---|
| `npm start` | Inicia o servidor UDP e o painel HTTP |
| `npm run client` | Executa o cliente UDP de demonstracao |
| `npm run demo` | Alias para `npm start` |

## Configuracao de portas

As portas padrao sao:

| Recurso | Porta |
|---|---:|
| Painel HTTP | 3001 |
| Servidor UDP | 5006 |

Para usar portas diferentes:

```powershell
$env:PORT="3002"
$env:UDP_PORT="5007"
npm start
```

Para executar o cliente na mesma porta UDP configurada no servidor:

```powershell
$env:UDP_PORT="5007"
npm run client
```

## Simulacao de perda

No painel, ajuste o controle **Perda simulada no servidor** de 0% a 100%.

- O servidor descarta datagramas aleatoriamente conforme a taxa configurada.
- O painel registra os pacotes descartados e os pacotes recebidos.
- A perda nao impede o envio dos proximos comandos.

## Formato dos datagramas

O jogo envia payloads JSON semelhantes a:

```json
{
  "jogo": "udp-racer",
  "velocidade": 120,
  "unidade": "km/h",
  "comando": "ArrowUp",
  "sequencia": 12,
  "sequenciaCliente": 12
}
```

O cliente de demonstracao envia pacotes sem os campos `comando` e `sequenciaCliente`:

```json
{
  "jogo": "udp-racer",
  "sequencia": 1,
  "velocidade": 100,
  "unidade": "km/h",
  "comando": "cliente-demo"
}
```

## Como funciona

1. O jogo ou o cliente cria um datagrama JSON.
2. O cliente envia o datagrama para `127.0.0.1:5006`.
3. O servidor UDP recebe o pacote.
4. O servidor pode descartar o pacote conforme a taxa de perda configurada.
5. Se recebido, o servidor atualiza estatisticas e o historico.
6. Os eventos sao publicados no painel por Server-Sent Events.

## Solucao de problemas

### Porta UDP ja esta em uso

Encerre a instancia antiga do servidor ou use outra porta UDP:

```powershell
$env:UDP_PORT="5007"
npm start
```

Depois, atualize o cliente para usar a mesma porta:

```powershell
$env:UDP_PORT="5007"
npm run client
```

### Porta HTTP ja esta em uso

Use outra porta para o painel:

```powershell
$env:PORT="3002"
npm start
```

Depois acesse `http://127.0.0.1:3002`.

### O painel nao atualiza

- Confirme que o servidor continua em execucao.
- Atualize a pagina do painel.
- Verifique se a porta HTTP no navegador corresponde a configuracao de `PORT`.
- Confira mensagens de erro no terminal.
