# Rafaela Xavier · Espaço de Beleza: site com agendamento e PIX

## Como rodar
1. Instale o Node.js (versão 18 ou mais nova).
2. Na pasta do projeto:
   ```
   npm install
   ADMIN_PASSWORD=suaSenhaForte npm start
   ```
3. Abra http://localhost:3000 (site) e http://localhost:3000/admin (painel).

Senha padrão do painel: `rafaela123`. **Troque com ADMIN_PASSWORD antes de publicar.**

## Primeira coisa a fazer
Entre no painel → **Configurações** → cadastre a **chave PIX**, o nome do recebedor (igual ao do banco) e o endereço. Sem chave PIX o site não deixa a cliente pagar.

## Páginas
- `/` site: serviços e preços por categoria, antes/depois, galeria, avaliações e contato
- `/agendar` agendamento: serviços → calendário (seg–sáb) → dados → PIX → confirmação
- `/admin` painel: conferir pagamentos, agenda da semana, todos os agendamentos e configurações

## Como funciona o pagamento
1. A cliente escolhe os serviços, o dia e o horário. O horário fica reservado por 30 min.
2. O site gera um PIX (QR Code + copia e cola) **com o valor exato**, e o dinheiro cai direto na conta da chave cadastrada.
3. A cliente clica em "Já paguei" e pode anexar o comprovante.
4. O painel toca um som, mostra uma notificação e o contador aumenta.
5. A Rafaela confere no extrato do banco e clica em **Confirmar** ou **Não recebi**.
6. A página da cliente atualiza sozinha. Depois de confirmar, o painel oferece avisar a cliente pelo WhatsApp.

Dica: no painel, clique no 🔔 para liberar as notificações do navegador e deixe a aba aberta.

## Publicar na internet
Qualquer hospedagem Node serve (Render, Railway, Fly.io, uma VPS). Os dados ficam em `data/db.json` e os comprovantes em `data/comprovantes/`, então use um disco persistente e faça backup dessa pasta.

## Próximo passo (opcional)
Para confirmar o pagamento **automaticamente**, sem conferir no extrato, dá para integrar o Mercado Pago, Asaas ou Efí. Cada um exige uma conta e uma chave de API.
