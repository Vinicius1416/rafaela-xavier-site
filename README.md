# Rafaela Xavier · Espaço de Beleza

Site com serviços e preços, antes e depois, galeria, avaliações e **agendamento online**.
Publicado pelo GitHub Pages, de graça e sem servidor.

## Como o agendamento funciona
1. A cliente escolhe os serviços, o dia e o horário e preenche nome e WhatsApp.
2. **Com chave PIX configurada:** aparece o QR Code e o copia e cola com o valor certo. Ela paga e toca em "Já paguei": abre o WhatsApp da Rafaela com a mensagem pedindo para confirmar o pagamento.
3. **Sem chave PIX:** a cliente combina o pagamento pelo WhatsApp.
4. A Rafaela confere o pagamento no banco e confirma o horário pelo WhatsApp.

O site não bloqueia horários ocupados sozinho: a Rafaela confirma a disponibilidade quando recebe o pedido.

## Como mudar preços, horários, PIX e WhatsApp
Tudo fica em **[`js/config.js`](js/config.js)**:
1. Abra o arquivo no GitHub e clique no lápis ✏️ (Edit).
2. Altere o que precisar, por exemplo a chave PIX em `pixKey: ''`.
3. Clique em **Commit changes**. Em 1 ou 2 minutos o site atualiza.

Folgas e feriados vão em `blockedDates`, por exemplo `['2026-12-25']`.

## Arquivos
- `index.html`: página principal
- `agendar.html`: agendamento
- `js/config.js`: **configurações (edite aqui)**
- `css/`, `img/`: visual e fotos

## Painel da Rafaela (`admin.html`)
Para experimentar sem banco: `admin.html?demo` e `agendar.html?demo` no mesmo navegador.

Sem pagamento, o horário fica fechado por até 2 dias (ou até 3 horas antes do atendimento). Depois de 1 dia, o painel avisa a Rafaela.

Mostra quem agendou em cada dia e se pagou, avisa quando alguém paga, confirma ou recusa, e bloqueia horários ocupados.
Usa um banco gratuito no Supabase. Para ligar: **[`supabase/PASSO-A-PASSO.md`](supabase/PASSO-A-PASSO.md)**.

- Enquanto `js/supabase-config.js` estiver `null`, o site funciona só pelo WhatsApp, como descrito acima.
- Depois de ligado, preços, horários, folgas e PIX mudam **pelo painel**, e não mais pelo `js/config.js`.

A versão antiga, com servidor próprio, continua na branch [`versao-servidor`](../../tree/versao-servidor).
