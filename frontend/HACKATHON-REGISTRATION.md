# Inscrição do Hackathon (Dia 2) no site

Inscrição individual por código de equipe em `/register/team`, sem links de convite e sem login.

## Fluxo

Na entrada de `/register/team`, a pessoa escolhe uma das três opções:

1. **Criar equipe (líder):** informa o nome da equipe e o link do vídeo (até 2 minutos, YouTube, Google Drive ou Loom; pode ser não listado ou gravação de tela), preenche seus dados individuais, perguntas e consentimentos. Ao salvar, o servidor cria a equipe e a inscrição na mesma transação e devolve um código único no formato `HTP-XXXX` (sem `0/O/1/I`), com botão de copiar e link de compartilhamento no WhatsApp.
2. **Entrar numa equipe (integrante):** digita o código `HTP-XXXX`. O servidor valida (`GET /api/register/hackathon/team?code=...`) e mostra o nome da equipe e os primeiros nomes de quem já entrou antes de abrir o formulário. Recusa se a equipe já tiver 4 pessoas ou se as inscrições estiverem encerradas.
3. **Me inscrever sem equipe (solo):** preenche o mesmo formulário individual, sem vídeo. Fica marcada como `role = 'solo'` para a organização montar os times depois.

Cada pessoa envia e salva sua inscrição de forma independente e imediata. Um e-mail só pode aparecer uma vez em `hackathon_registrations` (cada pessoa participa de no máximo uma equipe).

## Regras

- Equipes de **3 a 4 pessoas**.
- No encerramento (padrão: fim de `18/01/2027` em `America/Fortaleza`, configurável por `HACKATHON_REGISTRATION_CLOSES_AT` ou `DAY1_REGISTRATION_CLOSES_AT`), equipes com **3 ou 4 integrantes completos** vão para avaliação; equipes com menos de 3 são sinalizadas na exportação para a organização reagrupar com quem se inscreveu sem equipe.
- Quem se inscreve sem equipe não envia vídeo.
- Enviar a inscrição não confirma a seleção; o resultado chega por e-mail.

## Campos e consentimentos

- Dados individuais: nome completo, data de nascimento, e-mail, telefone, cidade, estado (UF), CPF (validado, nunca logado), estado de nascimento (UF), nível de ensino, instituição, curso, período atual, previsão de conclusão (MM/AAAA), tamanho de camisa, GitHub, LinkedIn e site/portfólio (os 3 links opcionais).
- Ensino médio: como no Dia 1, a instituição se chama "Escola", o curso não aparece e é gravado como null, e o período vira "Ano escolar" (1º ano, 2º ano ou 3º ano), na mesma coluna `current_period`. A previsão de conclusão do ensino médio usa MM/AAAA. A exportação mantém esses valores legíveis e deixa o curso vazio para o ensino médio.
- Perguntas: pitch pessoal (meta de 250–300 palavras com contador ao vivo; validação no servidor com tolerância de 200 a 350 palavras), 2 maiores conquistas, projeto mais relevante (descrição, papel e link opcional).
- Hook opcional para 1 pergunta extra: `hackathonExtraQuestion` em `content/hackathon.ts`, desativado por padrão (`enabled: false`).
- Consentimentos: política de privacidade (obrigatório), compartilhamento com patrocinadores (`CloudWalk, Tako e Valor Capital`, opcional, desmarcado) e consentimento separado da Fundação Estudar com o mesmo texto do Dia 1 (opcional, desmarcado). Envie à Fundação Estudar somente os dados de participantes aprovados com `consent_estudar = true`.

## Banco de dados

Schema em `db/hackathon_registrations.sql` (tabelas `hackathon_teams` e `hackathon_registrations`). Não rode em produção sem revisar com a equipe.

## Exportação para a organização (Google Sheets)

Sem página de admin pública. Rode localmente a partir de `frontend/`:

~~~bash
# Gera teams.csv, solos.csv e registrations.csv em ./exports/hackathon (sem CPF)
npm run export:hackathon

# Inclui a coluna CPF (só quando necessário)
npm run export:hackathon -- --with-cpf

# Pasta de saída personalizada
npm run export:hackathon -- --out ./minha-pasta
~~~

Os arquivos têm BOM UTF-8 para abrir com acentos no Google Sheets. `teams.csv` inclui `capacity` (`"3 de 4"`) e `needs_merge` (`"sim"` para equipes com menos de 3 pessoas).

## E-mail de confirmação e reenvio

O e-mail de confirmação usa o Resend já configurado (`RESEND_API_KEY` e `RESEND_FROM_EMAIL`), como bônus — o fluxo nunca falha se o e-mail falhar.
- Líder: inclui o código `HTP-XXXX` e instruções de compartilhamento.
- Integrante: informa o nome da equipe.
- Solo: explica que a organização montará os times.

O link "Não recebi meu e-mail de confirmação" chama `POST /api/register/hackathon/resend`, sempre com resposta genérica, limite de 3 reenvios por e-mail/hora (no banco) e 20 por IP/hora (em memória), além do link de WhatsApp de suporte.

## Observabilidade, contingência e roteiro

Reaproveita o logger JSON, a redação de dados pessoais (sem CPF, telefone ou e-mail completo), o `requestId` exibido na tela de erro, as tentativas automáticas em erro transitório do Neon, a idempotência por `submission_id` e o rascunho no `localStorage` (sem CPF).

- **Contingência:** se o banco continuar indisponível no envio, a inscrição completa (incluindo `role`, `teamCode` ou `teamName`/`videoUrl`) vai por e-mail para `HACKATHON_FALLBACK_EMAIL` (padrão `DAY1_FALLBACK_EMAIL` ou `trilhaufpb@gmail.com`) com assunto `[HTP Hackathon][contingência] <submissionId>`. Se a consulta de código de equipe falhar por queda do banco, a pessoa vê o erro com `requestId` e o link do WhatsApp.
- **Roteiro ("alguém diz que se inscreveu e não recebeu"):**
  1. Peça o e-mail e, se houver, o código do erro (`requestId`).
  2. Consulte `select r.id, r.role, t.code, t.name, r.status, r.confirmation_sent_at from hackathon_registrations r left join hackathon_teams t on t.id = r.team_id where r.email = lower(trim('<e-mail>'));`.
  3. Se existir sem `confirmation_sent_at`, oriente usar "Não recebi meu e-mail de confirmação" e cheque `hackathon.email_failed` nos logs da Vercel.
  4. Se não existir no banco, procure `[HTP Hackathon][contingência]` na caixa da organização e busque o `requestId` nos logs da Vercel.

## Variáveis de ambiente

| Variável | Para quê |
| --- | --- |
| `DATABASE_URL` | Neon Postgres |
| `HACKATHON_REGISTRATION_CLOSES_AT` | opcional; padrão: `DAY1_REGISTRATION_CLOSES_AT` (fim de 2027-01-18 UTC-3) |
| `HACKATHON_FALLBACK_EMAIL` | opcional; padrão: `DAY1_FALLBACK_EMAIL` ou `trilhaufpb@gmail.com` |
| `DAY1_LOG_SALT` | opcional; hash de e-mail nos logs |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | opcionais; envio de confirmação e contingência |
| `NEXT_PUBLIC_REGISTER_MOCK=1` | apenas desenvolvimento; banco em memória |
| `HACKATHON_MOCK_DB_DOWN=1` | apenas desenvolvimento; simula queda do banco |
