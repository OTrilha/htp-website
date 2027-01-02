# Inscrição do Dia 1 no site

A inscrição do dia aberto (Dia 1, 20/02/2027) sai do Luma e passa a ser feita no próprio site, em **/register/open-day**. O cartão "Dia aberto" em /register leva para lá. O endereço antigo /register/day1 redireciona permanentemente para /register/open-day. As rotas da API continuam em /api/register/day1.

## Fluxo

1. A pessoa abre /register e escolhe "Dia aberto" ou "Hackathon".
2. Em /register/open-day ela preenche: nome completo, e-mail, CPF, estado de nascimento (UF), telefone, cidade, estado (UF), nível de ensino, instituição, curso, período atual e previsão de conclusão (MM/AAAA). GitHub, LinkedIn e site ou portfólio são opcionais. Instituição e curso são obrigatórios para estudantes e opcionais para quem já se formou. Período atual e previsão de conclusão são obrigatórios para estudantes e não são guardados para quem já se formou. O CPF é guardado somente com dígitos e não deve aparecer em logs.
3. Ela aceita a política de privacidade (obrigatório). Pode marcar, se quiser, dois consentimentos separados, ambos opcionais e desmarcados: o compartilhamento com os patrocinadores para recrutamento e o compartilhamento com a Fundação Estudar.
4. O formulário envia para POST /api/register/day1. A inscrição entra como **pending**.
5. Se já recebemos uma inscrição com o mesmo e-mail, a resposta é "Já recebemos sua inscrição.", sem erro.
6. A tela mostra "Recebemos sua inscrição!" e explica que isso ainda não garante a vaga: as vagas são limitadas, e a confirmação ou o aviso de lista de espera chega por e-mail depois do resultado do hackathon, por volta de 21/01.

## Consentimento para patrocinadores

O formulário tem um checkbox opcional, desmarcado, para compartilhar dados com os patrocinadores para recrutamento. O texto cita nominalmente as organizações definidas em content/day1.ts: CloudWalk, Tako e Valor Capital. A política de privacidade usa a mesma lista.

Um segundo checkbox, separado, opcional e desmarcado, autoriza o compartilhamento com a Fundação Estudar, gravado em consent_estudar e consent_estudar_at. Ao exportar dados para a Fundação Estudar, envie somente os participantes selecionados (status = 'approved') com consent_estudar = true e somente estes campos: nome completo, e-mail, CPF, estado de nascimento, curso, instituição, período e previsão de conclusão. A finalidade e a retenção seguem as cláusulas 8.8 e 8.13 do contrato assinado.

Ao alterar os destinatários ou os textos de consentimento, atualize também day1ConsentVersion em content/privacy.ts (a versão atual é v4).

## Encerramento

As inscrições do Dia 1 ficam abertas até o fim de 18/01/2027, no horário de America/Fortaleza (UTC-3), ou seja, fecham em 19/01/2027 às 00:00. Depois disso, POST /api/register/day1 responde 410 com uma mensagem amigável e a página mostra "Inscrições encerradas.".

Para mudar a data, defina DAY1_REGISTRATION_CLOSES_AT:
- DAY1_REGISTRATION_CLOSES_AT=2027-01-20 fecha no fim de 20/01/2027 em America/Fortaleza;
- DAY1_REGISTRATION_CLOSES_AT=2027-01-20T18:00:00-03:00 fecha nesse instante exato.

Uma configuração inválida faz a página e a API falharem, em vez de deixar as inscrições abertas por engano.

O e-mail é guardado em minúsculas e é único, então serve para cruzar com as inscrições do hackathon.

## Dados

### Ensino médio
Quando o nível de ensino é ensino médio, o campo de curso não aparece e `course` é gravado como null. A instituição se chama "Escola". `current_period` guarda o ano escolar ("1º ano", "2º ano" ou "3º ano"), e `expected_graduation` guarda a previsão de conclusão do ensino médio, no mesmo formato MM/AAAA. Os outros níveis não mudam. As mesmas colunas são reutilizadas, sem alteração na estrutura do banco.


Tabela day1_registrations, em db/day1_registrations.sql, no mesmo Neon da waitlist (DATABASE_URL). Aplique o arquivo antes de abrir as inscrições. Ele também adiciona as colunas novas com ALTER TABLE ... ADD COLUMN IF NOT EXISTS, caso uma versão anterior da tabela já exista. Nada foi aplicado ainda.

Status: pending, approved, waitlist, declined, cancelled.

## Regra de aprovação

Definida na reunião de 30/12: o dia aberto tem 250 vagas, 100 reservadas para quem for aprovado no hackathon e 150 para o público. As vagas são decididas somente depois do resultado do hackathon, por volta de 21/01.

O script scripts/approve-day1.ts:

