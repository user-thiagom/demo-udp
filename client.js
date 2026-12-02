const dgram = require('node:dgram');

// Criando um socket UDP
const client = dgram.createSocket('udp4');
const udpPort = Number(process.env.UDP_PORT || 5006);

const updates = [100, 105, 110, 115, 120];

let index = 0;

// Enviando uma atualização a cada segundo
const timer = setInterval(() => {
  if (index >= updates.length) {
    clearInterval(timer);
    client.close();
    return;
  }

  const speed = updates[index];
  const message = JSON.stringify({
    jogo: 'udp-racer',
    sequencia: index + 1,
    velocidade: speed,
    unidade: 'km/h',
    comando: 'cliente-demo',
  });
  index += 1;

  client.send(message, udpPort, '127.0.0.1', (error) => {
    if (error) {
      console.error('Erro ao enviar:', error);
    } else {
      console.log('Enviado:', JSON.parse(message));
    }
  });
}, 1000);
