# Eventos em tempo real e proteção de atualização

Extração de três responsabilidades para global/js/eventos-atualizacao.js: encerramento de canal, conexão privada e bloqueios de atualização. Preservados protocolo, tópico, autenticação, heartbeat de 25 s, reconexão limitada a três tentativas, verificação da sessão atual e bloqueios por edição, filtros, foco e visibilidade. O agrupamento de notificações (400 ms), as consultas, a autorização, a execução de atualizações e o estado permanecem no controlador. Não adiciona polling de dados. Não modifica políticas do servidor.

Três testes com referência congelada, WebSocket e timers simulados comparam o tráfego, estado e bloqueios. Não comprovam a entrega real de notificações ou o funcionamento do canal privado no servidor; homologar em duas sessões DEV. Não altera banco ou produção. A chave de cache e lista pública foram atualizadas.