1. aprova quem está inscrito no Dia 1 e foi aprovado no hackathon (vaga garantida, fora das 150); os dados e consentimentos que já existiam são mantidos;
2. cria uma inscrição aprovada, com source = 'hackathon', para cada aprovado no hackathon que ainda não estava no Dia 1. Essas pessoas não contam nas 150 vagas públicas;
3. das inscrições restantes, aprova as 150 primeiras por created_at;
4. coloca o resto na lista de espera (waitlist).

Inscrições canceladas ou recusadas que já existiam não mudam. Rodar de novo recalcula as vagas públicas a partir do estado atual e não duplica ninguém; as linhas criadas antes com source = 'hackathon' continuam aprovadas e fora das 150. A gravação acontece numa única transação.

~~~bash
cd frontend
# simulação (padrão): só mostra os números
npm run approve:day1 -- --hackathon-approved aprovados.csv
# grava as inscrições e os status no banco
npm run approve:day1 -- --hackathon-approved aprovados.csv --apply
~~~

### Formato da lista de aprovados no hackathon

CSV com cabeçalho, em UTF-8:

~~~csv
email,name,phone,city,state,education_level,institution,course,linkedin
ana@example.com,Ana Lima,83999990000,João Pessoa,PB,undergrad,UFPB,Computação,https://linkedin.com/in/ana
bia@example.com,Bia Souza,,,,,,,
~~~

Ou JSON, uma lista de objetos:

~~~json
[
  { "email": "ana@example.com", "name": "Ana Lima", "city": "João Pessoa" },
  { "email": "bia@example.com", "name": "Bia Souza" }
]
~~~

- Obrigatórios: email e name.
- Opcionais: phone, city, state (UF), education_level (high_school, technical, undergrad, graduate ou graduated), institution, course, linkedin, locale (pt ou en, padrão pt).
- Consentimento opcional: consent_privacy_version e consent_privacy_at (os dois juntos), consent_sponsors (true ou false) e consent_sponsors_at. Datas com fuso, por exemplo 2027-01-10T12:00:00-03:00.
- O CSV aceita vírgula, ponto e vírgula ou tabulação. Campos com separador devem estar entre aspas.
- Outras colunas, como CPF, são ignoradas e não são gravadas.
- E-mails repetidos contam uma vez; vale o primeiro registro.
- Se algum registro for inválido, o script para antes de gravar qualquer coisa.

### Consentimento nas linhas criadas pelo script

Essas pessoas não preencheram o formulário do Dia 1. Por isso, somente para source = 'hackathon', consent_privacy_version e consent_privacy_at podem ficar nulos, assim como phone, city, state e education_level. Se a lista trouxer a versão e a data do aceite do formulário do hackathon, elas são gravadas.

O compartilhamento com patrocinadores fica false, a menos que a lista traga consent_sponsors = true para aquela pessoa. Nenhum consentimento é presumido. As inscrições feitas pelo formulário do Dia 1 continuam exigindo todos os campos e o aceite.

Sem --registrations, o script lê DATABASE_URL do ambiente ou de .env.local. Com --registrations dia1.json, ele usa um export em JSON e não toca no banco.

## E-mail do resultado do hackathon

O e-mail com o resultado do hackathon deve informar aos aprovados que a vaga deles no Dia 1 está garantida e que não precisam fazer outra inscrição.

## E-mail de confirmação

O e-mail diz que a inscrição foi recebida e que isso ainda não garante a vaga: as vagas são limitadas, e a confirmação ou o aviso de lista de espera chega por e-mail depois do resultado do hackathon, por volta de 21/01. Vai com um convite .ics para 20/02/2027, das 08:00 às 19:00 (horário de Fortaleza), no Palazzo Cristal Recepções, Cabedelo/PB. Esses horários foram confirmados pela organização em 01/01/2027.

O envio fica atrás da interface EmailProvider (lib/register/day1-email.ts). Ele só envia, pelo Resend, quando RESEND_API_KEY e RESEND_FROM_EMAIL estão definidos. Sem isso, a inscrição funciona e nenhum e-mail sai. Uma falha no envio não derruba a inscrição.

## Variáveis de ambiente

| Variável | Para quê |
| --- | --- |
| DATABASE_URL | Neon, a mesma da waitlist |
| DAY1_REGISTRATION_CLOSES_AT | opcional; padrão: fim de 2027-01-18 em America/Fortaleza |
| NEXT_PUBLIC_REGISTER_MOCK=1 | em desenvolvimento, guarda as inscrições em memória, sem banco |
| RESEND_API_KEY, RESEND_FROM_EMAIL | opcionais, para enviar a confirmação |

## Reenvio do e-mail de confirmação

O link "Não recebi meu e-mail de confirmação" abre um painel na própria página do Dia 1. POST /api/register/day1/resend sempre responde com a mesma mensagem, exista ou não a inscrição. O reenvio também funciona depois do encerramento das inscrições.

