
const dgram = require('node:dgram');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

// Criando um socket UDP
const server = dgram.createSocket('udp4');
const gameSender = dgram.createSocket('udp4');
const udpPort = Number(process.env.UDP_PORT || 5006);
const httpPort = Number(process.env.PORT || 3001);
const simulation = { lossPercent: 0, sent: 0, received: 0, lost: 0, sequence: 0, lastApplied: null };

function simulationSnapshot() {
  return {
    type: 'simulation',
    stats: {
      sent: simulation.sent,
      received: simulation.received,
      lost: simulation.lost,
      lossPercent: simulation.lossPercent,
    },
    lastApplied: simulation.lastApplied,
  };
}

const dashboard = http.createServer((request, response) => {
  if (request.method === 'POST' && request.url === '/settings') {
    let body = '';
    request.setEncoding('utf8');
    request.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1024) request.destroy();
    });
    request.on('end', () => {
      try {
        const settings = JSON.parse(body);
        if (!Number.isFinite(settings.lossPercent) || settings.lossPercent < 0 || settings.lossPercent > 100) {
          response.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          response.end(JSON.stringify({ error: 'A perda simulada deve ficar entre 0% e 100%.' }));
          return;
        }
        simulation.lossPercent = Math.round(settings.lossPercent);
        response.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        response.end(JSON.stringify({ lossPercent: simulation.lossPercent }));
        publish(simulationSnapshot());
      } catch {
        response.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
        response.end(JSON.stringify({ error: 'Requisição inválida.' }));
      }
    });
    return;
  }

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

        const packetSequence = ++simulation.sequence;
        const payload = Buffer.from(JSON.stringify({
          jogo: 'udp-racer',
          velocidade: Math.round(update.speed),
          unidade: 'km/h',
          comando: update.command,
          sequencia: packetSequence,
          sequenciaCliente: Number.isInteger(update.sequence) ? update.sequence : null,
        }));
        gameSender.send(payload, udpPort, '127.0.0.1', (error) => {
          if (error) {
            response.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            response.end(JSON.stringify({ error: 'Não foi possível enviar o datagrama UDP.' }));
            return;
          }
          simulation.sent += 1;
          response.writeHead(202, { 'Content-Type': 'application/json; charset=utf-8' });
          response.end(JSON.stringify({ sent: true, stats: simulationSnapshot().stats }));
          publish(simulationSnapshot());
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
    response.write(`data: ${JSON.stringify({
      type: 'snapshot', count, datagrams,
      udpPort,
      stats: simulationSnapshot().stats,
      lastApplied: simulation.lastApplied,
    })}\n\n`);
    eventClients.add(response);
    request.on('close', () => eventClients.delete(response));
    return;
  }

  if (request.url === '/' || request.url === '/index.html') {
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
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
  let parsedPayload;
  try { parsedPayload = JSON.parse(message.toString('utf8')); } catch { parsedPayload = null; }

  if (Math.random() * 100 < simulation.lossPercent) {
    simulation.lost += 1;
    const lossEvent = {
      type: 'loss',
      sequence: parsedPayload?.sequencia ?? null,
      payload: message.toString('utf8'),
      stats: simulationSnapshot().stats,
      lastApplied: simulation.lastApplied,
    };
    console.log(`Perda simulada (${simulation.lossPercent}%): ${lossEvent.sequence ?? 'sem sequência'}`);
    publish(lossEvent);
    return;
  }

  const datagram = {
    id: count + 1,
    time: new Date().toISOString(),
    sourceAddress: remoteInfo.address,
    sourcePort: remoteInfo.port,
    destinationAddress: server.address().address,
    destinationPort: udpPort,
    payload: message.toString('utf8'),
    bytes: message.length,
    udpLength: message.length + 8,
    sequence: parsedPayload?.sequencia ?? null,
  };
  count += 1;
  datagrams.unshift(datagram);
  if (datagrams.length > HISTORY_LIMIT) datagrams.pop();
  simulation.received += 1;
  simulation.lastApplied = {
    sequence: datagram.sequence,
    speed: Number.isFinite(parsedPayload?.velocidade) ? parsedPayload.velocidade : null,
    command: parsedPayload?.comando ?? null,
    time: datagram.time,
  };

  console.log(
    `Recebido: ${message.toString()}`
  );

  console.log(
    `Origem: ${remoteInfo.address}:${remoteInfo.port}`
  );
  publish({ type: 'datagram', count, datagram, stats: simulationSnapshot().stats, lastApplied: simulation.lastApplied });
});

// Iniciando o servidor na porta 5005
server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`A porta UDP ${udpPort} já está ocupada. Encerre o servidor antigo ou inicie com UDP_PORT=5006.`);
  } else {
    console.error('Erro no servidor UDP:', error);
  }
  process.exit(1);
});

dashboard.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`A porta HTTP ${httpPort} já está ocupada. Encerre o painel antigo ou inicie com PORT=3001.`);
  } else {
    console.error('Erro no painel HTTP:', error);
  }
  server.close();
  process.exit(1);
});

server.bind(udpPort, '127.0.0.1', () => {
  console.log(`Servidor UDP aguardando mensagens na porta ${udpPort}...`);
  dashboard.listen(httpPort, '127.0.0.1', () => {
    console.log(`Painel aberto em http://127.0.0.1:${httpPort}`);
  });
});
