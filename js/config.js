/*
 * ============================================================
 *  CONFIGURAÇÕES DO SITE: edite aqui e salve (Commit changes)
 *  Em 1 ou 2 minutos o site atualiza sozinho.
 * ============================================================
 */
window.SITE = {

  // WhatsApp que recebe os pedidos (55 + DDD + número, só números)
  whatsapp: '5511946755315',
  instagram: 'rafa_xavier_profissional',
  address: '', // ex: 'Rua das Flores, 123 – Centro, São Paulo'

  // ---------------- PIX ----------------
  // Cole a chave PIX entre as aspas: CPF, CNPJ, e-mail, telefone (+5511...) ou chave aleatória.
  // Se ficar vazio, a cliente manda o pedido no WhatsApp e a Rafaela envia o PIX por lá.
  pixKey: '',
  pixName: 'RAFAELA XAVIER', // nome do recebedor, como está no banco (sem acento)
  pixCity: 'SAO PAULO',      // cidade (sem acento)
  depositPercent: 100,       // 100 = paga tudo na hora; 50 = sinal de 50%

  // ---------------- HORÁRIOS ----------------
  // 0 = domingo, 1 = segunda ... 6 = sábado. null = fechado.
  hours: {
    0: null,
    1: { open: '09:00', close: '19:00' },
    2: { open: '09:00', close: '19:00' },
    3: { open: '09:00', close: '19:00' },
    4: { open: '09:00', close: '19:00' },
    5: { open: '09:00', close: '19:00' },
    6: { open: '08:00', close: '17:00' }
  },
  slotMinutes: 30,  // intervalo entre os horários oferecidos
  blockedDates: [], // folgas e feriados, ex: ['2026-12-25', '2027-01-01']

  // ---------------- SERVIÇOS ----------------
  categories: [
    { id: 'unhas', name: 'Unhas', icon: '💅', desc: 'Manicure, pedicure e spa' },
    { id: 'cabelo', name: 'Cabelo', icon: '💇‍♀️', desc: 'Corte, escova, tintura e progressiva' },
    { id: 'cronograma', name: 'Cronograma Capilar', icon: '💧', desc: 'Hidratação, nutrição e reconstrução' },
    { id: 'sobrancelhas', name: 'Sobrancelhas', icon: '✨', desc: 'Design, henna, brow e micropigmentação' }
  ],
  // price = preço em reais | duration = duração em minutos
  // fromPrice: true mostra "a partir de" | hidden: true esconde do site
  services: [
    { id: 'mani-pedi', cat: 'unhas', name: 'Manicure e pedicure tradicional', price: 70, duration: 90 },
    { id: 'mao', cat: 'unhas', name: 'Mão', price: 40, duration: 45 },
    { id: 'pe', cat: 'unhas', name: 'Pé', price: 40, duration: 45 },
    { id: 'spa-pes', cat: 'unhas', name: 'SPA dos pés', price: 70, duration: 60 },
    { id: 'spa-pedicure', cat: 'unhas', name: 'SPA mais pedicure', price: 100, duration: 90 },

    { id: 'escova', cat: 'cabelo', name: 'Escova', price: 50, fromPrice: true, duration: 60 },
    { id: 'corte', cat: 'cabelo', name: 'Corte de cabelo', price: 50, duration: 45 },
    { id: 'corte-escova', cat: 'cabelo', name: 'Corte com escova', price: 80, duration: 90 },
    { id: 'tintura', cat: 'cabelo', name: 'Aplicação de tintura', price: 50, duration: 60 },
    { id: 'tintura-escova', cat: 'cabelo', name: 'Aplicação de tintura com escova', price: 80, duration: 120 },
    { id: 'progressiva', cat: 'cabelo', name: 'Progressiva sem formol', price: 200, duration: 180 },
    { id: 'botox', cat: 'cabelo', name: 'Botox capilar', price: 100, duration: 120 },

    { id: 'hidratacao', cat: 'cronograma', name: 'Hidratação com escova', price: 100, duration: 90 },
    { id: 'nutricao', cat: 'cronograma', name: 'Nutrição com escova', price: 100, duration: 90 },
    { id: 'reconstrucao', cat: 'cronograma', name: 'Reconstrução com escova', price: 100, duration: 90 },
    { id: 'pacote-cronograma', cat: 'cronograma', name: 'Pacote completo de cronograma capilar', price: 250, duration: 120, note: 'Hidratação + nutrição + reconstrução' },

    { id: 'design', cat: 'sobrancelhas', name: 'Design personalizado', price: 40, duration: 30 },
    { id: 'design-henna', cat: 'sobrancelhas', name: 'Design com henna', price: 60, duration: 45 },
    { id: 'brow', cat: 'sobrancelhas', name: 'Brow lamination', price: 80, duration: 60 },
    { id: 'micro', cat: 'sobrancelhas', name: 'Micropigmentação fio a fio', price: 300, duration: 150, note: 'Não inclui retoque' }
  ],

  // ---------------- AVALIAÇÕES (do Google) ----------------
  reviews: [
    { name: 'Gabriella Xavier', stars: 5, when: '4 meses atrás', text: 'A Rafaela é uma profissional impecável! Faço questão de recomendar de olhos fechados. Além de um atendimento incrível, ela brilha em tudo o que faz.', img: 'img/unha-cafe.jpg' },
    { name: 'Rafaela Lopes', stars: 5, when: '4 meses atrás', text: 'A melhor que temos! Somos recebidas com amor, bons momentos e cafezinho 🧡✨🌻' },
    { name: 'Sandra Portela', stars: 5, when: '3 meses atrás', text: 'Super indico as meninas, são maravilhosas. A Rafaela e a Jaqueline, super profissionais.' },
    { name: 'Sara Oliveira', stars: 5, when: '3 meses atrás', text: 'Serviços: salão de beleza, escova, corte de cabelo, pedicure e manicure. ⭐⭐⭐⭐⭐' }
  ]
};