Limites: 3 reenvios por e-mail a cada hora, controlados no banco por resend_count e resend_window_started_at, e 20 solicitações por IP a cada hora, em memória (melhor esforço em ambiente serverless). confirmation_sent_at guarda o último envio bem-sucedido. Aplique db/day1_registrations.sql novamente se a tabela foi criada antes desses campos.

O WhatsApp de suporte fica em day1SupportWhatsApp, em content/day1.ts.

## Testar localmente

~~~bash
cd frontend
npm install
echo "NEXT_PUBLIC_REGISTER_MOCK=1" > .env.local
npm run dev
~~~

Abra http://localhost:3000/register e escolha "Dia aberto". Envie o mesmo e-mail duas vezes para ver "Já recebemos sua inscrição.". As inscrições do modo mock ficam em memória e somem quando o servidor reinicia.

~~~bash
npm run lint
npm run typecheck
npm test
npm run build
~~~

## Observabilidade e tratamento de erros

Cada requisição de inscrição ou reenvio recebe um `requestId`, devolvido no cabeçalho `x-request-id` e no corpo da resposta. Quando algo falha, a pessoa vê "Código do erro: …" e o link do WhatsApp de suporte já leva esse código. Um `x-request-id` recebido só é reaproveitado se tiver de 8 a 64 caracteres seguros.

Os logs são uma linha JSON por evento, com `time`, `level`, `event`, `requestId`, `route`, `durationMs`, `errorClass`, `errorCode` e `message`. Eventos principais:

- `registration.attempt`, `registration.validated`, `registration.validation_failed`, `registration.invalid_json`
- `registration.db_insert_ok`, `registration.idempotent_replay`, `registration.duplicate`, `registration.db_retry`, `registration.db_error` (com a classe e o código do erro)
- `registration.email_sent`, `registration.email_failed`, `registration.email_skipped`
- `registration.fallback_saved`, `registration.fallback_failed`, `registration.fallback_response`, `registration.failed`
- `resend.rate_limited` (limite por e-mail ou por IP no reenvio)
- `registration.closed`, `registration.honeypot`
- `resend.requested`, `resend.accepted`, `resend.sent`, `resend.not_sent`, `resend.email_failed`, `resend.failed`
- `health.ok`, `health.db_unreachable`

CPF, telefone, nome e e-mail completo nunca vão para o log. O e-mail aparece mascarado (`a***@example.com`) e, se `DAY1_LOG_SALT` estiver definido, também como hash HMAC-SHA256 truncado, para achar todas as tentativas da mesma pessoa. Mensagens de erro passam por uma redação que remove e-mails, CPFs e telefones. O `requestId` não é alterado.

### Respostas da inscrição

| Situação | HTTP | O que a pessoa vê |
| --- | --- | --- |
| Inscrição gravada | 201 | "Recebemos sua inscrição!" |
| Mesmo envio repetido (retry ou duplo clique) | 201 | sucesso, sem segunda linha |
| E-mail já inscrito | 200 | "Já recebemos uma inscrição com esse e-mail…" |
| Banco indisponível, contingência guardou os dados | 202 | "Recebemos seus dados, mas houve uma instabilidade. Vamos confirmar por e-mail." |
| JSON inválido ou validação | 400 | mensagem para recarregar ou erros por campo |
| Inscrições encerradas | 410 | mensagem de encerramento |
| Nada conseguiu guardar os dados | 503 ou 500 | erro, código do erro e WhatsApp |

A falha no e-mail de confirmação nunca desfaz a inscrição: a gravação no banco é a fonte da verdade, e a pessoa pode pedir o reenvio.

O banco é tentado até 3 vezes quando o erro é transitório (conexão, timeout, falha de fetch), com espera exponencial e jitter e limite de 5 segundos por tentativa. Erros de dados, como violação de restrição, não são repetidos nem vão para a contingência.

O navegador gera um `submissionId` por formulário e o reenvia em cada tentativa. A coluna `submission_id` tem índice único, então retries e duplo clique não criam outra linha. O formulário também guarda um rascunho no `localStorage`, sem o CPF, por até 7 dias, e o apaga quando a inscrição dá certo. O botão fica desabilitado durante o envio, e sem conexão aparece um aviso.

As páginas em `/register` têm um `error.tsx`: se a página quebrar, a pessoa pode tentar de novo e vê o código do erro.

### Contingência quando o banco cai

Se o banco continuar indisponível depois das tentativas, a inscrição completa é enviada por e-mail, pelo Resend que o site já usa, para `DAY1_FALLBACK_EMAIL` (padrão `trilhaufpb@gmail.com`). O assunto é `[HTP Dia 1][contingência] <submissionId>`. Só nesse caso a pessoa vê que recebemos os dados, mas houve uma instabilidade e vamos confirmar por e-mail. Se a contingência também falhar, ela vê o erro com o código e o WhatsApp.

