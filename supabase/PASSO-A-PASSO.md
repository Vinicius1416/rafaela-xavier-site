# Ligar o painel no Supabase

## 1. Criar o projeto
1. Entre em https://supabase.com com o seu GitHub e clique em **New project**.
2. Nome: `rafaela-xavier`. Região: **South America (São Paulo)**. Crie e guarde a senha do banco.

## 2. Criar o login da Rafaela
1. No menu, abra **Authentication > Users > Add user > Create new user**.
2. Coloque o e-mail dela e uma senha forte, deixe **Auto Confirm User** marcado e crie.
3. Em **Authentication > Sign In / Providers**, desligue **Allow new users to sign up** e salve.

## 3. Criar as tabelas
1. Abra o arquivo [`banco.sql`](banco.sql) aqui no GitHub e copie tudo.
2. No Supabase, abra **SQL Editor > New query** e cole.
3. No começo, troque `EMAIL-DA-RAFAELA@gmail.com` pelo mesmo e-mail do passo 2. Troque só lá no Supabase, porque este repositório é público.
4. Clique em **Run**. Se o Supabase pedir confirmação, confirme. Deve aparecer "Success".

## 4. Ligar o site
1. No Supabase, clique em **Connect** (ou **Project Settings > API Keys**) e copie:
   - a **Project URL** (`https://....supabase.co`);
   - a chave **Publishable** (`sb_publishable_...`).
2. Coloque as duas em `js/supabase-config.js`, no lugar do `null`, como no exemplo do arquivo.

**Nunca** publique a chave **secret** / **service_role** nem a senha do banco.

## 5. Usar
1. Abra https://vinicius1416.github.io/rafaela-xavier-site/admin.html e entre com o e-mail e a senha do passo 2.
2. Em **Configurações**, cadastre a chave PIX, o nome e a cidade, confira os horários e salve.
3. Toque no sino para ligar as notificações.
4. Faça um agendamento de teste, de preferência com um PIX de valor baixo.

## Bom saber
- Os avisos tocam com o painel aberto. Com ele fechado, a Rafaela vê os pedidos quando abrir.
- "Já paguei" é só o aviso da cliente. Confira sempre no app do banco antes de confirmar.
- No plano grátis, o Supabase pode pausar um projeto sem uso por cerca de uma semana. Se acontecer, abra o Supabase e clique em **Restore project**. Enquanto estiver pausado, o agendamento online não funciona.
- Se ela esquecer a senha, apague e crie de novo o usuário em **Authentication > Users**, com o mesmo e-mail. Os agendamentos não se perdem.
