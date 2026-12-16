# Relatório — como voltar a este projeto e repetir o modelo

Natureza: o que **já foi feito** e como **repetir**. Editais, ONG e FAPERR continuam só ideias.

---

## 1. O que o sistema é

Três peças, nunca uma só:

```
Visitante
   → GitHub Pages (HTML, mapas, áudio, fundos)
        → API no Render (Java 25 + Docker)
             → Postgres no Render (tabela taxon)
```

- **Pages** não roda Java. Sem API, a árvore não carrega.
- **API** não serve a página. A raiz `https://tressformation.onrender.com/` dá 404 de propósito. Use `/api/health` e `/api/taxons/arvore`.
- **Fonte da verdade dos dados** é o Git (CSV), não o banco da nuvem. O banco é uma cópia que o seed reconstrói.

Endereços atuais:

- Site: `https://ericlucastrindade.github.io/dinosaur-world/`
- API: `https://tressformation.onrender.com`
- Código: GitHub `EricLucasTrindade/dinosaur-world`, trabalho na branch `develop`

---

## 2. O que já está pronto (não refazer)

- Repositório público, `main` + `develop`
- Fase 2: só leitura em prod, CORS por env, `/api/health`, `VITE_API_URL`
- Fase 3: dinossauros em `backend/src/main/resources/seed/dinosauromorpha.csv`
- Dockerfile de dois andares em `backend/Dockerfile`
- Pages com `base: "/dinosaur-world/"` e `publicoUrl` para mapas/áudio
- Render: Web Service `tressformation` + Postgres (nome do banco na tela Connect)

Não reabra `EscritaApiFilter`. A trava é o interceptor MVC.

---

## 3. Quando o tempo acabar (30 dias do Postgres Free)

O que **vence**: só o **banco** Free do Render. O Web Service e o Pages **não** vencem nesse prazo. A API Free só **dorme** 15 minutos sem visita (~1 min para acordar).

### 3.1 Banco expirou — retomar em ~15 minutos

1. Dashboard Render → o Postgres antigo estará inacessível. **New → Postgres** (Free), mesma região do Web Service.
2. Espere **Available**. **Connect → Internal**. Copie Hostname, Database, User, Password. Não use a palavra `HOST-INTERNO`.
3. Web Service `tressformation` → **Environment**. Três caixas **separadas**:

```
DB_USER        (só o User, ex.: treesformation_user)
DB_PASSWORD    (só a senha)
DB_URL         jdbc:postgresql://HOSTNAME:5432/NOME_DO_BANCO?sslmode=require
```

A `DB_URL` começa com `jdbc:postgresql://`. Sem usuário e sem senha no meio. Sem colar a URL `postgresql://user:senha@host`.

4. Coloque de novo, **só nesta subida**: `JPA_DDL=update`
5. Confira: `SPRING_PROFILES_ACTIVE=prod`, `API_ESCRITA=false`, `SEED_ENABLED=true`, `CORS_ORIGINS=https://ericlucastrindade.github.io`
6. **Manual Deploy → Deploy latest commit**
7. Log: seed gravado, sem `UnknownHost` e sem `password authentication failed`
8. `https://tressformation.onrender.com/api/health` → `{"status":"UP"}`
9. Árvore JSON em `/api/taxons/arvore?catalogo=SAUROPSIDA`
10. **Apague** `JPA_DDL` e faça outro **Deploy latest commit**

O site no `github.io` **não** precisa de build novo se a URL da API for a mesma.

### 3.2 Erros que já vimos (não repetir)