Por que e-mail, e não Vercel Blob ou KV: não exige serviço novo, conta nova nem plano pago, e a caixa da organização já é acompanhada. A desvantagem é que o corpo do e-mail contém dados pessoais, inclusive o CPF. Por isso o e-mail deve ficar só na caixa da organização, ser apagado depois da reimportação e não ser encaminhado. Blob ou KV guardariam os dados num armazenamento próprio, mas exigiriam configurar um store no projeto e cuidar de acesso e exclusão. Fica como alternativa se a organização preferir não ter CPF em e-mail.

Para reimportar:

~~~bash
cd frontend
# simulação: lista os registros, com e-mail mascarado
npm run reimport:day1 -- --file contingencia.eml
# grava no banco, com imported_from_fallback = true
npm run reimport:day1 -- --file contingencia.eml --apply
# arquivos do modo mock
npm run reimport:day1 -- --dir .day1-fallback-mock --apply
~~~

O script aceita o e-mail salvo (`.eml` ou o texto copiado) ou um JSON. Rodar de novo não duplica, porque usa o mesmo `submission_id`. Ele não reenvia a confirmação; use o reenvio se a pessoa não recebeu.

No modo mock, `DAY1_MOCK_DB_DOWN=1` simula o banco fora do ar e grava a contingência em memória e em `.day1-fallback-mock/` (ignorado pelo git). `DAY1_FALLBACK_MOCK=fail` simula a contingência falhando também.

### Analytics

Eventos do PostHog, sem dados pessoais: `day1_form_viewed`, `day1_form_started` (primeira interação com um campo), `day1_submit_attempt`, `day1_submit_success`, `day1_submit_duplicate`, `day1_submit_fallback`, `day1_submit_error` (com um código fixo, como `network`, `offline`, `validation` ou `http_503`) e `day1_resend_requested`. O funil `day1_form_viewed` → `day1_form_started` → `day1_submit_attempt` → `day1_submit_success` mostra quem abandonou antes de começar, quem começou e não enviou, e quem tentou e falhou. O PostHog continua no modo sem cookies já configurado; não há banner de consentimento para respeitar além disso.

### Monitoramento

`GET /api/health` responde `200 {"ok":true}` quando o banco responde e `503 {"ok":false}` quando não, sem detalhes.

Para ver os logs: no painel da Vercel, abra o projeto, vá em **Logs** (ou **Observability**) e filtre pela rota `/api/register/day1` ou pelo texto do `requestId`. Como cada linha é JSON, dá para filtrar por `event`, por exemplo `registration.db_error`.

Alerta simples e gratuito, sem configurar nada neste PR: um monitor externo gratuito, como UptimeRobot ou Better Stack no plano gratuito, pode chamar `https://www.hackthepath.com.br/api/health` a cada poucos minutos e avisar por e-mail quando a resposta não for 200. Na Vercel, os alertas de erro dependem do plano; confira o que o plano atual oferece antes de contar com eles. Sentry não foi ligado: exigiria uma conta nova, e os logs da Vercel mais o monitor de saúde cobrem o necessário por enquanto.

### Roteiro: alguém diz que se inscreveu e não recebeu

1. Peça o código do erro, se a pessoa viu um, e o e-mail usado.
2. Procure o e-mail no banco: `select id, status, created_at, confirmation_sent_at, imported_from_fallback from day1_registrations where email = lower(trim('<e-mail>'));`
3. Se a linha existe e `confirmation_sent_at` está vazio, o e-mail de confirmação falhou. Peça para a pessoa usar "Não recebi meu e-mail de confirmação" ou reenvie, e procure `registration.email_failed` nos logs.
4. Se a linha existe e a confirmação foi enviada, oriente a conferir spam e promoções.
5. Se a linha não existe, procure na caixa `trilhaufpb@gmail.com` por `[HTP Dia 1][contingência]` com o e-mail da pessoa. Se houver, reimporte com `npm run reimport:day1`.
6. Se não há linha nem contingência, procure nos logs da Vercel o `requestId` informado, ou o e-mail mascarado e o hash. `registration.attempt` sem `registration.db_insert_ok` indica falha ou abandono no envio. `registration.validation_failed` mostra quais campos foram recusados.
7. No PostHog, compare `day1_submit_attempt` com `day1_submit_success`, `day1_submit_fallback` e `day1_submit_error` no mesmo período para ver se houve falhas em série.
8. Se nada aparecer, a inscrição provavelmente não foi enviada. Peça para a pessoa tentar de novo, se as inscrições ainda estiverem abertas, ou registre o contato pelo WhatsApp.
