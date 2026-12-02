const dgram = require('node:dgram');

// Criando um socket UDP
const client = dgram.createSocket('udp4');

const updates = [
  'Velocidade: 100 km/h',
  'Velocidade: 105 km/h',
  'Velocidade: 110 km/h',
  'Velocidade: 115 km/h',
  'Velocidade: 120 km/h',
];

let index = 0;

// Enviando uma atualização a cada segundo
const timer = setInterval(() => {
  if (index >= updates.length) {
    clearInterval(timer);
    client.close();
    return;
  }

  const message = updates[index++];

  client.send(message, 5005, '127.0.0.1', (error) => {
    if (error) {
      console.error('Erro ao enviar:', error);
    } else {
      console.log('Enviado:', message);
    }
  });
}, 1000);