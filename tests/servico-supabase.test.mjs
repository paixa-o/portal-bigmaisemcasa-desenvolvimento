import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const codigo = readFileSync(new URL('../global/js/servico-supabase.js', import.meta.url), 'utf8');

async function executar(fixture, modo, codigo) {
  const chamadas = [];
  let tick = 0;
  const fetch = async (url, opcoes) => {
    chamadas.push({ url, ...opcoes });
    if (fixture.network) throw Error('rede');
    return {
      ok: fixture.status >= 200 && fixture.status < 300,
      status: fixture.status,
      json: async () => {
        if (fixture.invalidJson) throw Error('JSON inválido');
        return fixture.data;
      },
    };
  };
  const performance = { now: () => tick++ * 17 };
  const AbortSignal = { timeout: (ms) => ms };
  const BASE = 'https://teste.invalid';
  const key = 'chave-publica-teste';
  const token = 'token-atual-teste';
  const EDGE_PUBLIC_KEY = 'chave-edge-teste';
  const f = new Function('fetch', 'performance', 'AbortSignal', 'BASE', 'key', 'token', 'EDGE_PUBLIC_KEY', codigo + (modo === 'original' ? '\nreturn {post,edgeDev}' : '\nreturn {post: (path,body,auth)=>portalEnviarRest({base:BASE,chave:key,token,path,body,auth}),edgeDev: (op,payload)=>portalEnviarEdge({base:BASE,chave:EDGE_PUBLIC_KEY,op,payload})}'))(fetch,performance,AbortSignal,BASE,key,token,EDGE_PUBLIC_KEY);
  let resultado;
  try {
    resultado = { valor: await f[fixture.kind === 'rest' ? 'post' : 'edgeDev'](...fixture.args) };
  } catch (e) {
    resultado = { erro: e.message, status: e.status, code: e.code };
  }
  return JSON.parse(JSON.stringify({ chamadas, resultado }));
}

