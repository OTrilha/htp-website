import type { Locale } from "@/lib/i18n/config";

/**
 * Every visible string on the live site, per language. Plain data only: the
 * whole object for the active language is handed to client components, so no
 * functions here. Values that need filling in use `{name}` placeholders.
 */

const pt = {
  htmlLang: "pt-BR",
  ogLocale: "pt_BR",
  meta: {
    title: "Hack The Path — O maior hackathon do Nordeste",
    description:
      "Hackathon gratuito para estudantes, 20 e 21 de fevereiro de 2027, na Grande João Pessoa. Um dia de palestras e empresas, um dia de código. Inscreva-se.",
    ogAlt: "Hack The Path — O maior hackathon da história do Nordeste",
    eventDescription:
      "Dois dias de evento presencial e gratuito para estudantes. No dia 20, palestras, talks e stands de empresas, com vagas limitadas. No dia 21, o hackathon, com participantes selecionados, mentoria, pitches e premiação.",
    locationName: "Grande João Pessoa",
    privacyTitle: "Política de privacidade",
    privacyDescription: "Como o {name} trata dados pessoais da waitlist e inscrições.",
    notFoundTitle: "Página não encontrada",
  },
  common: {
    skipToContent: "Pular para o conteúdo",
    homeAria: "Hack The Path — início",
    navAria: "Navegação principal",
    switchLanguageAria: "Mudar idioma para English",
  },
  nav: {
    sponsors: "Patrocinadores",
    about: "Sobre",
    schedule: "Programação",
    when: "Quando e onde",
    faq: "Dúvidas",
  },
  hero: {
    lead: "O maior hackathon",
    strong: "da história",
    strongBreak: "do Nordeste",
  },
  sponsors: {
    sponsorsLabel: "Patrocínio",
    supportersLabel: "Apoio",
    cta: "Leve sua marca →",
    opensInNewTab: "abre em nova aba",
  },
  about: {
    paragraph:
      "Dois dias de evento presencial. Hackathon, palestras, talks e conversas com empresas, o ambiente ideal para hackear sua própria trajetória até lugares que antes pareciam impossíveis.",
    features: [
      {
        title: "Competição",
        description: "Projeto real, do zero ao pitch final, exposto a mais de 150 países.",
      },
      {
        title: "Conexão",
        description: "Mentores, jurados e empresas presentes durante todo o evento.",
      },
      {
        title: "Experiência",
        description: "Um evento pensado para mudar a forma como você pensa.",
      },
    ],
  },
  schedule: {
    eyebrow: "Programação",
    headingLine1: "Dois dias.",
    headingLine2: "Duas portas.",
    days: [
      {
        number: "01",
        date: "20 fev",
        access: "Vagas limitadas",
        title: "Painéis, talks e stands de empresas.",
        description:
          "Qualquer estudante, de qualquer curso ou cidade. Você ouve, conversa e encontra quem já está onde você quer chegar.",
        participants: "+200 participantes",
        count: 0,
        moments: [
          { time: "Manhã", text: "Abertura e palestras" },
          { time: "Tarde", text: "Talks, painéis e stands das empresas" },
          { time: "Noite", text: "Início do hackathon, só para os selecionados" },
        ],
      },
      {
        number: "02",
        date: "21 fev",
        access: "Só selecionados",
        title: "Hackathon, pitches, judges e premiação.",
        description:
          "Do zero ao pitch final. Staff, mentores e judges ficam com você do começo ao fim.",
        participants: "participantes",
        count: 100,
        moments: [
          { time: "Manhã", text: "Coffee break e mentorias" },
          { time: "Tarde", text: "Mentorias e entrega do projeto" },
          { time: "Noite", text: "Pitches e premiação" },
        ],
      },
    ],
  },
  stats: [
    { count: 2, label: "dias de evento" },
    { count: 200, prefix: "+", label: "participantes no dia aberto" },
    { count: 100, label: "participantes no hackathon" },
    { count: 100, suffix: "%", label: "Gratuito", accent: true },
  ],
  when: {
    eyebrow: "Quando",
    dateLine1: "20–21",
    dateLine2: "fev",
    dateYear: "27",
    where: "Onde",
    venuePending: "O local exato será anunciado em breve.",
  },
  organizer: {
    label: "Organização",
    signature: "Um projeto {name}",
    link: "Conheça o Trilha",
  },
  faq: {
    eyebrow: "Dúvidas",
    headingLine1: "Perguntas",
    headingLine2: "frequentes.",
    items: [
      {
        question: "Preciso saber programar?",
        answer:
          "Sim. Mas não precisa ser o melhor da turma, nem ser de computação. Só precisa construir.",
      },
      {
        question: "Quem pode participar?",
        answer:
          "Qualquer estudante, de qualquer curso ou cidade. O segundo dia é só para quem foi selecionado para o hackathon.",
      },
      {
        question: "Tem idade mínima?",
        answer: "Sim. Para participar, você precisa ter 18 anos ou mais.",
      },
      {
        question: "Como me inscrevo?",
        answer:
          "Pela página de inscrição. O Dia 1 tem vagas limitadas, e enviar a inscrição ainda não garante uma vaga: você recebe a confirmação ou o aviso de lista de espera por e-mail depois do resultado do hackathon (por volta de 21/01). Quem for aprovado no hackathon tem vaga garantida nos dois dias.",
      },
      {
        question: "Quanto custa?",
        answer: "Nada. O evento é 100% gratuito.",
      },
      {
        question: "Como funcionam os dois dias?",
        answer:
          "O primeiro dia tem palestras, talks e stands de empresas. Qualquer pessoa pode enviar uma inscrição, mas as vagas são limitadas e só são confirmadas por e-mail depois do resultado do hackathon. O segundo é o hackathon, com pitches, judges e premiação.",
      },
      {
        question: "Vou ter apoio durante a competição?",
        answer: "Sim. Nossa staff, os mentores e os judges ficam com você do começo ao fim.",
      },
    ],
  },
  cta: {
    eyebrow: "Inscrições abertas",
    heading: "Aceite o desafio.",
    body: "Todos podem enviar uma inscrição para o dia 1, que tem vagas limitadas. O hackathon tem 100 vagas e processo seletivo.",
    button: "Inscreva-se",
  },
  apply: {
    metaTitle: "Inscrição",
    metaDescription:
      "Envie sua inscrição para o Hack The Path: dia 1 com vagas limitadas, ou dia 1 & hackathon, com processo seletivo.",
    back: "← Voltar",
    eyebrow: "Inscrições abertas",
    headingLine1: "Escolha",
    headingLine2: "sua porta.",
    trackLegend: "Como você quer participar?",
    tracks: {
      open: {
        label: "Dia 1",
        date: "20 fev",
        title: "Dia aberto",
        body: "Painéis, talks e stands de empresas. Vagas limitadas: enviar a inscrição ainda não garante sua vaga.",
        tag: "Solicitar vaga no Dia 1",
      },
      hackathon: {
        label: "Dia 1 & Dia 2",
        date: "20 e 21 fev",
        title: "Hackathon",
        body: "Tudo do dia aberto, mais o hackathon. Vagas selecionadas.",
        tag: "Inscrever equipe",
      },
    },
      day1: {
        metaTitle: "Inscrição no Dia 1",
        metaDescription:
          "Envie sua inscrição para o dia aberto do Hack The Path, 20 de fevereiro de 2027. As vagas são limitadas e a confirmação é enviada por e-mail depois do resultado do hackathon.",
        eyebrow: "Dia 1 · 20 fev",
        headingLine1: "Dia",
        headingLine2: "aberto.",
        warning:
          "Esta inscrição é só para o Dia 1 do evento. Ela não inscreve você no hackathon (Dia 2), que tem inscrição própria e processo seletivo.",
        intro:
          "Qualquer pessoa pode enviar uma inscrição para o Dia 1, mas isso ainda não garante sua vaga. O Dia 1 tem vagas limitadas. Quem for aprovado no hackathon tem vaga garantida. As demais vagas são confirmadas por ordem de inscrição, depois do resultado do hackathon (por volta de 21/01). Você vai receber um e-mail dizendo se sua vaga está confirmada ou se ficou na lista de espera.",
        optional: "(opcional)",
        fields: {
          name: "Nome completo",
          email: "E-mail",
          phone: "Telefone",
          city: "Cidade",
          state: "Estado",
          statePlaceholder: "Selecione",
          level: "Nível de ensino",
          institution: "Instituição de ensino",
          course: "Curso",
          courseOptional: "Curso (opcional)",
          linkedin: "LinkedIn (opcional)",
          linkedinPlaceholder: "linkedin.com/in/seu-perfil",
          cpf: "CPF",
          birthState: "Estado de nascimento",
          currentPeriod: "Período atual",
          currentPeriodPlaceholder: "Ex.: 5º período",
          expectedGraduation: "Previsão de conclusão",
          expectedGraduationPlaceholder: "MM/AAAA",
          github: "GitHub (opcional)",
          githubPlaceholder: "usuário ou github.com/usuario",
          website: "Site ou portfólio (opcional)",
          websitePlaceholder: "seusite.com.br",
        },
        sponsorsConsent:
          "Aceito que meus dados sejam compartilhados com {sponsors} para recrutamento e contato sobre oportunidades. É opcional e não afeta minha inscrição.",
        estudarConsent: "Aceito compartilhar meu nome, e-mail, CPF, estado de nascimento, curso, faculdade, período e previsão de conclusão com a Fundação Estudar, para que ela me conheça e me cadastre no processo seletivo do programa Líderes Estudar e envie comunicações relativas a esse processo seletivo. A Fundação Estudar manterá esses dados somente pelo tempo necessário a essa finalidade, até o encerramento do ciclo seletivo do Líderes Estudar relacionado ao fast track do evento ou por 24 meses, o que ocorrer primeiro, salvo se eu estabelecer uma relação própria com a Fundação Estudar. É opcional e não afeta minha inscrição.",
        submit: "Enviar inscrição",
        submitting: "Enviando...",
        success: {
          title: "Recebemos sua inscrição!",
          body: "Isso ainda não garante sua vaga no Dia 1. O Dia 1 tem vagas limitadas. Quem for aprovado no hackathon tem vaga garantida. As demais vagas são confirmadas por ordem de inscrição, depois do resultado do hackathon (por volta de 21/01). Você vai receber um e-mail dizendo se sua vaga está confirmada ou se ficou na lista de espera.",
          back: "Voltar ao início",
        },
        duplicate: {
          title: "Já recebemos sua inscrição.",
          body: "Já recebemos uma inscrição com esse e-mail, então não precisa enviar outra. Sua vaga ainda não está confirmada. O Dia 1 tem vagas limitadas. Quem for aprovado no hackathon tem vaga garantida. As demais vagas são confirmadas por ordem de inscrição, depois do resultado do hackathon (por volta de 21/01). Você vai receber um e-mail dizendo se sua vaga está confirmada ou se ficou na lista de espera.",
          back: "Voltar ao início",
        },
        closed: {
          title: "Inscrições encerradas.",
          body: "As inscrições para o Dia 1 estão encerradas. Quem enviou uma inscrição vai receber um e-mail depois do resultado do hackathon (por volta de 21/01), dizendo se a vaga está confirmada ou se ficou na lista de espera.",
          back: "Voltar ao início",
        },
        hackathonLink: "Quer participar do hackathon? Faça a inscrição da sua equipe.",
      },
    team: {
      metaTitle: "Inscrever equipe",
      eyebrow: "Hackathon",
      headingLine1: "Monte",
      headingLine2: "sua equipe.",
      intro: "A inscrição no hackathon é por equipe, de {min} a {max} pessoas. Funciona assim:",
      steps: [
        {
          title: "Criação da equipe",
          body: "O líder cria a equipe e recebe um link exclusivo para convidar os integrantes.",
        },
        {
          title: "Inscrição individual",
          body: "Cada integrante, incluindo o líder, acessa o link e preenche o próprio formulário.",
        },
        {
          title: "Vídeo e envio",
          body: "Com {min} ou {max} inscritos, o líder envia a equipe junto com um vídeo de até 2 minutos.",
        },
        {
          title: "Seleção",
          body: "Avaliamos cada participante individualmente e a equipe como um todo.",
        },
      ],
      note: "São 100 vagas no hackathon, então nem toda equipe entra. A inscrição no hackathon não envia automaticamente uma inscrição para o Dia 1. Quem for aprovado no hackathon tem vaga garantida no Dia 1. Para concorrer a uma das demais vagas do Dia 1, envie também a inscrição do Dia 1.",
      formTitle: "Você é o líder?",
      formBody: "Comece por aqui. Você cria a equipe e cada integrante se inscreve pelo link que você vai receber.",
      leaderNameLabel: "Seu nome",
      leaderEmailLabel: "Seu e-mail",
      leaderEmailHint: "Mandamos para ele o link do seu painel de líder.",
      submit: "Criar equipe",
      submitting: "Criando...",
    },
    panel: {
      metaTitle: "Painel da equipe",
      eyebrow: "Equipe de {leader}",
      headingLine1: "Painel",
      headingLine2: "do líder.",
      loading: "Carregando equipe...",
      notFoundTitle: "Link inválido.",
      notFoundBody: "Este link de painel não existe. Confira o link que enviamos para o seu e-mail.",
      saveTitle: "Guarde este link.",
      saveBody: "É só por ele que você acompanha a equipe e a envia para a seleção. Também mandamos para o seu e-mail.",
      panelLinkLabel: "Link do seu painel",
      inviteTitle: "Convide a equipe",
      inviteBody: "Envie este link para os integrantes. Cada um, incluindo você, faz a própria inscrição por ele.",
      inviteLinkLabel: "Link de convite",
      copy: "Copiar link",
      copied: "Link copiado",
      applyMyself: "Fazer minha inscrição",
      membersTitle: "Inscritos ({n} de {max})",
      membersEmpty: "Ninguém se inscreveu ainda. Comece pela sua inscrição.",
      refresh: "Atualizar",
      needMore: "Faltam {n} para poder enviar. A equipe precisa de {min} a {max} pessoas.",
      full: "Equipe completa. O link de convite não aceita mais inscrições.",
      ready: "Já dá para enviar. Se quiser, espere mais uma pessoa: o limite é {max}.",
      videoTitle: "O vídeo da equipe",
      videoBody:
        "Até 2 minutos, com cada integrante se apresentando e contando por que a equipe merece estar no HTP. Pode ser editado: não é preciso gravar todos juntos.",
      videoLabel: "Link do vídeo no YouTube",
      videoHint: "Pode ser não listado. Confira se ele abre para quem tiver o link.",
      submit: "Enviar equipe para a seleção",
      submitting: "Enviando...",
      submitNote: "Depois de enviada, a equipe não aceita novos integrantes.",
      submittedTitle: "Equipe enviada.",
      submittedBody: "O resultado da seleção chega no e-mail de cada integrante.",
    },
    application: {
      metaTitle: "Inscrição no hackathon",
      loading: "Carregando equipe...",
      notFoundTitle: "Link inválido.",
      notFoundBody: "Este link de convite não existe ou expirou. Peça ao líder da equipe para conferir.",
      closedTitle: "Inscrições encerradas.",
      closedBody: "Esta equipe já está completa ou já foi enviada para a seleção. Fale com o líder, {leader}.",
      eyebrow: "Equipe de {leader}",
      headingLine1: "Sua",
      headingLine2: "inscrição.",
      teamLine: "Líder: {leader}. Já inscritos: {members}.",
      teamLineEmpty: "Líder: {leader}. Você é o primeiro a se inscrever.",
      stepOf: "Etapa {n} de {total}",
      steps: {
        personal: "Pessoais",
        selection: "Seletivas",
      },
      fields: {
        name: "Nome completo",
        birthDate: "Data de nascimento",
        email: "E-mail",
        phone: "Telefone",
        institution: "Instituição de ensino",
        course: "Curso",
        level: "Nível de ensino",
        role: "Cargo atual e empresa (opcional)",
        rolePlaceholder: "Ex.: estagiária de dados na Empresa X",
        links: "Links (opcional)",
        github: "GitHub",
        linkedin: "LinkedIn",
        site: "Site ou portfólio",
        shirt: "Tamanho da camisa",
        about: "Quem é você e o que faz?",
        fiveYears: "Como você se imagina daqui a 5 anos?",
        proudest: "Conte o que você mais se orgulha de ter feito, e por quê.",
        whyHtp: "Por que você deveria estar no HTP?",
        area: "Com qual área você mais se identifica?",
        areaOther: "Qual?",
        building: "Você está empreendendo ou construindo algo seu com AI hoje?",
        product: "Conte mais: descreva o produto e o segmento.",
        funding: "Em que fase de funding está agora? Já recebeu investimento? Pretende levantar capital em breve?",
      },
      levels: {
        high_school: "Ensino médio",
        technical: "Ensino técnico",
        undergrad: "Graduação",
        graduate: "Pós-graduação",
        graduated: "Formado",
      },
      shirts: { pp: "PP", p: "P", m: "M", g: "G", gg: "GG", xgg: "XGG" },
      areas: {
        engineering: "Engenharia",
        product: "Produto",
        research: "Pesquisa",
        other: "Outro",
      },
      yes: "Sim",
      no: "Não",
      next: "Continuar",
      prev: "Voltar",
      submit: "Enviar inscrição",
      submitting: "Enviando...",
      success: {
        title: "Inscrição enviada.",
        body: "Agora é com o líder: quando a equipe tiver {min} ou {max} inscritos, ele envia tudo com o vídeo. O resultado da seleção chega no seu e-mail.",
        back: "Voltar ao início",
      },
    },
    consentLabel: "Concordo com o tratamento dos meus dados conforme a",
    consentLink: "política de privacidade",
    errors: {
      required: "Campo obrigatório.",
      too_long: "Texto longo demais.",
      invalid_email: "Informe um e-mail válido.",
      invalid_url: "Informe um link começando com https://.",
      invalid_youtube: "Use um link do YouTube.",
      invalid_phone: "Informe um telefone com DDD.",
      under_age: "É preciso ter 18 anos ou mais no dia do evento.",
      must_accept: "É necessário marcar esta opção.",
      invalid: "Valor inválido.",
      generic: "Não foi possível enviar. Tente de novo.",
      taken: "Este e-mail já está inscrito.",
      full: "A equipe ficou completa ou foi enviada enquanto você preenchia. Fale com o líder.",
      forbidden: "Este link de painel não é válido.",
      full_name: "Informe nome e sobrenome.",
      invalid_linkedin: "Use um link do LinkedIn.",
      invalid_cpf: "Informe um CPF válido.",
      invalid_month: "Informe um mês e ano válidos (MM/AAAA).",
      invalid_github: "Informe seu usuário ou um link do GitHub.",
    },
  },
  footer: {
    instagram: "@hackthepath",
  },
  notFound: {
    code: "Erro 404",
    heading: "Caminho não encontrado.",
    body: "Essa rota não existe ou ainda não foi hackeada. Volte para a página inicial e continue no path.",
    back: "Voltar ao início",
  },
  privacy: {
    back: "← Voltar",
    title: "Política de privacidade",
    intro: "Esta política descreve como tratamos dados pessoais no site do {name}.",
    sections: {
      controller: {
        title: "Controlador dos dados",
        body: "Projeto de extensão Trilha da Universidade Federal da Paraíba (UFPB), responsável pela organização e pelo site do {name}. Para questões relacionadas à privacidade e proteção de dados, entre em contato pelo e-mail",
      },
      purpose: {
        title: "Finalidade do tratamento",
        body: "Utilizamos o endereço de e-mail para enviar avisos sobre a abertura das inscrições do hackathon e, futuramente, para processar inscrições de equipes participantes. No Dia 1, usamos os dados da inscrição, que é um pedido de vaga, para organizar a ordem das inscrições e informar por e-mail se a vaga foi confirmada ou se a pessoa ficou na lista de espera. Somente se você marcar a opção separada e opcional da Fundação Estudar, compartilharemos com ela exclusivamente seu nome, e-mail, CPF, estado de nascimento, curso, faculdade, período e previsão de conclusão, para conhecer participantes, cadastrá-los no processo seletivo do programa Líderes Estudar e enviar comunicações relativas a esse processo seletivo. Recusar não afeta a inscrição.",
      },
      legalBasis: {
        title: "Base legal",
        body: "O tratamento é realizado com base no consentimento do titular (LGPD, art. 7º, inciso I). Registramos a data e a versão do texto aceito no momento da inscrição, bem como a data de cada consentimento opcional.",
      },
      data: {
        title: "Dados coletados",
        body: "Na waitlist, coletamos: endereço de e-mail, origem do formulário (seção principal ou chamada final da página), data do consentimento, versão do texto aceito e informações técnicas do navegador (user-agent). Na inscrição do hackathon, coletamos: nome, data de nascimento, e-mail, telefone, instituição, curso, nível de ensino, cargo e empresa (opcional), links (opcionais), tamanho da camisa, as respostas às perguntas de seleção e, do líder, o link do vídeo da equipe. Usamos esses dados para a seleção e a organização do evento. Na inscrição do dia aberto (Dia 1), coletamos: nome completo, e-mail, CPF, estado de nascimento, telefone, cidade, estado, nível de ensino, instituição, curso, período atual, previsão de conclusão, LinkedIn (opcional), GitHub (opcional), site ou portfólio (opcional), a data e a versão do aceite da política de privacidade, se você aceitou o compartilhamento com os patrocinadores e com a Fundação Estudar, com a data de cada aceite, e informações técnicas do navegador (user-agent). Os dados compartilhados com {sponsors}, só de quem aceitou, são usados para recrutamento. Não armazenamos endereço IP.",
      },
      metrics: {
        title: "Métricas de uso",
        body: "Medimos visitas e cliques de forma agregada com o PostHog, para saber de onde vêm os visitantes e quantos entram na lista. A medição não usa cookies nem armazenamento no navegador, não registra seu e-mail e não grava a sua sessão. O endereço IP não é guardado junto aos eventos.",
      },
      retention: {
        title: "Prazo de retenção",
        body: "Os dados serão mantidos por até {months} meses após a realização do evento e, em seguida, excluídos, salvo obrigação legal em contrário. A Fundação Estudar manterá os dados compartilhados com ela somente pelo tempo necessário à finalidade informada, até o encerramento do ciclo seletivo do Líderes Estudar relacionado ao fast track do evento ou por 24 meses, o que ocorrer primeiro, salvo se o titular estabelecer uma relação própria com a Fundação Estudar, quando valerá a política de privacidade dela. Você pode revogar esse consentimento a qualquer momento pelo e-mail hackthepath@otrilha.com; repassaremos o pedido em até 5 dias, e a Fundação Estudar eliminará os dados em até 10 dias do recebimento.",
      },
      rights: {
        title: "Direitos do titular",
        body: "Você pode solicitar acesso, correção ou exclusão dos seus dados pelo e-mail indicado acima. Comunicações enviadas pela lista incluirão opção de descadastro.",
      },
      language: {
        title: "Idioma",
        body: "Guardamos a sua escolha de idioma (português ou inglês) em um cookie funcional chamado htp-lang, por até um ano. Ele não identifica você nem é usado para medição.",
      },
    },
  },
};

