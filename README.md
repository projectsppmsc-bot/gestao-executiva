# Gestão Executiva - Check Financeiro

Sistema web para apoiar o trabalho de secretário(a) executivo(a)/pessoal. O primeiro módulo, **Check Financeiro**, organiza a conferência das faturas de cartão de crédito, incluindo importação de lançamentos a partir de **prints de fatura** via OCR.

Stack: Next.js (App Router) + TypeScript + Tailwind CSS + Supabase + Tesseract.js.

## 1. Pré-requisitos

- Node.js 20+
- Uma conta/projeto no [Supabase](https://supabase.com)

## 2. Configurar o Supabase

1. Crie um projeto no Supabase.
2. Abra o **SQL Editor** e execute o conteúdo de [`supabase/schema.sql`](supabase/schema.sql). Isso cria as tabelas (`pessoas`, `cartoes`, `categorias`, `lancamentos`, `importacoes_prints`), popula as categorias iniciais e cria o bucket de storage `prints` para os anexos das faturas.
3. Em **Project Settings > API**, copie a `Project URL` e a `anon public key`.
4. Copie `.env.local.example` para `.env.local` e preencha:

```
NEXT_PUBLIC_SUPABASE_URL=https://SEU-PROJETO.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sua-anon-key-aqui
```

> Observação de segurança: este MVP é uma ferramenta interna de uso pessoal, sem tela de login. As policies do banco liberam acesso total via anon key (ver comentário no topo do `schema.sql`). Antes de expor o sistema publicamente, implemente autenticação e restrinja as policies.

## 3. Rodar localmente

```bash
npm install
npm run dev
```

Abra [http://localhost:3000](http://localhost:3000). A rota inicial redireciona para `/dashboard`.

## 4. Funcionalidades do MVP

- **Dashboard**: totais do período, por cartão/pessoa/categoria, pendências, reembolsos, parcelados, lançamentos recentes e filtros.
- **Pessoas / Cartões / Categorias**: cadastros básicos (CRUD).
- **Lançamentos**: CRUD completo com filtros por mês, pessoa, cartão, categoria e status.
- **Importar Print**: upload da imagem da fatura → OCR local com Tesseract.js → texto bruto editável → parser heurístico (`src/lib/ocr-parser.ts`) → tabela de revisão obrigatória → só grava no banco após "Confirmar importação", sempre com `origem = print` e `status = pendente`.
- **Conferência**: lista de lançamentos pendentes com edição rápida em tabela, destaque para itens sem categoria e para itens importados por print, e botão "Marcar como conferido".
- **Relatórios**: totais por pessoa/cartão/categoria, listas de reembolsos/empréstimos/parcelados/pendências e exportação CSV.

## 5. Deploy no Vercel (próximo passo)

1. Suba o repositório no GitHub (já configurado como remoto `origin`).
2. Importe o repositório no [Vercel](https://vercel.com/new).
3. Configure as mesmas variáveis de ambiente (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) no projeto Vercel.
4. Deploy.

## 6. Próximos passos sugeridos

- Melhorar a precisão do OCR e criar parsers específicos por banco/cartão.
- Relatórios mais visuais (gráficos) e exportação em PDF para apresentar ao chefe.
- Módulo de rotina de secretário executivo (agenda, tarefas, etc.).
