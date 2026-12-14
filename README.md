# Jogos da Loterias Brasileira

Site **informativo e independente** com resultados atualizados das loterias
federais brasileiras. Não é o site da Caixa, não vende apostas e não recebe
pagamentos. Para apostar e pagar com Pix, o visitante é direcionado ao canal
oficial: https://loteriasonline.caixa.gov.br/

## O que o site faz

- Resultados mais recentes (Mega-Sena, Lotofácil, Quina, Lotomania, Dupla Sena,
  Timemania, Dia de Sorte, +Milionária e Super Sete) consultados no serviço
  público de resultados das Loterias Caixa
  (`https://servicebus2.caixa.gov.br/portaldeloterias/api/<modalidade>`),
  com cache do último resultado no aparelho do visitante.
- Prêmio estimado e data do próximo concurso.
- Conferidor de jogo e gerador de números (aleatoriedade criptográfica).
- Login com e-mail/senha, conta Google e recuperação de senha via Supabase Auth.
- Política de Privacidade (LGPD), Termos de Uso, aviso +18 e jogo responsável.
- Segurança: HTTPS (GitHub Pages), Content-Security-Policy restritiva, nenhuma
  chave secreta no navegador, escape de todo dado vindo da API.

## Hospedagem (GitHub Pages)

1. Repositório público com os arquivos na raiz da branch `main`.
2. Em **Settings > Pages**, escolha **Deploy from a branch**, branch `main`,
   pasta `/ (root)` e salve.
3. O site fica em `https://<usuario>.github.io/<repositorio>/`.

## Ativar o login (Supabase, gratuito)

O código de login já está pronto; falta criar o projeto na conta do dono:

1. Crie uma conta em https://supabase.com e um projeto novo (plano Free).
2. Em **Authentication > Providers**, ative **Email** e **Google**
   (o Google pede criar credenciais OAuth no Google Cloud Console e colar
   Client ID e Client Secret no Supabase).
3. Em **Authentication > URL Configuration**, defina:
   - Site URL: `https://<usuario>.github.io/<repositorio>/`
   - Redirect URLs: a mesma URL acima.
4. Em **Project Settings > API**, copie a **Project URL** e a chave
   **anon/public** e cole em `config.js`. Essa chave é pública por design;
   nunca coloque a chave `service_role` no site.
5. Publique a alteração. Login, cadastro, Google e "esqueci minha senha"
   passam a funcionar.

## Arquivos

- `index.html` — página principal
- `style.css` — visual
- `app.js` — resultados, conferidor, gerador e login
- `config.js` — configuração pública do Supabase
- `privacidade.html` / `termos.html` — textos legais
