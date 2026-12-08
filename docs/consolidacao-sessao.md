# Consolidação da política local de sessão

Extração de quatro responsabilidades para `global/js/politica-sessao.js`: validação de dados persistidos, mapeamento de módulo, cálculo do agendamento de aviso e validação da resposta de renovação. Mantidas as margens de validade, jornada, inatividade, compatibilidade de sessões legadas, tratamento de erros e verificação de identidade. O controlador continua responsável pelo armazenamento, limpeza, timers, rede, estado e interface. Decodificação de JWT não comprova assinatura; a autorização permanece no servidor.

Quatro testes com referência anterior e relógio fixo usam tokens fictícios e simulam armazenamento e agendamento. Nenhuma alteração intencional em senha, primeiro acesso, recuperação, contratos remotos, banco ou produção. Homologação real de login, renovação, expiração e reabertura ainda necessária. Chaves de cache atualizadas.
