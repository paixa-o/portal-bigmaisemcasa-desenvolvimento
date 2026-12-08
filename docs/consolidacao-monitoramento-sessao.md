# Monitoramento local da sessão

A decisão de monitoramento foi transferida para politica-sessao.js com efeitos explícitos de agendamento, aviso, faixa, renovação e encerramento. Mantidos jornada, inatividade, aviso, prioridade das operações em andamento, visibilidade e intervalo de nova tentativa. Controlador mantém timers, DOM, armazenamento, token e rede. Teste de equivalência de efeitos com relógio fixo e 3456 combinações, além de ausência de sessão/token. Não altera autorização no servidor ou política de senha. Homologação real continua pendente.
