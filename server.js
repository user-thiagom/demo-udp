
const dgram = require('node:dgram');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

// Criando um socket UDP
const server = dgram.createSocket('udp4');
const gameSender = dgram.createSocket('udp4');
const dashboard = http.createServer((request, response) => {
  if (request.method === 'POST' && request.url === '/drive') {
    let body = '';
    request.setEncoding('utf8');
    request.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1024) request.destroy();
    });
    request.on('end', () => {
      try {
        const update = JSON.parse(body);
        if (!Number.isFinite(update.speed) || update.speed < 0 || update.speed > 220) {
          response.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          response.end(JSON.stringify({ error: 'Velocidade inválida.' }));
          return;
        }

        const payload = Buffer.from(JSON.stringify({
          jogo: 'udp-racer',
          velocidade: Math.round(update.speed),
          unidade: 'km/h',
          comando: update.command,
        }));
        gameSender.send(payload, 5005, '127.0.0.1', (error) => {
          if (error) {
            response.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            response.end(JSON.stringify({ error: 'Não foi possível enviar o datagrama UDP.' }));
            return;
          }
          response.writeHead(202, { 'Content-Type': 'application/json; charset=utf-8' });
          response.end(JSON.stringify({ sent: true }));
        });
      } catch {
        response.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        response.end(JSON.stringify({ error: 'Requisição inválida.' }));
      }
    });
    return;
  }

  if (request.url === '/events') {
    response.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    response.write(`data: ${JSON.stringify({ type: 'snapshot', count, datagrams })}\n\n`);
    eventClients.add(response);
    request.on('close', () => eventClients.delete(response));
    return;
  }

  if (request.url === '/' || request.url === '/index.html') {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    fs.createReadStream(path.join(__dirname, 'dashboard.html')).pipe(response);
    return;
  }

  response.writeHead(404);
  response.end('Não encontrado');
});

let count = 0;
const datagrams = [];
const eventClients = new Set();
const HISTORY_LIMIT = 100;

function publish(event) {
  const line = `data: ${JSON.stringify(event)}\n\n`;
  for (const client of eventClients) client.write(line);
}

// Escutando mensagens recebidas
server.on('message', (message, remoteInfo) => {
  const datagram = {
    id: count + 1,
    time: new Date().toISOString(),
    sourceAddress: remoteInfo.address,
    sourcePort: remoteInfo.port,
    destinationPort: server.address().port,
    payload: message.toString('utf8'),
    bytes: message.length,
  };
  count += 1;
  datagrams.unshift(datagram);
  if (datagrams.length > HISTORY_LIMIT) datagrams.pop();

  console.log(
    `Recebido: ${message.toString()}`
  );

  console.log(
    `Origem: ${remoteInfo.address}:${remoteInfo.port}`
  );
  publish({ type: 'datagram', count, datagram });
});

// Iniciando o servidor na porta 5005
server.bind(5005, '127.0.0.1', () => {
  console.log('Servidor UDP aguardando mensagens...');
});

dashboard.listen(3000, '127.0.0.1', () => {
  console.log('Painel aberto em http://127.0.0.1:3000');
});