const casos = [
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/rest/v1/rpc/teste",
        {
          "teste": 1
        },
        false
      ],
      "status": 200,
      "data": {
        "ok": true
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/rest/v1/rpc/teste",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json",
            "Content-Profile": "public",
            "Accept-Profile": "public"
          },
          "body": "{\"teste\":1}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "valor": {
          "data": {
            "ok": true
          },
          "ms": 17
        }
      }
    }
  },
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/rest/v1/rpc/teste",
        {
          "teste": 1
        },
        true
      ],
      "status": 200,
      "data": {
        "ok": true
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/rest/v1/rpc/teste",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer token-atual-teste",
            "Content-Profile": "public",
            "Accept-Profile": "public"
          },
          "body": "{\"teste\":1}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "valor": {
          "data": {
            "ok": true
          },
          "ms": 17
        }
      }
    }
  },
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/auth/v1/logout?scope=local",
        {
          "teste": 1
        },
        false
      ],
      "status": 200,
      "data": {
        "ok": true
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/auth/v1/logout?scope=local",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json"
          },
          "body": "{\"teste\":1}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "valor": {
          "data": {
            "ok": true
          },
          "ms": 17
        }
      }
    }
  },
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/auth/v1/logout?scope=local",
        {
          "teste": 1
        },
        true
      ],
      "status": 200,
      "data": {
        "ok": true
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/auth/v1/logout?scope=local",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer token-atual-teste"
          },
          "body": "{\"teste\":1}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "valor": {
          "data": {
            "ok": true
          },
          "ms": 17
        }
      }
    }
  },
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/rest/v1/rpc/teste",
        {},
        true
      ],
      "status": 400,
      "data": {
        "code": "22023",
        "message": "Chapa ou CPF ja cadastrado"
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/rest/v1/rpc/teste",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer token-atual-teste",
            "Content-Profile": "public",
            "Accept-Profile": "public"
          },
          "body": "{}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "erro": "Chapa ou CPF já cadastrado em outro funcionário. Confira os dados.",
        "status": 400,
        "code": "22023"
      }
    }
  },
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/rest/v1/rpc/teste",
        {},
        true
      ],
      "status": 400,
      "data": {
        "code": "22023",
        "message": "Chapa ja usada como login"
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/rest/v1/rpc/teste",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer token-atual-teste",
            "Content-Profile": "public",
            "Accept-Profile": "public"
          },
          "body": "{}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "erro": "Esta chapa já está vinculada a um login. Confira o cadastro existente.",
        "status": 400,
        "code": "22023"
      }
    }
  },
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/rest/v1/rpc/teste",
        {},
        true
      ],
      "status": 400,
      "data": {
        "code": "22023",
        "message": "Usuario ja utilizado"
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/rest/v1/rpc/teste",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer token-atual-teste",
            "Content-Profile": "public",
            "Accept-Profile": "public"
          },
          "body": "{}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "erro": "Este usuário já está em uso. Confira a conta existente.",
        "status": 400,
        "code": "22023"
      }
    }
  },
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/rest/v1/rpc/teste",
        {},
        true
      ],
      "status": 400,
      "data": {
        "code": "22023",
        "message": "Funcionario indisponivel ou cadastro alterado"
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/rest/v1/rpc/teste",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer token-atual-teste",
            "Content-Profile": "public",
            "Accept-Profile": "public"
          },
          "body": "{}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "erro": "Funcionário já vinculado ou alterado. Atualize a lista.",
        "status": 400,
        "code": "22023"
      }
    }
  },
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/rest/v1/rpc/teste",
        {},
        true
      ],
      "status": 400,
      "data": {
        "code": "22023",
        "message": "Devolucao vinculada a estorno: edicao e reabertura bloqueadas"
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/rest/v1/rpc/teste",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer token-atual-teste",
            "Content-Profile": "public",
            "Accept-Profile": "public"
          },
          "body": "{}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "erro": "DEV vinculada a EST: edição e reabertura bloqueadas.",
        "status": 400,
        "code": "22023"
      }
    }
  },
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/rest/v1/rpc/teste",
        {},
        true
      ],
      "status": 400,
      "data": {
        "code": "22023",
        "message": "Nome completo diverge do cadastro importado"
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/rest/v1/rpc/teste",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer token-atual-teste",
            "Content-Profile": "public",
            "Accept-Profile": "public"
          },
          "body": "{}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "erro": "O nome completo não corresponde ao nome do cadastro importado. Confira a identidade.",
        "status": 400,
        "code": "22023"
      }
    }
  },
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/rest/v1/rpc/teste",
        {},
        true
      ],
      "status": 400,
      "data": {
        "code": "22023",
        "message": "Cargo diverge do cadastro importado"
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/rest/v1/rpc/teste",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer token-atual-teste",
            "Content-Profile": "public",
            "Accept-Profile": "public"
          },
          "body": "{}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "erro": "O cargo precisa corresponder ao cadastro importado.",
        "status": 400,
        "code": "22023"
      }
    }
  },
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/rest/v1/rpc/teste",
        {},
        true
      ],
      "status": 400,
      "data": {
        "code": "22023",
        "message": "Lojas divergem do cadastro importado"
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/rest/v1/rpc/teste",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer token-atual-teste",
            "Content-Profile": "public",
            "Accept-Profile": "public"
          },
          "body": "{}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "erro": "Selecione as lojas originais do cadastro importado.",
        "status": 400,
        "code": "22023"
      }
    }
  },
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/rest/v1/rpc/teste",
        {},
        true
      ],
      "status": 400,
      "data": {
        "code": "22023",
        "message": "Selecione permissoes para o usuario importado"
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/rest/v1/rpc/teste",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer token-atual-teste",
            "Content-Profile": "public",
            "Accept-Profile": "public"
          },
          "body": "{}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "erro": "Selecione o perfil e as permissões do usuário importado.",
        "status": 400,
        "code": "22023"
      }
    }
  },
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/rest/v1/rpc/teste",
        {},
        true
      ],
      "status": 400,
      "data": {
        "code": "22023",
        "message": "Vinculo importado nao autorizado"
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/rest/v1/rpc/teste",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer token-atual-teste",
            "Content-Profile": "public",
            "Accept-Profile": "public"
          },
          "body": "{}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "erro": "A ativação deste cadastro importado exige autorização administrativa e ausência de vínculo anterior.",
        "status": 400,
        "code": "22023"
      }
    }
  },
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/rest/v1/rpc/teste",
        {},
        true
      ],
      "status": 400,
      "data": {
        "code": "22023",
        "message": "Cadastro de origem divergente"
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/rest/v1/rpc/teste",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer token-atual-teste",
            "Content-Profile": "public",
            "Accept-Profile": "public"
          },
          "body": "{}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "erro": "O cadastro antigo contém divergências. Confira o vínculo antes de ativar.",
        "status": 400,
        "code": "22023"
      }
    }
  },
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/rest/v1/rpc/teste",
        {},
        true
      ],
      "status": 400,
      "data": {
        "code": "22023",
        "message": "Nome de exibicao alterado. Atualize a lista"
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/rest/v1/rpc/teste",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer token-atual-teste",
            "Content-Profile": "public",
            "Accept-Profile": "public"
          },
          "body": "{}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "erro": "O nome de exibição foi alterado por outro usuário. Atualize a lista.",
        "status": 400,
        "code": "22023"
      }
    }
  },
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/rest/v1/rpc/teste",
        {},
        true
      ],
      "status": 400,
      "data": {
        "code": "22023",
        "message": "Nome de exibicao exige acesso operacional"
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/rest/v1/rpc/teste",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer token-atual-teste",
            "Content-Profile": "public",
            "Accept-Profile": "public"
          },
          "body": "{}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "erro": "O nome de exibição é utilizado apenas nas contas operacionais.",
        "status": 400,
        "code": "22023"
      }
    }
  },
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/rest/v1/rpc/teste",
        {},
        true
      ],
      "status": 400,
      "data": {
        "code": "22023",
        "message": "Texto de cadastro invalido"
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/rest/v1/rpc/teste",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer token-atual-teste",
            "Content-Profile": "public",
            "Accept-Profile": "public"
          },
          "body": "{}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "erro": "Confira os nomes e demais textos obrigatórios do cadastro.",
        "status": 400,
        "code": "22023"
      }
    }
  },
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/rest/v1/rpc/teste",
        {},
        true
      ],
      "status": 429,
      "data": {
        "code": "X",
        "message": "Chapa ou CPF ja cadastrado"
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/rest/v1/rpc/teste",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer token-atual-teste",
            "Content-Profile": "public",
            "Accept-Profile": "public"
          },
          "body": "{}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "erro": "Limite temporário de requisições. Tente novamente mais tarde.",
        "status": 429,
        "code": "X"
      }
    }
  },
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/rest/v1/rpc/teste",
        {},
        true
      ],
      "status": 403,
      "data": {
        "message": "não expor detalhe"
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/rest/v1/rpc/teste",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer token-atual-teste",
            "Content-Profile": "public",
            "Accept-Profile": "public"
          },
          "body": "{}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "erro": "API retornou HTTP 403. Confira a configuração ou suas permissões.",
        "status": 403,
        "code": null
      }
    }
  },
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/rest/v1/rpc/teste",
        {},
        true
      ],
      "status": 500,
      "data": null
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/rest/v1/rpc/teste",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer token-atual-teste",
            "Content-Profile": "public",
            "Accept-Profile": "public"
          },
          "body": "{}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "erro": "API retornou HTTP 500. Confira a configuração ou suas permissões.",
        "status": 500,
        "code": null
      }
    }
  },
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/rest/v1/rpc/teste",
        {},
        true
      ],
      "status": 401,
      "data": {
        "code": 123
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/rest/v1/rpc/teste",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer token-atual-teste",
            "Content-Profile": "public",
            "Accept-Profile": "public"
          },
          "body": "{}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "erro": "API retornou HTTP 401. Confira a configuração ou suas permissões.",
        "status": 401,
        "code": null
      }
    }
  },
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/rest/v1/rpc/teste",
        {},
        true
      ],
      "status": 200,
      "data": null
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/rest/v1/rpc/teste",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer token-atual-teste",
            "Content-Profile": "public",
            "Accept-Profile": "public"
          },
          "body": "{}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "valor": {
          "data": null,
          "ms": 17
        }
      }
    }
  },
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/rest/v1/rpc/teste",
        {},
        true
      ],
      "status": 200,
      "invalidJson": true
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/rest/v1/rpc/teste",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer token-atual-teste",
            "Content-Profile": "public",
            "Accept-Profile": "public"
          },
          "body": "{}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "valor": {
          "data": null,
          "ms": 17
        }
      }
    }
  },
  {
    "fixture": {
      "kind": "rest",
      "args": [
        "/rest/v1/rpc/teste",
        {},
        true
      ],
      "network": true
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/rest/v1/rpc/teste",
          "method": "POST",
          "headers": {
            "apikey": "chave-publica-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer token-atual-teste",
            "Content-Profile": "public",
            "Accept-Profile": "public"
          },
          "body": "{}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 30000
        }
      ],
      "resultado": {
        "erro": "Não foi possível comunicar com o Supabase. Confira a rede e tente novamente."
      }
    }
  },
  {
    "fixture": {
      "kind": "edge",
      "args": [
        "entrarUsuarioExperimental",
        {
          "token": "jwt-teste",
          "valor": 1
        }
      ],
      "status": 200,
      "data": {
        "ok": true
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/functions/v1/bigmais-autenticacao",
          "method": "POST",
          "headers": {
            "apikey": "chave-edge-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer jwt-teste"
          },
          "body": "{\"op\":\"entrarUsuarioExperimental\",\"dados\":{\"valor\":1}}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 90000
        }
      ],
      "resultado": {
        "valor": {
          "ok": true
        }
      }
    }
  },
  {
    "fixture": {
      "kind": "edge",
      "args": [
        "concluirPortalExperimental",
        {
          "token": "jwt-teste",
          "valor": 1
        }
      ],
      "status": 200,
      "data": {
        "ok": true
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/functions/v1/bigmais-portal",
          "method": "POST",
          "headers": {
            "apikey": "chave-edge-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer jwt-teste"
          },
          "body": "{\"op\":\"concluirPortalExperimental\",\"dados\":{\"valor\":1}}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 90000
        }
      ],
      "resultado": {
        "valor": {
          "ok": true
        }
      }
    }
  },
  {
    "fixture": {
      "kind": "edge",
      "args": [
        "baixarPortalExperimental",
        {
          "token": "jwt-teste",
          "valor": 1
        }
      ],
      "status": 200,
      "data": {
        "ok": true
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/functions/v1/bigmais-portal",
          "method": "POST",
          "headers": {
            "apikey": "chave-edge-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer jwt-teste"
          },
          "body": "{\"op\":\"baixarPortalExperimental\",\"dados\":{\"valor\":1}}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 90000
        }
      ],
      "resultado": {
        "valor": {
          "ok": true
        }
      }
    }
  },
  {
    "fixture": {
      "kind": "edge",
      "args": [
        "criarUsuarioExperimental",
        {
          "token": "jwt-teste",
          "valor": 1
        }
      ],
      "status": 200,
      "data": {
        "ok": true
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/functions/v1/bigmais-primeiro-acesso",
          "method": "POST",
          "headers": {
            "apikey": "chave-edge-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer jwt-teste"
          },
          "body": "{\"op\":\"criarUsuarioExperimental\",\"dados\":{\"valor\":1}}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 90000
        }
      ],
      "resultado": {
        "valor": {
          "ok": true
        }
      }
    }
  },
  {
    "fixture": {
      "kind": "edge",
      "args": [
        "ativarFuncionarioExperimental",
        {
          "token": "jwt-teste",
          "valor": 1
        }
      ],
      "status": 200,
      "data": {
        "ok": true
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/functions/v1/bigmais-primeiro-acesso",
          "method": "POST",
          "headers": {
            "apikey": "chave-edge-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer jwt-teste"
          },
          "body": "{\"op\":\"ativarFuncionarioExperimental\",\"dados\":{\"valor\":1}}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 90000
        }
      ],
      "resultado": {
        "valor": {
          "ok": true
        }
      }
    }
  },
  {
    "fixture": {
      "kind": "edge",
      "args": [
        "reemitirAtivacaoExperimental",
        {
          "token": "jwt-teste",
          "valor": 1
        }
      ],
      "status": 200,
      "data": {
        "ok": true
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/functions/v1/bigmais-primeiro-acesso",
          "method": "POST",
          "headers": {
            "apikey": "chave-edge-teste",
            "Content-Type": "application/json",
            "Authorization": "Bearer jwt-teste"
          },
          "body": "{\"op\":\"reemitirAtivacaoExperimental\",\"dados\":{\"valor\":1}}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 90000
        }
      ],
      "resultado": {
        "valor": {
          "ok": true
        }
      }
    }
  },
  {
    "fixture": {
      "kind": "edge",
      "args": [
        "entrarUsuarioExperimental",
        {
          "login": "teste"
        }
      ],
      "status": 401,
      "data": {
        "ok": false
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/functions/v1/bigmais-autenticacao",
          "method": "POST",
          "headers": {
            "apikey": "chave-edge-teste",
            "Content-Type": "application/json"
          },
          "body": "{\"op\":\"entrarUsuarioExperimental\",\"dados\":{\"login\":\"teste\"}}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 90000
        }
      ],
      "resultado": {
        "erro": "Usuário ou senha inválidos. Confira os dados e se o navegador está usando uma senha antiga. Se necessário, solicite recuperação."
      }
    }
  },
  {
    "fixture": {
      "kind": "edge",
      "args": [
        "entrarUsuarioExperimental",
        {
          "login": "teste"
        }
      ],
      "status": 429,
      "data": {
        "ok": false
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/functions/v1/bigmais-autenticacao",
          "method": "POST",
          "headers": {
            "apikey": "chave-edge-teste",
            "Content-Type": "application/json"
          },
          "body": "{\"op\":\"entrarUsuarioExperimental\",\"dados\":{\"login\":\"teste\"}}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 90000
        }
      ],
      "resultado": {
        "erro": "Muitas tentativas. Aguarde um momento antes de tentar novamente."
      }
    }
  },
  {
    "fixture": {
      "kind": "edge",
      "args": [
        "entrarUsuarioExperimental",
        {
          "login": "teste"
        }
      ],
      "status": 500,
      "data": {
        "ok": false
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/functions/v1/bigmais-autenticacao",
          "method": "POST",
          "headers": {
            "apikey": "chave-edge-teste",
            "Content-Type": "application/json"
          },
          "body": "{\"op\":\"entrarUsuarioExperimental\",\"dados\":{\"login\":\"teste\"}}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 90000
        }
      ],
      "resultado": {
        "erro": "Resposta do servidor não confirmada (HTTP 500)."
      }
    }
  },
  {
    "fixture": {
      "kind": "edge",
      "args": [
        "entrarUsuarioExperimental",
        {
          "login": "teste"
        }
      ],
      "status": 200,
      "data": {
        "ok": false
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/functions/v1/bigmais-autenticacao",
          "method": "POST",
          "headers": {
            "apikey": "chave-edge-teste",
            "Content-Type": "application/json"
          },
          "body": "{\"op\":\"entrarUsuarioExperimental\",\"dados\":{\"login\":\"teste\"}}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 90000
        }
      ],
      "resultado": {
        "valor": {
          "ok": false
        }
      }
    }
  },
  {
    "fixture": {
      "kind": "edge",
      "args": [
        "entrarUsuarioExperimental",
        {
          "login": "teste"
        }
      ],
      "status": 200,
      "data": {
        "ok": 1
      }
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/functions/v1/bigmais-autenticacao",
          "method": "POST",
          "headers": {
            "apikey": "chave-edge-teste",
            "Content-Type": "application/json"
          },
          "body": "{\"op\":\"entrarUsuarioExperimental\",\"dados\":{\"login\":\"teste\"}}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 90000
        }
      ],
      "resultado": {
        "erro": "Resposta do servidor não confirmada (HTTP 200)."
      }
    }
  },
  {
    "fixture": {
      "kind": "edge",
      "args": [
        "entrarUsuarioExperimental",
        {
          "login": "teste"
        }
      ],
      "status": 200,
      "data": null
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/functions/v1/bigmais-autenticacao",
          "method": "POST",
          "headers": {
            "apikey": "chave-edge-teste",
            "Content-Type": "application/json"
          },
          "body": "{\"op\":\"entrarUsuarioExperimental\",\"dados\":{\"login\":\"teste\"}}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 90000
        }
      ],
      "resultado": {
        "erro": "Resposta do servidor não confirmada (HTTP 200)."
      }
    }
  },
  {
    "fixture": {
      "kind": "edge",
      "args": [
        "entrarUsuarioExperimental",
        {}
      ],
      "status": 200,
      "invalidJson": true
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/functions/v1/bigmais-autenticacao",
          "method": "POST",
          "headers": {
            "apikey": "chave-edge-teste",
            "Content-Type": "application/json"
          },
          "body": "{\"op\":\"entrarUsuarioExperimental\",\"dados\":{}}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 90000
        }
      ],
      "resultado": {
        "erro": "Resposta do servidor não confirmada (HTTP 200)."
      }
    }
  },
  {
    "fixture": {
      "kind": "edge",
      "args": [
        "criarUsuarioExperimental",
        {}
      ],
      "network": true
    },
    "expected": {
      "chamadas": [
        {
          "url": "https://teste.invalid/functions/v1/bigmais-primeiro-acesso",
          "method": "POST",
          "headers": {
            "apikey": "chave-edge-teste",
            "Content-Type": "application/json"
          },
          "body": "{\"op\":\"criarUsuarioExperimental\",\"dados\":{}}",
          "cache": "no-store",
          "credentials": "omit",
          "redirect": "error",
          "signal": 90000
        }
      ],
      "resultado": {
        "erro": "Não foi possível comunicar com o Supabase. Confira a conexão. Não repita gravações sem verificar o resultado."
      }
    }
  },
  {
    "fixture": {
      "kind": "edge",
      "args": [
        "inexistente",
        {}
      ]
    },
    "expected": {
      "chamadas": [],
      "resultado": {
        "erro": "Operação de conta ainda não liberada nesta preparação."
      }
    }
  },
  {
    "fixture": {
      "kind": "edge",
      "args": [
        "__proto__",
        {}
      ]
    },
    "expected": {
      "chamadas": [],
      "resultado": {
        "erro": "Operação de conta ainda não liberada nesta preparação."
      }
    }
  }
];
for (const [i, caso] of casos.entries()) {
  test('Transporte ' + caso.fixture.kind + ' — caso ' + (i + 1), async () => {
    assert.deepEqual(await executar(caso.fixture, 'novo', codigo), caso.expected);
  });
}
