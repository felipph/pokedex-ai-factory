# Pokédex Fullstack

Spring Boot 4 (Java 21) + Angular + PostgreSQL.

## Execução local

É preciso ter Docker com Compose. Na raiz do repositório:

```bash
docker compose up --build
```

A interface abre em http://localhost:4200. O nginx entrega o frontend e encaminha `/api` para o backend, então a página e a API ficam na mesma origem.

O Postgres local usa banco, usuário e senha `pokedex`. O backend só inicia depois que o banco está saudável. Sem limite na ação de sincronizar, vale `POKEDEX_SYNC_LIMIT` (padrão 151). Esses dois valores estão em `.env.example`. Para mudá-los, copie o exemplo e suba de novo:

```bash
cp .env.example .env
docker compose up --build
```

Para sincronizar, abra a UI, informe o limite (um inteiro pequeno acelera a primeira carga) e use Sincronizar. Quando o status terminar em sucesso, a listagem mostra só esse recorte. O detalhe de um Pokémon abre em `/pokemon/{número}` e a imagem sai de `/api/pokemon/{número}/image`.

Para parar a stack, `docker compose down`. O volume `postgres_data` permanece. `docker compose down -v` apaga esse volume.
