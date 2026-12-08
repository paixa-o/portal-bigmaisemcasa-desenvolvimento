import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const contexto = vm.createContext({});
vm.runInContext(readFileSync(new URL('../global/js/administracao/permissoes.js', import.meta.url), 'utf8'), contexto);
const criar = vm.runInContext('portalCriarPoliticaAdministrativa', contexto);

// Matriz de regressão: resultados capturados do controlador anterior.
const cenarios = [
  {
    "token": "",
    "minMode": false,
    "minDisponivel48": false,
    "permissions": null,
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "teste",
    "minMode": false,
    "minDisponivel48": false,
    "permissions": null,
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "teste",
    "minMode": true,
    "minDisponivel48": false,
    "permissions": null,
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "teste",
    "minMode": true,
    "minDisponivel48": true,
    "permissions": null,
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "",
    "minMode": false,
    "minDisponivel48": false,
    "permissions": {
      "perfil": "admin",
      "escopo_global": true,
      "acoes": [
        "gerenciar_usuarios",
        "consultar_usuarios",
        "editar_usuarios",
        "consultar_lojas",
        "cadastrar_lojas",
        "editar_lojas",
        "consultar_entregadores",
        "cadastrar_entregadores",
        "editar_entregadores",
        "alterar_tarifas",
        "inativar_entregadores"
      ],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "teste",
    "minMode": false,
    "minDisponivel48": false,
    "permissions": {
      "perfil": "admin",
      "escopo_global": true,
      "acoes": [
        "gerenciar_usuarios",
        "consultar_usuarios",
        "editar_usuarios",
        "consultar_lojas",
        "cadastrar_lojas",
        "editar_lojas",
        "consultar_entregadores",
        "cadastrar_entregadores",
        "editar_entregadores",
        "alterar_tarifas",
        "inativar_entregadores"
      ],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "teste",
    "minMode": true,
    "minDisponivel48": false,
    "permissions": {
      "perfil": "admin",
      "escopo_global": true,
      "acoes": [
        "gerenciar_usuarios",
        "consultar_usuarios",
        "editar_usuarios",
        "consultar_lojas",
        "cadastrar_lojas",
        "editar_lojas",
        "consultar_entregadores",
        "cadastrar_entregadores",
        "editar_entregadores",
        "alterar_tarifas",
        "inativar_entregadores"
      ],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "teste",
    "minMode": true,
    "minDisponivel48": true,
    "permissions": {
      "perfil": "admin",
      "escopo_global": true,
      "acoes": [
        "gerenciar_usuarios",
        "consultar_usuarios",
        "editar_usuarios",
        "consultar_lojas",
        "cadastrar_lojas",
        "editar_lojas",
        "consultar_entregadores",
        "cadastrar_entregadores",
        "editar_entregadores",
        "alterar_tarifas",
        "inativar_entregadores"
      ],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "",
    "minMode": false,
    "minDisponivel48": false,
    "permissions": {
      "perfil": "admin",
      "escopo_global": true,
      "acoes": [
        "consultar_lojas"
      ],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "teste",
    "minMode": false,
    "minDisponivel48": false,
    "permissions": {
      "perfil": "admin",
      "escopo_global": true,
      "acoes": [
        "consultar_lojas"
      ],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "teste",
    "minMode": true,
    "minDisponivel48": false,
    "permissions": {
      "perfil": "admin",
      "escopo_global": true,
      "acoes": [
        "consultar_lojas"
      ],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "teste",
    "minMode": true,
    "minDisponivel48": true,
    "permissions": {
      "perfil": "admin",
      "escopo_global": true,
      "acoes": [
        "consultar_lojas"
      ],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "",
    "minMode": false,
    "minDisponivel48": false,
    "permissions": {
      "perfil": "atendimento",
      "escopo_global": true,
      "acoes": [
        "consultar_usuarios",
        "editar_usuarios",
        "consultar_lojas",
        "cadastrar_lojas",
        "editar_lojas",
        "consultar_entregadores",
        "cadastrar_entregadores",
        "editar_entregadores",
        "alterar_tarifas",
        "inativar_entregadores"
      ],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "teste",
    "minMode": false,
    "minDisponivel48": false,
    "permissions": {
      "perfil": "atendimento",
      "escopo_global": true,
      "acoes": [
        "consultar_usuarios",
        "editar_usuarios",
        "consultar_lojas",
        "cadastrar_lojas",
        "editar_lojas",
        "consultar_entregadores",
        "cadastrar_entregadores",
        "editar_entregadores",
        "alterar_tarifas",
        "inativar_entregadores"
      ],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "teste",
    "minMode": true,
    "minDisponivel48": false,
    "permissions": {
      "perfil": "atendimento",
      "escopo_global": true,
      "acoes": [
        "consultar_usuarios",
        "editar_usuarios",
        "consultar_lojas",
        "cadastrar_lojas",
        "editar_lojas",
        "consultar_entregadores",
        "cadastrar_entregadores",
        "editar_entregadores",
        "alterar_tarifas",
        "inativar_entregadores"
      ],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "teste",
    "minMode": true,
    "minDisponivel48": true,
    "permissions": {
      "perfil": "atendimento",
      "escopo_global": true,
      "acoes": [
        "consultar_usuarios",
        "editar_usuarios",
        "consultar_lojas",
        "cadastrar_lojas",
        "editar_lojas",
        "consultar_entregadores",
        "cadastrar_entregadores",
        "editar_entregadores",
        "alterar_tarifas",
        "inativar_entregadores"
      ],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "",
    "minMode": false,
    "minDisponivel48": false,
    "permissions": {
      "perfil": "atendimento",
      "escopo_global": false,
      "acoes": [
        "consultar_lojas",
        "editar_lojas"
      ],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "teste",
    "minMode": false,
    "minDisponivel48": false,
    "permissions": {
      "perfil": "atendimento",
      "escopo_global": false,
      "acoes": [
        "consultar_lojas",
        "editar_lojas"
      ],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "teste",
    "minMode": true,
    "minDisponivel48": false,
    "permissions": {
      "perfil": "atendimento",
      "escopo_global": false,
      "acoes": [
        "consultar_lojas",
        "editar_lojas"
      ],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "teste",
    "minMode": true,
    "minDisponivel48": true,
    "permissions": {
      "perfil": "atendimento",
      "escopo_global": false,
      "acoes": [
        "consultar_lojas",
        "editar_lojas"
      ],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "",
    "minMode": false,
    "minDisponivel48": false,
    "permissions": {
      "perfil": "financeiro",
      "escopo_global": true,
      "acoes": [
        "consultar_entregadores",
        "alterar_tarifas"
      ],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "teste",
    "minMode": false,
    "minDisponivel48": false,
    "permissions": {
      "perfil": "financeiro",
      "escopo_global": true,
      "acoes": [
        "consultar_entregadores",
        "alterar_tarifas"
      ],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "teste",
    "minMode": true,
    "minDisponivel48": false,
    "permissions": {
      "perfil": "financeiro",
      "escopo_global": true,
      "acoes": [
        "consultar_entregadores",
        "alterar_tarifas"
      ],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "teste",
    "minMode": true,
    "minDisponivel48": true,
    "permissions": {
      "perfil": "financeiro",
      "escopo_global": true,
      "acoes": [
        "consultar_entregadores",
        "alterar_tarifas"
      ],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "",
    "minMode": false,
    "minDisponivel48": false,
    "permissions": {
      "perfil": "atendimento",
      "escopo_global": true,
      "acoes": [
        "consultar_usuarios",
        "consultar_entregadores",
        "editar_entregadores"
      ],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "teste",
    "minMode": false,
    "minDisponivel48": false,
    "permissions": {
      "perfil": "atendimento",
      "escopo_global": true,
      "acoes": [
        "consultar_usuarios",
        "consultar_entregadores",
        "editar_entregadores"
      ],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "teste",
    "minMode": true,
    "minDisponivel48": false,
    "permissions": {
      "perfil": "atendimento",
      "escopo_global": true,
      "acoes": [
        "consultar_usuarios",
        "consultar_entregadores",
        "editar_entregadores"
      ],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "teste",
    "minMode": true,
    "minDisponivel48": true,
    "permissions": {
      "perfil": "atendimento",
      "escopo_global": true,
      "acoes": [
        "consultar_usuarios",
        "consultar_entregadores",
        "editar_entregadores"
      ],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "",
    "minMode": false,
    "minDisponivel48": false,
    "permissions": {
      "perfil": "atendimento",
      "escopo_global": false,
      "acoes": [],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "teste",
    "minMode": false,
    "minDisponivel48": false,
    "permissions": {
      "perfil": "atendimento",
      "escopo_global": false,
      "acoes": [],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "teste",
    "minMode": true,
    "minDisponivel48": false,
    "permissions": {
      "perfil": "atendimento",
      "escopo_global": false,
      "acoes": [],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  },
  {
    "token": "teste",
    "minMode": true,
    "minDisponivel48": true,
    "permissions": {
      "perfil": "atendimento",
      "escopo_global": false,
      "acoes": [],
      "lojas": [
        {
          "id": "9",
          "rotulo": "Loja 9"
        }
      ]
    },
    "adminKeys54": [
      "consultar_usuarios",
      "cadastrar_usuarios",
      "editar_usuarios",
      "inativar_usuarios",
      "redefinir_senhas",
      "gerenciar_perfis"
    ],
    "acPriv": [
      "gerenciar_usuarios"
    ],
    "acData": {
      "contas": [
        {
          "auth_id": "self",
          "propria": true,
          "perfil": "atendimento",
          "acoes": []
        },
        {
          "auth_id": "admin",
          "perfil": "admin",
          "acoes": []
        },
        {
          "auth_id": "other",
          "perfil": "atendimento",
          "acoes": [
            "editar_lojas"
          ]
        },
        {
          "auth_id": "restricted",
          "perfil": "atendimento",
          "acoes": [
            "gerenciar_usuarios"
          ]
        },
        {
          "auth_id": "empty",
          "perfil": "atendimento",
          "acoes": []
        }
      ]
    }
  }
];
const chamadas = [
  {
    "nome": "temAcao",
    "args": [
      "gerenciar_usuarios"
    ]
  },
  {
    "nome": "temAcao",
    "args": [
      "consultar_usuarios"
    ]
  },
  {
    "nome": "temAcao",
    "args": [
      "editar_usuarios"
    ]
  },
  {
    "nome": "temAcao",
    "args": [
      "consultar_lojas"
    ]
  },
  {
    "nome": "temAcao",
    "args": [
      "cadastrar_lojas"
    ]
  },
  {
    "nome": "temAcao",
    "args": [
      "editar_lojas"
    ]
  },
  {
    "nome": "temAcao",
    "args": [
      "consultar_entregadores"
    ]
  },
  {
    "nome": "temAcao",
    "args": [
      "cadastrar_entregadores"
    ]
  },
  {
    "nome": "temAcao",
    "args": [
      "editar_entregadores"
    ]
  },
  {
    "nome": "temAcao",
    "args": [
      "alterar_tarifas"
    ]
  },
  {
    "nome": "temAcao",
    "args": [
      "inativar_entregadores"
    ]
  },
  {
    "nome": "podeLoja",
    "args": [
      "consultar_lojas",
      "Loja 9"
    ]
  },
  {
    "nome": "podeLoja",
    "args": [
      "consultar_lojas",
      "Loja 1"
    ]
  },
  {
    "nome": "administradorPrincipal",
    "args": []
  },
  {
    "nome": "podeAdministrarAcessos",
    "args": []
  },
  {
    "nome": "podeExecutarAcaoAdministrativa",
    "args": [
      "gerenciar_usuarios"
    ]
  },
  {
    "nome": "podeExecutarAcaoAdministrativa",
    "args": [
      "consultar_usuarios"
    ]
  },
  {
    "nome": "podeExecutarAcaoAdministrativa",
    "args": [
      "editar_usuarios"
    ]
  },
  {
    "nome": "podeExecutarAcaoAdministrativa",
    "args": [
      "consultar_lojas"
    ]
  },
  {
    "nome": "podeExecutarAcaoAdministrativa",
    "args": [
      "cadastrar_lojas"
    ]
  },
  {
    "nome": "podeExecutarAcaoAdministrativa",
    "args": [
      "editar_lojas"
    ]
  },
  {
    "nome": "podeExecutarAcaoAdministrativa",
    "args": [
      "consultar_entregadores"
    ]
  },
  {
    "nome": "podeExecutarAcaoAdministrativa",
    "args": [
      "cadastrar_entregadores"
    ]
  },
  {
    "nome": "podeExecutarAcaoAdministrativa",
    "args": [
      "editar_entregadores"
    ]
  },
  {
    "nome": "podeExecutarAcaoAdministrativa",
    "args": [
      "alterar_tarifas"
    ]
  },
  {
    "nome": "podeExecutarAcaoAdministrativa",
    "args": [
      "inativar_entregadores"
    ]
  },
  {
    "nome": "podeConcederPermissao",
    "args": [
      "gerenciar_usuarios"
    ]
  },
  {
    "nome": "podeConcederPermissao",
    "args": [
      "consultar_usuarios"
    ]
  },
  {
    "nome": "podeConcederPermissao",
    "args": [
      "editar_usuarios"
    ]
  },
  {
    "nome": "podeConcederPermissao",
    "args": [
      "consultar_lojas"
    ]
  },
  {
    "nome": "podeConcederPermissao",
    "args": [
      "cadastrar_lojas"
    ]
  },
  {
    "nome": "podeConcederPermissao",
    "args": [
      "editar_lojas"
    ]
  },
  {
    "nome": "podeConcederPermissao",
    "args": [
      "consultar_entregadores"
    ]
  },
  {
    "nome": "podeConcederPermissao",
    "args": [
      "cadastrar_entregadores"
    ]
  },
  {
    "nome": "podeConcederPermissao",
    "args": [
      "editar_entregadores"
    ]
  },
  {
    "nome": "podeConcederPermissao",
    "args": [
      "alterar_tarifas"
    ]
  },
  {
    "nome": "podeConcederPermissao",
    "args": [
      "inativar_entregadores"
    ]
  },
  {
    "nome": "podeAdministrarConta",
    "args": [
      null
    ]
  },
  {
    "nome": "podeAdministrarConta",
    "args": [
      {
        "auth_id": "self",
        "propria": true,
        "perfil": "atendimento",
        "acoes": []
      }
    ]
  },
  {
    "nome": "podeAdministrarConta",
    "args": [
      {
        "auth_id": "admin",
        "perfil": "admin",
        "acoes": []
      }
    ]
  },
  {
    "nome": "podeAdministrarConta",
    "args": [
      {
        "auth_id": "other",
        "perfil": "atendimento",
        "acoes": [
          "editar_lojas"
        ]
      }
    ]
  },
  {
    "nome": "podeAdministrarConta",
    "args": [
      {
        "auth_id": "restricted",
        "perfil": "atendimento",
        "acoes": [
          "gerenciar_usuarios"
        ]
      }
    ]
  },
  {
    "nome": "podeAdministrarConta",
    "args": [
      {
        "auth_id": "empty",
        "perfil": "atendimento",
        "acoes": []
      }
    ]
  },
  {
    "nome": "podeAdministrarFuncionario",
    "args": [
      {
        "auth_id": "self"
      }
    ]
  },
  {
    "nome": "podeAdministrarFuncionario",
    "args": [
      {
        "auth_id": "admin"
      }
    ]
  },
  {
    "nome": "podeAdministrarFuncionario",
    "args": [
      {
        "auth_id": "other"
      }
    ]
  },
  {
    "nome": "podeAdministrarFuncionario",
    "args": [
      {
        "auth_id": "restricted"
      }
    ]
  },
  {
    "nome": "podeAdministrarFuncionario",
    "args": [
      {
        "auth_id": "empty"
      }
    ]
  },
  {
    "nome": "podeAdministrarFuncionario",
    "args": [
      {
        "auth_id": "ausente"
      }
    ]
  },
  {
    "nome": "podeAdministrarFuncionario",
    "args": [
      {
        "auth_id": null
      }
    ]
  },
  {
    "nome": "temEscopoGlobal",
    "args": []
  },
  {
    "nome": "podeConsultarCadastro",
    "args": [
      "lojas"
    ]
  },
  {
    "nome": "podeConsultarCadastro",
    "args": [
      "entregadores"
    ]
  },
  {
    "nome": "podeCriarCadastro",
    "args": [
      "lojas"
    ]
  },
  {
    "nome": "podeCriarCadastro",
    "args": [
      "entregadores"
    ]
  },
  {
    "nome": "podeEditarCadastro",
    "args": [
      "lojas"
    ]
  },
  {
    "nome": "podeEditarCadastro",
    "args": [
      "entregadores"
    ]
  },
  {
    "nome": "podeEditarCampoCadastro",
    "args": [
      "lojas",
      "nome"
    ]
  },
  {
    "nome": "podeEditarCampoCadastro",
    "args": [
      "entregadores",
      "tarifa"
    ]
  },
  {
    "nome": "podeEditarCampoCadastro",
    "args": [
      "entregadores",
      "status"
    ]
  },
  {
    "nome": "podeEditarCampoCadastro",
    "args": [
      "entregadores",
      "nome"
    ]
  },
  {
    "nome": "podeAdministrarCadastros",
    "args": []
  },
  {
    "nome": "cadastroVisivel",
    "args": [
      "lojas"
    ]
  },
  {
    "nome": "cadastroVisivel",
    "args": [
      "entregadores"
    ]
  }
];
const esperados = [[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,false,false,false,false,true,true,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false],[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,false,false,false,false,true,true,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false],[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,false,false,false,false,true,true,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false],[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,false,false,false,false,true,true,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false],[true,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,true,true,true,true,true,true,true,false,false,false,true,false,true,false,false,true,false,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false],[true,true,true,true,true,true,true,true,true,true,true,true,false,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false],[true,true,true,true,true,true,true,true,true,true,true,true,false,true,false,false,false,false,false,false,false,false,false,false,false,false,true,true,true,true,true,true,true,true,true,true,true,false,false,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false],[true,true,true,true,true,true,true,true,true,true,true,true,false,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false],[false,false,false,true,false,false,false,false,false,false,false,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,false,false,false,false,false,false,false,false,false,false,false,false,true,false,false,false,false,true,true,true,true,true,false,false,false,false,false,false,false,false,false,false,false,false],[false,false,false,true,false,false,false,false,false,false,false,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,false,false,false,false,false,false,false,false,false,false,false,false,true,false,false,false,false,true,true,true,true,true,false,false,false,false,false,false,false,false,false,true,true,false],[false,false,false,true,false,false,false,false,false,false,false,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,false,false,false,false,false,false,false,false,false,false,false,false,true,false,false,false,false,true,true,true,true,true,false,false,false,false,false,false,false,false,false,false,false,false],[false,false,false,true,false,false,false,false,false,false,false,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,false,false,false,false,false,false,false,false,false,false,false,false,true,false,false,false,false,true,true,true,true,true,false,false,false,false,false,false,false,false,false,true,true,false],[false,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,true,true,true,true,true,true,true,false,false,false,true,false,true,false,false,true,false,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false],[false,true,true,true,true,true,true,true,true,true,true,true,false,false,true,false,true,true,true,true,true,true,true,true,true,true,false,false,false,true,true,true,true,true,true,true,true,false,false,false,true,false,true,false,false,true,false,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true],[false,true,true,true,true,true,true,true,true,true,true,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,true,true,true,true,true,true,true,false,false,false,true,false,true,false,false,true,false,true,true,true,true,true,true,true,true,true,true,true,true,true,true,false,false,false],[false,true,true,true,true,true,true,true,true,true,true,true,false,false,true,false,true,true,true,true,true,true,true,true,true,true,false,false,false,true,true,true,true,true,true,true,true,false,false,false,true,false,true,false,false,true,false,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true,true],[false,false,false,true,false,true,false,false,false,false,false,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,false,true,false,false,false,false,false,false,false,false,true,false,true,false,false,true,false,true,true,true,false,true,false,false,false,true,false,true,false,false,false,false,false,false],[false,false,false,true,false,true,false,false,false,false,false,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,false,true,false,false,false,false,false,false,false,false,true,false,true,false,false,true,false,true,true,true,false,true,false,false,false,true,false,true,false,false,false,true,true,false],[false,false,false,true,false,true,false,false,false,false,false,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,false,true,false,false,false,false,false,false,false,false,true,false,true,false,false,true,false,true,true,true,false,true,false,false,false,true,false,true,false,false,false,false,false,false],[false,false,false,true,false,true,false,false,false,false,false,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,false,true,false,false,false,false,false,false,false,false,true,false,true,false,false,true,false,true,true,true,false,true,false,false,false,true,false,true,false,false,false,true,true,false],[false,false,false,false,false,false,true,false,false,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,false,false,true,false,false,false,false,false,false,true,false,false,false,false,true,true,true,true,false,true,false,false,false,true,false,true,false,false,false,false,false],[false,false,false,false,false,false,true,false,false,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,false,false,true,false,false,false,false,false,false,true,false,false,false,false,true,true,true,true,false,true,false,false,false,true,false,true,false,false,true,false,true],[false,false,false,false,false,false,true,false,false,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,false,false,true,false,false,false,false,false,false,true,false,false,false,false,true,true,true,true,false,true,false,false,false,true,false,true,false,false,false,false,false],[false,false,false,false,false,false,true,false,false,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,false,false,true,false,false,false,false,false,false,true,false,false,false,false,true,true,true,true,false,true,false,false,false,true,false,true,false,false,true,false,true],[false,true,false,false,false,false,true,false,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,false,true,false,false,false,false,false,false,false,true,false,false,false,false,true,true,true,true,false,true,false,false,false,true,false,false,false,true,false,false,false],[false,true,false,false,false,false,true,false,true,false,false,false,false,false,true,false,true,false,false,false,false,true,false,true,false,false,false,false,false,false,false,false,true,false,true,false,false,false,false,false,false,false,true,false,false,false,false,true,true,true,true,false,true,false,false,false,true,false,false,false,true,true,false,true],[false,true,false,false,false,false,true,false,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,false,true,false,false,false,false,false,false,false,true,false,false,false,false,true,true,true,true,false,true,false,false,false,true,false,false,false,true,false,false,false],[false,true,false,false,false,false,true,false,true,false,false,false,false,false,true,false,true,false,false,false,false,true,false,true,false,false,false,false,false,false,false,false,true,false,true,false,false,false,false,false,false,false,true,false,false,false,false,true,true,true,true,false,true,false,false,false,true,false,false,false,true,true,false,true],[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,false,false,false,false,true,true,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false],[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,false,false,false,false,true,true,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false],[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,false,false,false,false,true,true,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false],[false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,false,true,false,false,false,false,true,true,true,false,false,false,false,false,false,false,false,false,false,false,false,false,false]];

for (const [i, ctx] of cenarios.entries()) {
  test('Política administrativa — contexto ' + (i + 1), () => {
    const politica = criar(ctx);
    assert.deepEqual(chamadas.map((c) => politica[c.nome](...c.args)), esperados[i]);
  });
}

test('A política consulta o estado atual em vez de manter permissões antigas', () => {
  const ctx = structuredClone(cenarios[5]);
  const politica = criar(ctx);
  ctx.token = '';
  assert.equal(politica.administradorPrincipal(), false);
  ctx.token = 'teste';
  ctx.permissions = { perfil: 'admin', acoes: ['gerenciar_usuarios'], lojas: [] };
  assert.equal(politica.administradorPrincipal(), true);
  ctx.permissions = null;
  assert.equal(politica.administradorPrincipal(), false);
});
