# Inscrição do Dia 1 no site

A inscrição do dia aberto (Dia 1, 20/02/2027) sai do Luma e passa a ser feita no próprio site, em **/register/day1**. O cartão "Dia aberto" em /register leva para lá.

## Fluxo

1. A pessoa abre /register e escolhe "Dia aberto" ou "Hackathon".
2. Em /register/day1 ela preenche: nome completo, e-mail, telefone, cidade, estado (UF), nível de ensino, instituição, curso e LinkedIn (opcional). Instituição e curso são obrigatórios para estudantes e opcionais para quem já se formou.
3. Ela aceita a política de privacidade (obrigatório). Pode marcar, se quiser, o compartilhamento com os patrocinadores para recrutamento (opcional, desmarcado).
4. O formulário envia para POST /api/register/day1. A inscrição entra como **pending**.
5. Se o e-mail já estiver inscrito, a resposta é "Você já está inscrito.", sem erro.
6. A tela mostra "Inscrição recebida." e diz que a confirmação da vaga chega depois da seleção.

O e-mail é guardado em minúsculas e é único, então serve para cruzar com as inscrições do hackathon.

## Dados

Tabela day1_registrations, em db/day1_registrations.sql, no mesmo Neon da waitlist (DATABASE_URL). Aplique o arquivo uma vez no banco antes de abrir as inscrições. Nada foi aplicado ainda.

Status: pending, approved, waitlist, declined, cancelled.

## Regra de aprovação

Definida na reunião de 30/12: o dia aberto tem 250 vagas, 100 reservadas para quem for aprovado no hackathon e 150 para o público.

O script scripts/approve-day1.ts:

1. aprova quem está inscrito no Dia 1 e foi aprovado no hackathon (vaga garantida, fora das 150);
2. das inscrições restantes, aprova as 150 primeiras por created_at;
3. coloca o resto na lista de espera (waitlist).

Inscrições canceladas ou recusadas não mudam. Rodar de novo recalcula tudo a partir do estado atual.

~~~bash
cd frontend
# simulação: só mostra os números
npm run approve:day1 -- --hackathon-approved aprovados.txt
# grava os status no banco
npm run approve:day1 -- --hackathon-approved aprovados.txt --apply
~~~

aprovados.txt tem um e-mail por linha (ou um CSV com o e-mail na primeira coluna). Sem --registrations, o script lê DATABASE_URL do ambiente ou de .env.local. Com --registrations dia1.json, ele usa um export em JSON e não toca no banco.

O script também informa quantos aprovados no hackathon não se inscreveram no Dia 1.

## E-mail de confirmação

O e-mail diz que a inscrição foi recebida e que a vaga só é confirmada depois da seleção. Vai com um convite .ics para 20/02/2027, das 08:00 às 19:00 (horário de Fortaleza), no Palazzo Cristal Recepções, Cabedelo/PB. Os horários vêm do evento do Dia 1 no Luma.

O envio fica atrás da interface EmailProvider (lib/register/day1-email.ts). Ele só envia, pelo Resend, quando RESEND_API_KEY e RESEND_FROM_EMAIL estão definidos. Sem isso, a inscrição funciona e nenhum e-mail sai. Uma falha no envio não derruba a inscrição.

## Variáveis de ambiente

| Variável | Para quê |
| --- | --- |
| DATABASE_URL | Neon, a mesma da waitlist |
| NEXT_PUBLIC_REGISTER_MOCK=1 | em desenvolvimento, guarda as inscrições em memória, sem banco |
| RESEND_API_KEY, RESEND_FROM_EMAIL | opcionais, para enviar a confirmação |

## Testar localmente

~~~bash
cd frontend
npm install
echo "NEXT_PUBLIC_REGISTER_MOCK=1" > .env.local
npm run dev
~~~

Abra http://localhost:3000/register e escolha "Dia aberto". Envie o mesmo e-mail duas vezes para ver "Você já está inscrito.". As inscrições do modo mock ficam em memória e somem quando o servidor reinicia.

~~~bash
npm run lint
npm run typecheck
npm test
npm run build
~~~