| Log | Causa | Correção |
|---|---|---|
| `open Dockerfile: no such file` | Branch `main` ou Root Directory vazio | `develop`, Root Directory `backend` |
| `UnknownHostException: HOST-INTERNO` | Colou o texto de exemplo | Hostname real da aba Connect |
| `password authentication failed for user "treesformation"` | Usou o nome do **banco** como User | User = `treesformation_user` (ou o da tela Connect) |
| `DB_USER` = `postgresql://user:senha@host` | Colou a URL inteira no User | Três variáveis picadas |
| 404 na raiz do Render | Normal | Use `/api/health` |
| Mapa/som 404 no Pages | Caminho sem `/dinosaur-world/` | Já corrigido com `publicoUrl` |

---

## 4. Como republicar o site (Pages)

O visitante vê uma **foto** (`gh-pages` = conteúdo de `frontend/dist`). Commit na `develop` **não** atualiza o site.

Quando mudar front, áudio, mapa ou fundo:

```powershell
cd frontend
$env:VITE_API_URL="https://tressformation.onrender.com"
npm run build
npx --yes gh-pages -d dist
```

GitHub → Settings → Pages → branch `gh-pages`, pasta `/`.

Se a URL da API mudar, o `VITE_API_URL` do build tem de mudar. Sem rebuild, o site aponta para o endereço velho.

Fundos: só existem se houver arquivos em `frontend/public/fundos/` (hoje só `LEIA-ME.txt`).

---

## 5. Tutorial geral para um projeto futuro (mesmo modelo)

Válido para outro catálogo (aves, etc.) ou outro sistema “vitrine + API + banco”.

1. **Código no GitHub**, pasta certa (backend e frontend na raiz do repo). `.gitignore` barra `target/`, `node_modules/`, `.env`.
2. **Duas branches:** `main` estável, `develop` no dia a dia.
3. **Dois hosts:** Pages (estático) + Docker (API). Pages não executa Java.
4. **Banco separado** do compose local. Local = `docker compose` + variáveis do IntelliJ. Nuvem = variáveis no painel, senha fora do Git.
5. **Dockerfile de dois andares** se o JAR não vai no Git. Empacote o JDK que o `pom.xml` pede (aqui, 25).
6. **API só leitura** na internet (`API_ESCRITA=false`). Escrita só no IntelliJ.
7. **CORS** lista fechada do domínio do Pages. Nunca `*`.
8. **URL da API no build** (`VITE_API_URL`). Vite não lê isso em runtime no Pages.
9. **`base` do Vite** = `/nome-do-repo/` se a URL for `usuario.github.io/nome-do-repo/`. Arquivos estáticos usam `publicoUrl` / `BASE_URL`.
10. **Dados versionados em CSV** no Git. Banco da nuvem é cópia. Assim o plano Free pode expirar sem perder ciência.
11. **Um commit por fase.** Não misturar Docker com seed, nem Pages com regra da árvore.
12. **Não trocar Postgres por Firebase ou Azure SQL** para “baratear”. O problema de 30 dias é hospedagem, não o motor.

Quando houver recurso: pagar o Postgres (Render ou Neon) e manter o mesmo Docker. O código não muda.

---

## 6. O que combina com o que foi falado (parceria e expansão)

- O produto é o **motor de árvore** + dados no Git, não um CMS.
- Código aberto (falta licença no repo — decisão sua).
- Admin e novos catálogos (aves) **depois** do site estável. Um catálogo novo = CSV + valor de `Catalogo`, mesma API.
- Portal no estilo TJRR = o que já existe: um front, uma API monitorada (`/api/health`, log do Render).
- Editais / ONG / FAPERR: fora deste tutorial até existir edital na mesa.

---

## 7. Checklist ao voltar daqui a um mês

- [ ] `develop` no GitHub tem o último `vite.config.ts` e o `publicoUrl`
- [ ] Postgres Available ou banco novo criado
- [ ] `DB_URL` com Host real + `?sslmode=require`
- [ ] `/api/health` = UP
- [ ] Site `github.io/dinosaur-world/` abre a árvore (Ctrl+F5)
- [ ] `JPA_DDL` não ficou ligado depois do seed
- [ ] Senhas só no Render, nunca no Git