type Widen<T> = T extends string
  ? string
  : T extends number
    ? number
    : T extends boolean
      ? boolean
      : T extends readonly (infer U)[]
        ? Widen<U>[]
        : { [K in keyof T]: Widen<T[K]> };

export type Copy = Widen<typeof pt>;

const en: Copy = {
  htmlLang: "en",
  ogLocale: "en_US",
  meta: {
    title: "Hack The Path — The biggest hackathon in Northeast Brazil",
    description:
      "A free hackathon for students, February 20–21, 2027, in Greater João Pessoa, Brazil. One day of talks and companies, one day of code. Register now.",
    ogAlt: "Hack The Path — The biggest hackathon in the history of Northeast Brazil",
    eventDescription:
      "Two days of free, in-person events for students. On the 20th, talks and company booths, with limited spots. On the 21st, the hackathon, with selected participants, mentoring, pitches and prizes.",
    locationName: "Greater João Pessoa",
    privacyTitle: "Privacy policy",
    privacyDescription: "How {name} handles personal data from the waitlist and registrations.",
    notFoundTitle: "Page not found",
  },
  common: {
    skipToContent: "Skip to content",
    homeAria: "Hack The Path — home",
    navAria: "Main navigation",
    switchLanguageAria: "Switch language to Português",
  },
  nav: {
    sponsors: "Sponsors",
    about: "About",
    schedule: "Schedule",
    when: "When & where",
    faq: "FAQ",
  },
  hero: {
    lead: "The biggest hackathon",
    strong: "in the history of",
    strongBreak: "Northeast Brazil",
  },
  sponsors: {
    sponsorsLabel: "Sponsored by",
    supportersLabel: "Supported by",
    cta: "Put your brand here →",
    opensInNewTab: "opens in a new tab",
  },
  about: {
    paragraph:
      "Two days of in-person events. A hackathon, talks and conversations with companies: the ideal place to hack your own path to places that once seemed impossible.",
    features: [
      {
        title: "Competition",
        description: "A real project, from zero to the final pitch, exposed to more than 150 countries.",
      },
      {
        title: "Connection",
        description: "Mentors, judges and companies on site throughout the event.",
      },
      {
        title: "Experience",
        description: "An event designed to change the way you think.",
      },
    ],
  },
  schedule: {
    eyebrow: "Schedule",
    headingLine1: "Two days.",
    headingLine2: "Two doors.",
    days: [
      {
        number: "01",
        date: "Feb 20",
        access: "Limited spots",
        title: "Panels, talks and company booths.",
        description:
          "Any student, from any major or city. You listen, talk, and meet people who are already where you want to get.",
        participants: "+200 participants",
        count: 0,
        moments: [
          { time: "Morning", text: "Opening and keynotes" },
          { time: "Afternoon", text: "Talks, panels and company booths" },
          { time: "Evening", text: "Hackathon kickoff, for the selected only" },
        ],
      },
      {
        number: "02",
        date: "Feb 21",
        access: "Selected only",
        title: "Hackathon, pitches, judges and prizes.",
        description:
          "From zero to the final pitch. Staff, mentors and judges stay with you from start to finish.",
        participants: "participants",
        count: 100,
        moments: [
          { time: "Morning", text: "Coffee break and mentoring" },
          { time: "Afternoon", text: "Mentoring and project hand-in" },
          { time: "Evening", text: "Pitches and awards" },
        ],
      },
    ],
  },
  stats: [
    { count: 2, label: "days of event" },
    { count: 200, prefix: "+", label: "participants on the open day" },
    { count: 100, label: "participants in the hackathon" },
    { count: 100, suffix: "%", label: "Free", accent: true },
  ],
  when: {
    eyebrow: "When",
    dateLine1: "20–21",
    dateLine2: "Feb",
    dateYear: "27",
    where: "Where",
    venuePending: "The exact venue will be announced soon.",
  },
  organizer: {
    label: "Organization",
    signature: "A {name} project",
    link: "Meet Trilha",
  },
  faq: {
    eyebrow: "FAQ",
    headingLine1: "Frequently",
    headingLine2: "asked questions.",
    items: [
      {
        question: "Do I need to know how to code?",
        answer:
          "Yes. But you don't have to be the best in your class, or study computer science. You just have to build.",
      },
      {
        question: "Who can take part?",
        answer:
          "Any student, from any major or city. The second day is only for those selected for the hackathon.",
      },
      {
        question: "Is there a minimum age?",
        answer: "Yes. To take part, you must be 18 or older.",
      },
      {
        question: "How do I register?",
        answer:
          "On the registration page. Day 1 has limited spots, and submitting a registration does not guarantee one yet: you will receive a confirmation or a waitlist notice by email after the hackathon result (around January 21). People approved for the hackathon have a guaranteed spot on both days.",
      },
      {
        question: "How much does it cost?",
        answer: "Nothing. The event is 100% free.",
      },
      {
        question: "How do the two days work?",
        answer:
          "The first day has talks and company booths. Anyone can submit a registration, but spots are limited and are only confirmed by email after the hackathon result. The second is the hackathon, with pitches, judges and prizes.",
      },
      {
        question: "Will I get support during the competition?",
        answer: "Yes. Our staff, mentors and judges stay with you from start to finish.",
      },
    ],
  },
  cta: {
    eyebrow: "Registration open",
    heading: "Accept the challenge.",
    body: "Anyone can submit a registration for day 1, which has limited spots. The hackathon has 100 spots and a selection process.",
    button: "Register",
  },
  apply: {
    metaTitle: "Register",
    metaDescription:
      "Submit your Hack The Path registration: day 1 with limited spots, or day 1 & the hackathon, with a selection process.",
    back: "← Back",
    eyebrow: "Registration open",
    headingLine1: "Choose",
    headingLine2: "your door.",
    trackLegend: "How do you want to take part?",
    tracks: {
      open: {
        label: "Day 1",
        date: "Feb 20",
        title: "Open day",
        body: "Panels, talks and company booths. Limited spots: submitting a registration does not guarantee your spot.",
        tag: "Request a Day 1 spot",
      },
      hackathon: {
        label: "Day 1 & Day 2",
        date: "Feb 20 & 21",
        title: "Hackathon",
        body: "Everything from the open day, plus the hackathon. Spots by selection.",
        tag: "Register a team",
      },
    },
      day1: {
        metaTitle: "Day 1 registration",
        metaDescription:
          "Submit your registration for the Hack The Path open day, February 20, 2027. Spots are limited and confirmation is sent by email after the hackathon result.",
        eyebrow: "Day 1 · Feb 20",
        headingLine1: "Open",
        headingLine2: "day.",
        warning:
          "This registration is only for Day 1 of the event. It does not register you for the hackathon (Day 2), which has its own application and selection process.",
        intro:
          "Anyone can submit a Day 1 registration, but this does not guarantee your spot yet. Day 1 has limited spots. People approved for the hackathon have a guaranteed spot. The remaining spots are confirmed in order of registration, after the hackathon result (around January 21). You will receive an email telling you whether your spot is confirmed or whether you are on the waitlist.",
        optional: "(optional)",
        fields: {
          name: "Full name",
          email: "Email",
          phone: "Phone",
          city: "City",
          state: "State",
          statePlaceholder: "Select",
          level: "Education level",
          institution: "School or university",
          course: "Major",
          courseOptional: "Major (optional)",
          linkedin: "LinkedIn (optional)",
          linkedinPlaceholder: "linkedin.com/in/your-profile",
          cpf: "CPF",
          birthState: "State of birth",
          currentPeriod: "Current term",
          currentPeriodPlaceholder: "E.g., 5th semester",
          expectedGraduation: "Expected graduation",
          expectedGraduationPlaceholder: "MM/YYYY",
          github: "GitHub (optional)",
          githubPlaceholder: "username or github.com/username",
          website: "Website or portfolio (optional)",
          websitePlaceholder: "yoursite.com",
        },
        sponsorsConsent:
          "I agree to share my data with {sponsors} for recruiting and contact about opportunities. This is optional and does not affect my registration.",
        estudarConsent: "I agree to share my name, email, CPF, state of birth, major, university, current term and expected graduation date with Fundação Estudar, so that it can get to know me, register me for the Líderes Estudar program selection process and send communications about that selection process. Fundação Estudar will keep this data only for as long as necessary for this purpose, until the end of the Líderes Estudar selection cycle related to the event's fast track or for 24 months, whichever comes first, unless I establish my own relationship with Fundação Estudar. This is optional and does not affect my registration.",
        submit: "Submit registration",
        submitting: "Sending...",
        success: {
          title: "We received your registration!",
          body: "This does not guarantee your Day 1 spot yet. Day 1 has limited spots. People approved for the hackathon have a guaranteed spot. The remaining spots are confirmed in order of registration, after the hackathon result (around January 21). You will receive an email telling you whether your spot is confirmed or whether you are on the waitlist.",
          back: "Back to home",
        },
        duplicate: {
          title: "We already received your registration.",
          body: "We already received a registration with this email, so there is no need to send another. Your spot is not confirmed yet. Day 1 has limited spots. People approved for the hackathon have a guaranteed spot. The remaining spots are confirmed in order of registration, after the hackathon result (around January 21). You will receive an email telling you whether your spot is confirmed or whether you are on the waitlist.",
          back: "Back to home",
        },
        closed: {
          title: "Registration closed.",
          body: "Registration for Day 1 is closed. Anyone who submitted a registration will receive an email after the hackathon result (around January 21), saying whether their spot is confirmed or whether they are on the waitlist.",
          back: "Back to home",
        },
        hackathonLink: "Want to join the hackathon? Apply with your team.",
      },
    team: {
      metaTitle: "Register a team",
      eyebrow: "Hackathon",
      headingLine1: "Build",
      headingLine2: "your team.",
      intro: "The hackathon is for teams of {min} to {max} people. Here's how it works:",
      steps: [
        {
          title: "Create the team",
          body: "The leader creates the team and gets a private link to invite the members.",
        },
        {
          title: "Individual application",
          body: "Every member, the leader included, opens the link and fills in their own form.",
        },
        {
          title: "Video and submission",
          body: "With {min} or {max} people signed up, the leader submits the team along with a video of up to 2 minutes.",
        },
        {
          title: "Selection",
          body: "We assess each participant individually and the team as a whole.",
        },
      ],
      note: "The hackathon has 100 spots, so not every team gets in. Applying for the hackathon does not automatically submit a Day 1 registration. People approved for the hackathon have a guaranteed Day 1 spot. To compete for one of the remaining Day 1 spots, also submit the Day 1 registration form.",
      formTitle: "Are you the leader?",
      formBody: "Start here. You create the team and each member applies through the link you'll get.",
      leaderNameLabel: "Your name",
      leaderEmailLabel: "Your email",
      leaderEmailHint: "We'll send your leader panel link there.",
      submit: "Create team",
      submitting: "Creating...",
    },
    panel: {
      metaTitle: "Team panel",
      eyebrow: "{leader}'s team",
      headingLine1: "Leader",
      headingLine2: "panel.",
      loading: "Loading team...",
      notFoundTitle: "Invalid link.",
      notFoundBody: "This panel link doesn't exist. Check the link we sent to your email.",
      saveTitle: "Keep this link.",
      saveBody: "It's the only way to follow your team and submit it for selection. We've also emailed it to you.",
      panelLinkLabel: "Your panel link",
      inviteTitle: "Invite your team",
      inviteBody: "Send this link to your teammates. Each of you, you included, applies through it.",
      inviteLinkLabel: "Invite link",
      copy: "Copy link",
      copied: "Link copied",
      applyMyself: "Start my application",
      membersTitle: "Signed up ({n} of {max})",
      membersEmpty: "Nobody has applied yet. Start with your own application.",
      refresh: "Refresh",
      needMore: "{n} more to go before you can submit. A team needs {min} to {max} people.",
      full: "Team complete. The invite link no longer accepts applications.",
      ready: "You can submit now. Or wait for one more person: the limit is {max}.",
      videoTitle: "The team video",
      videoBody:
        "Up to 2 minutes, with each member introducing themselves and saying why the team deserves to be at HTP. It can be edited: you don't have to record together.",
      videoLabel: "YouTube video link",
      videoHint: "It can be unlisted. Make sure it opens for anyone with the link.",
      submit: "Submit team for selection",
      submitting: "Sending...",
      submitNote: "Once submitted, the team can't take new members.",
      submittedTitle: "Team submitted.",
      submittedBody: "The selection result will arrive at each member's email.",
    },
    application: {
      metaTitle: "Hackathon application",
      loading: "Loading team...",
      notFoundTitle: "Invalid link.",
      notFoundBody: "This invite link doesn't exist or has expired. Ask your team leader to check it.",
      closedTitle: "Applications closed.",
      closedBody: "This team is already full or has been submitted for selection. Talk to your leader, {leader}.",
      eyebrow: "{leader}'s team",
      headingLine1: "Your",
      headingLine2: "application.",
      teamLine: "Leader: {leader}. Already signed up: {members}.",
      teamLineEmpty: "Leader: {leader}. You're the first to apply.",
      stepOf: "Step {n} of {total}",
      steps: {
        personal: "Personal",
        selection: "Selection",
      },
      fields: {
        name: "Full name",
        birthDate: "Date of birth",
        email: "Email",
        phone: "Phone",
        institution: "School or university",
        course: "Major",
        level: "Education level",
        role: "Current role and company (optional)",
        rolePlaceholder: "E.g. data intern at Company X",
        links: "Links (optional)",
        github: "GitHub",
        linkedin: "LinkedIn",
        site: "Website or portfolio",
        shirt: "T-shirt size",
        about: "Who are you and what do you do?",
        fiveYears: "Where do you see yourself in 5 years?",
        proudest: "Tell us what you're proudest of having done, and why.",
        whyHtp: "Why should you be at HTP?",
        area: "Which area do you identify with most?",
        areaOther: "Which one?",
        building: "Are you building a startup or something of your own with AI today?",
        product: "Tell us more: describe the product and its market.",
        funding: "What funding stage is it at? Have you raised money? Do you plan to raise soon?",
      },
      levels: {
        high_school: "High school",
        technical: "Technical school",
        undergrad: "Undergraduate",
        graduate: "Graduate",
        graduated: "Graduated",
      },
      shirts: { pp: "XS", p: "S", m: "M", g: "L", gg: "XL", xgg: "XXL" },
      areas: {
        engineering: "Engineering",
        product: "Product",
        research: "Research",
        other: "Other",
      },
      yes: "Yes",
      no: "No",
      next: "Continue",
      prev: "Back",
      submit: "Submit application",
      submitting: "Sending...",
      success: {
        title: "Application sent.",
        body: "Now it's up to your leader: once the team has {min} or {max} people, they submit it with the video. The selection result will arrive at your email.",
        back: "Back to home",
      },
    },
    consentLabel: "I agree to the processing of my data under the",
    consentLink: "privacy policy",
    errors: {
      required: "This field is required.",
      too_long: "This is too long.",
      invalid_email: "Enter a valid email address.",
      invalid_url: "Enter a link starting with https://.",
      invalid_youtube: "Use a YouTube link.",
      invalid_phone: "Enter a phone number with area code.",
      under_age: "You must be 18 or older on the day of the event.",
      must_accept: "Please tick this box.",
      invalid: "Invalid value.",
      generic: "We couldn't send that. Please try again.",
      taken: "This email is already registered.",
      full: "The team filled up or was submitted while you were filling in the form. Talk to your leader.",
      forbidden: "This panel link isn't valid.",
      full_name: "Enter your first and last name.",
      invalid_linkedin: "Use a LinkedIn link.",
      invalid_cpf: "Enter a valid CPF.",
      invalid_month: "Enter a valid month and year (MM/YYYY).",
      invalid_github: "Enter your GitHub username or a GitHub link.",
    },
  },
  footer: {
    instagram: "@hackthepath",
  },
  notFound: {
    code: "Error 404",
    heading: "Path not found.",
    body: "This route doesn't exist, or hasn't been hacked yet. Head back to the home page and get back on the path.",
    back: "Back to home",
  },
  privacy: {
    back: "← Back",
    title: "Privacy policy",
    intro: "This policy describes how we handle personal data on the {name} website.",
    sections: {
      controller: {
        title: "Data controller",
        body: "Trilha, an extension project of the Federal University of Paraíba (UFPB), responsible for organizing {name} and running its website. For questions about privacy and data protection, contact us at",
      },
      purpose: {
        title: "Purpose of processing",
        body: "We use your email address to send updates about the opening of hackathon registration and, later, to process registrations from participating teams. For Day 1, we use the registration data, which is a request for a spot, to keep track of the registration order and to tell you by email whether your spot is confirmed or whether you are on the waitlist. Only if you select the separate, optional Fundação Estudar checkbox will we share exclusively your name, email, CPF, state of birth, major, university, current term and expected graduation date with it, to get to know participants, register them for the Líderes Estudar program selection process and send communications about that selection process. Declining does not affect your registration.",
      },
      legalBasis: {
        title: "Legal basis",
        body: "Processing is based on the data subject's consent (LGPD, art. 7, item I). We record the date and the version of the text accepted at sign-up, as well as the date of each optional consent.",
      },
      data: {
        title: "Data we collect",
        body: "For the waitlist, we collect: email address, the form's origin (main section or the page's closing call to action), consent date, the version of the text accepted, and technical browser information (user-agent). For hackathon applications, we collect: name, date of birth, email, phone, institution, major, education level, role and company (optional), links (optional), T-shirt size, the answers to the selection questions and, from the leader, the team video link. We use this data for selection and to run the event. For open day (Day 1) registration, we collect: full name, email, CPF, state of birth, phone, city, state, education level, school or university, major, current term, expected graduation date, LinkedIn (optional), GitHub (optional), website or portfolio (optional), the date and version of the privacy policy acceptance, whether you agreed to share data with sponsors and with Fundação Estudar, with the date of each acceptance, and technical browser information (user-agent). Data shared with {sponsors}, only from those who agreed, is used for recruiting. We do not store IP addresses.",
      },
      metrics: {
        title: "Usage metrics",
        body: "We measure visits and clicks in aggregate with PostHog, to learn where visitors come from and how many join the list. The measurement uses no cookies or browser storage, does not record your email, and does not record your session. IP addresses are not stored with events.",
      },
      retention: {
        title: "Retention period",
        body: "Data is kept for up to {months} months after the event takes place and then deleted, unless the law requires otherwise. Fundação Estudar will keep the data shared with it only for as long as necessary for the stated purpose, until the end of the Líderes Estudar selection cycle related to the event's fast track or for 24 months, whichever comes first, unless the person establishes their own relationship with Fundação Estudar, in which case its privacy policy will apply. You can withdraw this consent at any time by emailing hackthepath@otrilha.com; we will forward the request within 5 days, and Fundação Estudar will delete the data within 10 days of receiving it.",
      },
      rights: {
        title: "Your rights",
        body: "You can request access to, correction of, or deletion of your data at the email address above. Messages sent through the list will include an unsubscribe option.",
      },
      language: {
        title: "Language",
        body: "We save your language choice (Portuguese or English) in a functional cookie called htp-lang, for up to one year. It does not identify you and is not used for measurement.",
      },
    },
  },
};

export const copy: Record<Locale, Copy> = { pt, en };
